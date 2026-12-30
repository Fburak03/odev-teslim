import {
  ALLOWED_TYPES,
  CLASSES,
  LIMITS,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
} from './constants.js';

export function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, maxLength);
}

export function cleanSingleLine(value, maxLength) {
  return cleanText(value, maxLength).replace(/\s+/g, ' ').trim();
}

export function fileExtension(name) {
  if (typeof name !== 'string') return '';
  const base = name.split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

/** Dosya adını yalnızca gösterim/indirme için sadeleştirir; depolama yolu olarak asla kullanılmaz. */
export function sanitizeFileName(value, ext = '') {
  let name = typeof value === 'string' ? value : '';
  name = name.split(/[\\/]/).pop() || '';
  name = name.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '-').replace(/\s+/g, ' ').trim();
  name = name.slice(0, 140);
  if (!name) name = `dosya${ext ? `.${ext}` : ''}`;
  if (ext && fileExtension(name) !== ext.toLowerCase()) {
    name = `${name.slice(0, 130)}.${ext.toLowerCase()}`;
  }
  return name;
}

export function validateLink(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return { ok: true, value: '' };
  if (raw.length > LIMITS.maxLinkLength) {
    return { ok: false, value: raw, error: 'Bağlantı çok uzun. En fazla 2048 karakter olabilir.' };
  }
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocol');
    if (url.username || url.password) throw new Error('credentials');
    if (!url.hostname || (url.hostname !== 'localhost' && !url.hostname.includes('.'))) {
      throw new Error('hostname');
    }
    return { ok: true, value: raw };
  } catch {
    return {
      ok: false,
      value: raw,
      error: 'Geçerli bir bağlantı yaz (http:// veya https:// ile başlamalı).',
    };
  }
}

/**
 * Öğrenci formunun metin alanlarını doğrular. Hem istemcide hem sunucuda kullanılabilir.
 * Dosya varlığı kontrolü çağıran tarafa aittir.
 */
export function validateSubmissionDetails(input = {}) {
  const errors = {};
  const studentName = cleanSingleLine(input.studentName, LIMITS.maxStudentNameLength);
  const assignment = cleanSingleLine(input.assignment, LIMITS.maxAssignmentLength);
  const note = cleanText(input.note, LIMITS.maxNoteLength);
  const className = typeof input.className === 'string' ? input.className.trim() : '';
  const linkResult = validateLink(input.link);
  let link = linkResult.value;

  if (studentName.length < 2) {
    errors.studentName = 'Adını ve soyadını yaz.';
  } else if (String(input.studentName || '').trim().length > LIMITS.maxStudentNameLength) {
    errors.studentName = `Adın ve soyadın en fazla ${LIMITS.maxStudentNameLength} karakter olabilir.`;
  }

  if (assignment.length < 2) {
    errors.assignment = 'Ödev veya konu adını yaz.';
  } else if (String(input.assignment || '').trim().length > LIMITS.maxAssignmentLength) {
    errors.assignment = `Ödev adı en fazla ${LIMITS.maxAssignmentLength} karakter olabilir.`;
  }

  if (!className || !CLASSES.includes(className)) {
    errors.className = 'Bir sınıf seç.';
  }

  if (String(input.note || '').trim().length > LIMITS.maxNoteLength) {
    errors.note = `Notun en fazla ${LIMITS.maxNoteLength} karakter olabilir.`;
  }

  if (!linkResult.ok) {
    errors.link = linkResult.error;
    link = '';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: { studentName, assignment, note, className, link },
  };
}

/**
 * Yüklenmiş dosya kayıtlarını (gösterim adı + boyut) istemci tarafta doğrulamak için.
 * Sunucu ayrıca Blob başlıklarından gerçek boyutu yeniden okur.
 */
export function validateFileList(files) {
  const errors = [];
  if (!Array.isArray(files)) return { ok: false, errors: ['Dosya listesi geçersiz.'], totalSize: 0 };
  if (files.length > LIMITS.maxFiles) {
    errors.push(`En fazla ${LIMITS.maxFiles} dosya ekleyebilirsin.`);
  }
  const seen = new Set();
  let totalSize = 0;
  for (const item of files) {
    const name = typeof item?.name === 'string' ? item.name : '';
    const ext = fileExtension(name);
    const spec = ALLOWED_TYPES[ext];
    const size = Number(item?.size);
    if (!spec) {
      errors.push(`${name || 'Dosya'}: Bu dosya türü desteklenmiyor.`);
      continue;
    }
    if (!Number.isFinite(size) || size <= 0) {
      errors.push(`${name}: Dosya boş görünüyor.`);
      continue;
    }
    if (size > MAX_FILE_BYTES) {
      errors.push(`${name}: Dosya ${LIMITS.maxFileSizeMB} MB sınırından büyük.`);
      continue;
    }
    const fingerprint = `${name}|${size}`;
    if (seen.has(fingerprint)) {
      errors.push(`${name}: Aynı dosya listede zaten var.`);
      continue;
    }
    seen.add(fingerprint);
    totalSize += size;
  }
  if (totalSize > MAX_TOTAL_BYTES) {
    errors.push(`Dosyaların toplam boyutu ${LIMITS.maxTotalSizeMB} MB sınırını aşıyor.`);
  }
  return { ok: errors.length === 0, errors, totalSize };
}

/** Yükleme yolu: uploads/<uploadId>/<fileId>.<ext>. Yalnızca bu kalıp kabul edilir. */
const UPLOAD_PATH_RE =
  /^uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.(jpg|jpeg|png|webp|gif|heic|heif|pdf)$/;

export function parseUploadPathname(pathname) {
  if (typeof pathname !== 'string') return null;
  const match = UPLOAD_PATH_RE.exec(pathname);
  if (!match) return null;
  const [, uploadId, fileId, ext] = match;
  return { uploadId, fileId, ext, spec: ALLOWED_TYPES[ext] };
}

export const SUBMISSION_ID_RE = /^ODV-(\d{8})-([A-F0-9]{6})$/;
export const FILE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function makeReceiptId(date = new Date(), randomHex = '') {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replaceAll('-', '');
  return `ODV-${day}-${randomHex.toUpperCase()}`;
}
