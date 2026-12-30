'use client';

import { useEffect, useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';
import {
  ACCEPT_ATTRIBUTE,
  ALLOWED_TYPES,
  CLASSES,
  LIMITS,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
} from '@/lib/constants';
import { fileExtension, validateSubmissionDetails } from '@/lib/validation';
import Icon from './Icon';

const EMPTY_VALUES = { studentName: '', assignment: '', note: '', link: '' };

function makeUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB`;
}

function scrollToElement(element, block = 'start') {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  const reduce = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block });
}

export default function StudentForm() {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [className, setClassName] = useState('');
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [result, setResult] = useState(null);

  const cardRef = useRef(null);
  const formRef = useRef(null);
  const inputRef = useRef(null);
  const dropzoneRef = useRef(null);
  const nameRef = useRef(null);
  const assignmentRef = useRef(null);
  const linkRef = useRef(null);
  const noteRef = useRef(null);
  const formErrorRef = useRef(null);
  const successRef = useRef(null);

  // Yükleme sürerken sayfadan yanlışlıkla çıkılırsa tarayıcı uyarır.
  useEffect(() => {
    if (!isSubmitting) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isSubmitting]);

  useEffect(() => {
    if (!result) return;
    scrollToElement(cardRef.current, 'start');
    const timer = window.setTimeout(() => successRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(timer);
  }, [result]);

  useEffect(() => {
    if (!formError) return;
    scrollToElement(formErrorRef.current, 'center');
  }, [formError]);

  function clearError(key) {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function updateValue(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }));
    clearError(key);
  }

  function selectClass(value) {
    setClassName(value);
    clearError('className');
  }

  function addFiles(incoming) {
    const list = Array.from(incoming || []);
    if (list.length === 0) return;

    const next = [...files];
    const messages = [];
    let total = next.reduce((sum, item) => sum + item.file.size, 0);

    for (const file of list) {
      if (next.length >= LIMITS.maxFiles) {
        messages.push(`En fazla ${LIMITS.maxFiles} dosya ekleyebilirsin.`);
        break;
      }
      const ext = fileExtension(file.name);
      const spec = ALLOWED_TYPES[ext];
      if (!spec) {
        messages.push(`${file.name}: Bu dosya türü desteklenmiyor.`);
        continue;
      }
      if (file.size === 0) {
        messages.push(`${file.name}: Dosya boş görünüyor.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        messages.push(`${file.name}: Dosya ${LIMITS.maxFileSizeMB} MB sınırından büyük.`);
        continue;
      }
      const duplicate = next.some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified,
      );
      if (duplicate) {
        messages.push(`${file.name}: Bu dosya zaten ekli.`);
        continue;
      }
      if (total + file.size > MAX_TOTAL_BYTES) {
        messages.push(`Dosyaların toplam boyutu ${LIMITS.maxTotalSizeMB} MB sınırını aşıyor.`);
        continue;
      }
      next.push({
        key: makeUuid(),
        file,
        ext,
        spec,
      });
      total += file.size;
    }

    setFiles(next);
    setErrors((previous) => {
      if (messages.length > 0) {
        return { ...previous, files: messages.slice(0, 3).join(' ') };
      }
      if (!previous.files) return previous;
      const updated = { ...previous };
      delete updated.files;
      return updated;
    });
  }

  function removeFile(key) {
    setFiles((previous) => previous.filter((item) => item.key !== key));
    clearError('files');
  }

  function focusFirstError(nextErrors) {
    const order = ['studentName', 'assignment', 'className', 'files', 'link', 'note'];
    const first = order.find((key) => nextErrors[key]);
    if (first === 'studentName') nameRef.current?.focus();
    else if (first === 'assignment') assignmentRef.current?.focus();
    else if (first === 'className') formRef.current?.querySelector('input[name="className"]')?.focus();
    else if (first === 'files') dropzoneRef.current?.focus();
    else if (first === 'link') linkRef.current?.focus();
    else if (first === 'note') noteRef.current?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const website = formRef.current?.elements?.website?.value || '';
    const details = validateSubmissionDetails({ ...values, className });
    const nextErrors = { ...details.errors };
    if (files.length === 0 && !details.value.link && !details.errors.link) {
      nextErrors.files = 'Bir dosya ekle ya da aşağıya bir bağlantı yaz.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('');
      focusFirstError(nextErrors);
      return;
    }

    setErrors({});
    setFormError('');
    setIsSubmitting(true);
    setProgress(0);
    setProgressText(files.length > 0 ? 'Dosyalar yükleniyor…' : 'Teslim kaydediliyor…');

    const uploadId = makeUuid();
    const totalBytes = files.reduce((sum, item) => sum + item.file.size, 0);
    let completedBytes = 0;
    let uploaded = [];
    let stage = 'upload';

    try {
      for (const item of files) {
        const fileId = makeUuid();
        const pathname = `uploads/${uploadId}/${fileId}.${item.ext}`;
        setProgressText(`${item.file.name} yükleniyor…`);

        const blob = await upload(pathname, item.file, {
          access: 'private',
          contentType: item.spec.mime,
          handleUploadUrl: '/api/upload',
          multipart: item.file.size > 8 * 1024 * 1024,
          clientPayload: JSON.stringify({ uploadId }),
          onUploadProgress: (event) => {
            const loaded = completedBytes + Number(event.loaded || 0);
            const percent = totalBytes > 0 ? Math.round((loaded / totalBytes) * 100) : 0;
            setProgress(Math.max(0, Math.min(99, percent)));
          },
        });

        uploaded.push({
          pathname: blob.pathname || pathname,
          name: item.file.name,
        });
        completedBytes += item.file.size;
        setProgress(Math.min(99, Math.round((completedBytes / totalBytes) * 100)));
      }

      stage = 'finalize';
      setProgressText('Teslim kaydediliyor…');
      setProgress(99);

      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: values.studentName,
          className,
          assignment: values.assignment,
          note: values.note,
          link: values.link,
          files: uploaded,
          website,
        }),
      });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      if (!response.ok || !data?.ok) {
        const error = new Error(data?.error || 'Teslim kaydedilemedi. Lütfen tekrar dene.');
        error.fieldErrors = data?.errors || null;
        error.isServerError = true;
        throw error;
      }

      setProgress(100);
      setResult(data.submission);
      setIsSubmitting(false);
      setProgressText('');
    } catch (error) {
      console.error('[odev-teslim] teslim hatası:', error);
      setIsSubmitting(false);
      setProgress(0);
      setProgressText('');
      if (stage === 'finalize' && error.isServerError) {
        if (error.fieldErrors) {
          setErrors(error.fieldErrors);
          focusFirstError(error.fieldErrors);
        }
        setFormError(error.message);
      } else if (stage === 'upload') {
        setFormError('Dosyalar yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.');
      } else {
        setFormError(error.message || 'Teslim kaydedilemedi. Lütfen tekrar dene.');
      }
    } finally {
      uploaded = [];
    }
  }

  function resetForm() {
    setResult(null);
    setValues(EMPTY_VALUES);
    setClassName('');
    setFiles([]);
    setErrors({});
    setFormError('');
    setProgress(0);
    setProgressText('');
    window.setTimeout(() => {
      scrollToElement(cardRef.current, 'start');
      nameRef.current?.focus({ preventScroll: true });
    }, 40);
  }

  const noteLength = values.note.length;
  const totalSize = files.reduce((sum, item) => sum + item.file.size, 0);

  if (result) {
    const attachmentSummary = [
      result.fileCount > 0 ? `${result.fileCount} dosya` : null,
      result.hasLink ? '1 bağlantı' : null,
    ]
      .filter(Boolean)
      .join(' ve ');

    return (
      <div className="form-card" id="teslimFormu" ref={cardRef}>
        <div className="success-state" role="status">
          <div className="success-badge" aria-hidden="true">
            <Icon name="check" size={42} />
          </div>
          <p className="eyebrow">Teslim tamamlandı</p>
          <h2 ref={successRef} tabIndex={-1}>
            Ödevin alındı!
          </h2>
          <p className="success-lead">
            {result.studentName}, <strong>{result.assignment}</strong> adlı çalışman öğretmenine
            ulaştı.
          </p>

          <div className="receipt-box">
            <span>Teslim numaran</span>
            <strong className="receipt-code">{result.id}</strong>
            <small>Bu numarayı sakla. Bir sorun olursa öğretmenine bu numarayı söyleyebilirsin.</small>
          </div>

          <div className="success-meta" aria-label="Teslim özeti">
            <span>
              <Icon name="user" size={16} />
              {result.className}
            </span>
            <span>
              <Icon name="paperclip" size={16} />
              {attachmentSummary}
            </span>
          </div>

          <button type="button" className="btn btn-primary btn-large" onClick={resetForm}>
            Yeni ödev gönder
            <Icon name="arrow-right" size={19} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="form-card" id="teslimFormu" ref={cardRef}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="hp-field" aria-hidden="true">
          <label>
            Web sitesi
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <section className="form-step" aria-labelledby="step1-title">
          <div className="step-head">
            <span className="step-number" aria-hidden="true">
              01
            </span>
            <div>
              <h3 id="step1-title">Seni tanıyalım</h3>
              <p>Hangi sınıftasın?</p>
            </div>
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="studentName">
                Adın ve soyadın <span className="req">*</span>
              </label>
              <input
                ref={nameRef}
                id="studentName"
                name="studentName"
                type="text"
                autoComplete="name"
                maxLength={LIMITS.maxStudentNameLength}
                placeholder="Örn. Elif Yılmaz"
                value={values.studentName}
                onChange={(event) => updateValue('studentName', event.target.value)}
                className={errors.studentName ? 'is-invalid' : ''}
                aria-invalid={Boolean(errors.studentName)}
                aria-describedby="studentNameError"
                disabled={isSubmitting}
              />
              <p className="field-error" id="studentNameError" aria-live="polite">
                {errors.studentName || ''}
              </p>
            </div>
            <div className="field">
              <label htmlFor="assignment">
                Ödev / konu adı <span className="req">*</span>
              </label>
              <input
                ref={assignmentRef}
                id="assignment"
                name="assignment"
                type="text"
                maxLength={LIMITS.maxAssignmentLength}
                placeholder="Örn. Güneş sistemi maketi"
                value={values.assignment}
                onChange={(event) => updateValue('assignment', event.target.value)}
                className={errors.assignment ? 'is-invalid' : ''}
                aria-invalid={Boolean(errors.assignment)}
                aria-describedby="assignmentError"
                disabled={isSubmitting}
              />
              <p className="field-error" id="assignmentError" aria-live="polite">
                {errors.assignment || ''}
              </p>
            </div>
          </div>

          <fieldset className="class-picker" aria-describedby="classError">
            <legend>
              Sınıfın <span className="req">*</span>
            </legend>
            <div className="class-options">
              {CLASSES.map((item) => (
                <label className="class-option" key={item}>
                  <input
                    type="radio"
                    name="className"
                    value={item}
                    checked={className === item}
                    onChange={() => selectClass(item)}
                    disabled={isSubmitting}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
            <p className="field-error" id="classError" aria-live="polite">
              {errors.className || ''}
            </p>
          </fieldset>
        </section>

        <section className="form-step" aria-labelledby="step2-title">
          <div className="step-head">
            <span className="step-number" aria-hidden="true">
              02
            </span>
            <div>
              <h3 id="step2-title">Ödevini ekle</h3>
              <p>Fotoğraf, PDF veya bağlantı</p>
            </div>
          </div>

          <div
            ref={dropzoneRef}
            className={`dropzone${isDragging ? ' is-dragover' : ''}${errors.files ? ' is-invalid' : ''}`}
            role="button"
            tabIndex={0}
            aria-controls="fileInput"
            aria-label="Dosya seçmek için tıkla veya dosyaları buraya sürükle"
            aria-disabled={isSubmitting}
            onClick={() => {
              if (!isSubmitting) inputRef.current?.click();
            }}
            onKeyDown={(event) => {
              if (isSubmitting) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              if (!isSubmitting) setIsDragging(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!isSubmitting) setIsDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              if (event.currentTarget === event.target) setIsDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              if (!isSubmitting) addFiles(event.dataTransfer.files);
            }}
          >
            <span className="dropzone-icon" aria-hidden="true">
              <Icon name="upload-cloud" size={28} />
            </span>
            <strong>Dosyalarını buraya sürükle</strong>
            <span className="dropzone-or">
              veya <span className="browse-link">bilgisayarından seç</span>
            </span>
            <small>JPG, PNG, WEBP, GIF, HEIC veya PDF · En fazla {LIMITS.maxFiles} dosya</small>
            <input
              ref={inputRef}
              id="fileInput"
              name="files"
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              multiple
              hidden
              disabled={isSubmitting}
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </div>
          <p className="field-error" id="fileError" aria-live="polite">
            {errors.files || ''}
          </p>

          {files.length > 0 && (
            <>
              <ul className="file-list" aria-label="Seçilen dosyalar">
                {files.map((item) => (
                  <li className="file-row" key={item.key}>
                    <span className={`file-thumb file-thumb-${item.spec.type}`} aria-hidden="true">
                      <Icon name={item.spec.type === 'photo' ? 'image' : 'file-text'} size={21} />
                    </span>
                    <div className="file-meta">
                      <strong title={item.file.name}>{item.file.name}</strong>
                      <span>
                        {item.spec.label} · {formatBytes(item.file.size)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="file-remove"
                      aria-label={`${item.file.name} dosyasını kaldır`}
                      onClick={() => removeFile(item.key)}
                      disabled={isSubmitting}
                    >
                      <Icon name="x" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="file-total">
                <span>{files.length} dosya seçildi</span>
                <span>{formatBytes(totalSize)} / {LIMITS.maxTotalSizeMB} MB</span>
              </div>
            </>
          )}

          <div className="or-divider">
            <span>veya</span>
          </div>

          <div className="field">
            <label htmlFor="link">
              Bağlantı ekle <span className="optional">(isteğe bağlı)</span>
            </label>
            <div className="input-with-icon">
              <Icon name="link" size={19} />
              <input
                ref={linkRef}
                id="link"
                name="link"
                type="url"
                inputMode="url"
                maxLength={LIMITS.maxLinkLength}
                placeholder="https://..."
                value={values.link}
                onChange={(event) => updateValue('link', event.target.value)}
                className={errors.link ? 'is-invalid' : ''}
                aria-invalid={Boolean(errors.link)}
                aria-describedby="linkError"
                disabled={isSubmitting}
              />
            </div>
            <p className="field-hint">Bir dosya yüklemeden yalnızca bağlantı da gönderebilirsin.</p>
            <p className="field-error" id="linkError" aria-live="polite">
              {errors.link || ''}
            </p>
          </div>

          <div className="field">
            <div className="label-row">
              <label htmlFor="note">
                Öğretmenine notun <span className="optional">(isteğe bağlı)</span>
              </label>
              <span className="char-count">
                {noteLength}/{LIMITS.maxNoteLength}
              </span>
            </div>
            <textarea
              ref={noteRef}
              id="note"
              name="note"
              rows={3}
              maxLength={LIMITS.maxNoteLength}
              placeholder="Eklemek istediğin kısa bir açıklama…"
              value={values.note}
              onChange={(event) => updateValue('note', event.target.value)}
              className={errors.note ? 'is-invalid' : ''}
              aria-invalid={Boolean(errors.note)}
              aria-describedby="noteError"
              disabled={isSubmitting}
            />
            <p className="field-error" id="noteError" aria-live="polite">
              {errors.note || ''}
            </p>
          </div>
        </section>

        {isSubmitting && (
          <div className="upload-progress" role="status" aria-live="polite">
            <div className="progress-meta">
              <span>{progressText}</span>
              <strong>%{progress}</strong>
            </div>
            <progress value={progress} max="100" aria-label="Teslim ilerlemesi" />
          </div>
        )}

        {formError && (
          <div className="form-error" role="alert" ref={formErrorRef}>
            <Icon name="alert" size={19} />
            <span>{formError}</span>
          </div>
        )}

        <div className="form-submit">
          <div className="privacy-line">
            <Icon name="shield" size={20} />
            <span>Bilgilerin yalnızca öğretmenin tarafından görülebilir.</span>
          </div>
          <button
            type="submit"
            className={`btn btn-primary btn-large submit-button${isSubmitting ? ' is-loading' : ''}`}
            disabled={isSubmitting}
          >
            <span>{isSubmitting ? 'Gönderiliyor…' : 'Ödevimi gönder'}</span>
            <Icon name="arrow-right" size={20} />
          </button>
        </div>
      </form>
    </div>
  );
}
