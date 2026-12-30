'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Brand from './Brand';
import Icon from './Icon';
import SiteFooter from './SiteFooter';
import { CLASSES, STATUS_LABELS } from '@/lib/constants';

const CLASS_FILTERS = ['all', ...CLASSES];

const EMPTY_FILTERS = {
  className: 'all',
  status: 'all',
  type: 'all',
  query: '',
};

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  }).format(date);
}

function formatBytes(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(size / (1024 * 1024))} MB`;
}

function initialsOf(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return `${words[0][0]}${words[words.length - 1][0]}`.toLocaleUpperCase('tr-TR');
}

function avatarTone(name) {
  let hash = 0;
  for (const char of String(name || '')) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return hash % 4;
}

function typeSummary(submission) {
  const photos = submission.files.filter((file) => file.type === 'photo').length;
  const pdfs = submission.files.filter((file) => file.type === 'pdf').length;
  return [
    photos > 0 ? { key: 'photo', icon: 'image', label: `${photos} fotoğraf` } : null,
    pdfs > 0 ? { key: 'pdf', icon: 'file-text', label: `${pdfs} PDF` } : null,
    submission.link ? { key: 'link', icon: 'link', label: 'Bağlantı' } : null,
  ].filter(Boolean);
}

function matchesType(submission, type) {
  if (type === 'all') return true;
  if (type === 'link') return Boolean(submission.link);
  return submission.files.some((file) => file.type === type);
}

async function readResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return data;
}

function PinInput({
  id,
  value,
  onChange,
  placeholder = '6 haneli kod',
  autoComplete = 'current-password',
  disabled = false,
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="pin-input">
      <Icon name="lock" size={19} />
      <input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete={autoComplete}
        maxLength={12}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
        disabled={disabled}
      />
      <button
        type="button"
        className="pin-toggle"
        aria-label={visible ? 'Kodu gizle' : 'Kodu göster'}
        aria-pressed={visible}
        onClick={() => setVisible((previous) => !previous)}
        tabIndex={0}
      >
        <Icon name={visible ? 'eye-off' : 'eye'} size={19} />
      </button>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-${status}`}>
      <span aria-hidden="true" />
      {STATUS_LABELS[status] || STATUS_LABELS.new}
    </span>
  );
}

function TypeChips({ submission }) {
  const types = typeSummary(submission);
  if (types.length === 0) return <span className="muted">Ek yok</span>;
  return (
    <div className="attachment-chips">
      {types.map((item) => (
        <span className={`type-chip type-chip-${item.key}`} key={item.key}>
          <Icon name={item.icon} size={14} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function SubmissionRow({ submission, onOpen }) {
  return (
    <article className="submission-card">
      <div className="student-cell">
        <span className={`avatar avatar-tone-${avatarTone(submission.studentName)}`} aria-hidden="true">
          {initialsOf(submission.studentName)}
        </span>
        <div className="student-text">
          <h3>{submission.studentName}</h3>
          <div className="student-meta">
            <span className="class-badge">{submission.className}</span>
            <span className="receipt-mini">{submission.id}</span>
          </div>
        </div>
      </div>

      <div className="assignment-cell">
        <span className="cell-label">Ödev</span>
        <h4>{submission.assignment}</h4>
        <TypeChips submission={submission} />
      </div>

      <div className="date-cell">
        <span className="cell-label">Teslim</span>
        <time dateTime={submission.createdAt}>{formatDate(submission.createdAt)}</time>
      </div>

      <div className="status-cell">
        <span className="cell-label">Durum</span>
        <StatusBadge status={submission.status} />
      </div>

      <button
        type="button"
        className="btn btn-card"
        onClick={() => onOpen(submission.id)}
        aria-label={`${submission.studentName} adlı öğrencinin teslimini incele`}
      >
        İncele
        <Icon name="arrow-right" size={17} />
      </button>
    </article>
  );
}

function AttachmentCard({ submission, file }) {
  const base = `/api/files/${encodeURIComponent(submission.id)}/${encodeURIComponent(file.id)}`;
  const openUrl = `${base}?download=0`;
  const downloadUrl = `${base}?download=1`;
  const canOpenTab = file.previewable || file.type === 'pdf';

  return (
    <div className="attachment-card">
      {file.previewable ? (
        <a
          className="attachment-preview"
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${file.originalName} dosyasını yeni sekmede aç`}
        >
          <img src={openUrl} alt={`${file.originalName} önizlemesi`} loading="lazy" />
        </a>
      ) : (
        <div className={`attachment-preview attachment-placeholder attachment-${file.type}`}>
          <Icon name={file.type === 'pdf' ? 'file-text' : 'image'} size={42} />
          <span>{file.label}</span>
        </div>
      )}
      <div className="attachment-body">
        <div className="attachment-name">
          <span className={`file-pill file-pill-${file.type}`}>{file.label}</span>
          <strong title={file.originalName}>{file.originalName}</strong>
        </div>
        <span className="attachment-size">{formatBytes(file.size)}</span>
        <div className="attachment-actions">
          {canOpenTab && (
            <a className="mini-btn" href={openUrl} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={15} />
              Aç
            </a>
          )}
          <a className={`mini-btn${canOpenTab ? '' : ' mini-btn-primary'}`} href={downloadUrl}>
            <Icon name="download" size={15} />
            İndir
          </a>
        </div>
      </div>
    </div>
  );
}

export default function TeacherApp() {
  const [view, setView] = useState('checking');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [submissions, setSubmissions] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const [selectedId, setSelectedId] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [pinOpen, setPinOpen] = useState(false);
  const [pinForm, setPinForm] = useState({ currentPin: '', newPin: '', confirmPin: '' });
  const [pinError, setPinError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const detailRef = useRef(null);
  const confirmRef = useRef(null);
  const pinDialogRef = useRef(null);
  const logoutInFlight = useRef(false);

  function showToast(message) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3600);
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  async function loadSubmissions({ silent = false } = {}) {
    if (!silent) {
      setListLoading(true);
      setListError('');
    }
    try {
      const response = await fetch('/api/submissions', { cache: 'no-store' });
      const data = await readResponse(response);
      if (response.status === 401) {
        setView('login');
        setLoginError('Oturumun sona erdi. Yeniden giriş yap.');
        setSubmissions([]);
        setSelectedId(null);
        return;
      }
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || 'Teslimler yüklenemedi.');
      }
      setSubmissions(data.submissions || []);
      setListError('');
    } catch (error) {
      console.error('[odev-teslim] teslimler:', error);
      if (!silent) setListError('Teslimler şu anda yüklenemedi. Bağlantını kontrol edip tekrar dene.');
    } finally {
      if (!silent) setListLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await readResponse(response);
        if (cancelled) return;
        if (response.ok && data?.authenticated) {
          setView('dashboard');
          await loadSubmissions({ silent: false });
        } else {
          setView('login');
          if (!response.ok) setLoginError('Sunucuya şu anda ulaşılamıyor. Lütfen biraz sonra tekrar dene.');
        }
      } catch {
        if (!cancelled) {
          setView('login');
          setLoginError('Sunucuya şu anda ulaşılamıyor. Lütfen biraz sonra tekrar dene.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Detay penceresi
  useEffect(() => {
    const dialog = detailRef.current;
    if (!dialog) return;
    if (selectedId && !dialog.open) {
      setDeleteError('');
      dialog.showModal();
    } else if (!selectedId && dialog.open) {
      dialog.close();
    }
  }, [selectedId]);

  // Silme onayı penceresi
  useEffect(() => {
    const dialog = confirmRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) {
      setDeleteError('');
      dialog.showModal();
    } else if (!pendingDelete && dialog.open) {
      dialog.close();
    }
  }, [pendingDelete]);

  // PIN değiştirme penceresi
  useEffect(() => {
    const dialog = pinDialogRef.current;
    if (!dialog) return;
    if (pinOpen && !dialog.open) dialog.showModal();
    else if (!pinOpen && dialog.open) dialog.close();
  }, [pinOpen]);

  const selected = useMemo(
    () => submissions.find((item) => item.id === selectedId) || null,
    [submissions, selectedId],
  );

  useEffect(() => {
    if (selectedId && !selected && !listLoading) setSelectedId(null);
  }, [selectedId, selected, listLoading]);

  const deleteCandidate = useMemo(
    () => submissions.find((item) => item.id === pendingDelete) || null,
    [submissions, pendingDelete],
  );

  const stats = useMemo(() => {
    const total = submissions.length;
    const fresh = submissions.filter((item) => item.status !== 'reviewed').length;
    return { total, fresh, reviewed: total - fresh };
  }, [submissions]);

  const classCounts = useMemo(() => {
    const counts = { all: submissions.length };
    for (const item of submissions) counts[item.className] = (counts[item.className] || 0) + 1;
    return counts;
  }, [submissions]);

  const filtered = useMemo(() => {
    const query = filters.query.trim().toLocaleLowerCase('tr-TR');
    return submissions.filter((item) => {
      if (filters.className !== 'all' && item.className !== filters.className) return false;
      if (filters.status !== 'all' && item.status !== filters.status) return false;
      if (!matchesType(item, filters.type)) return false;
      if (query) {
        const haystack = `${item.studentName} ${item.className} ${item.assignment} ${item.id}`
          .toLocaleLowerCase('tr-TR');
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [submissions, filters]);

  const hasActiveFilters =
    filters.className !== 'all' ||
    filters.status !== 'all' ||
    filters.type !== 'all' ||
    filters.query.trim() !== '';

  async function handleLogin(event) {
    event.preventDefault();
    if (loginBusy) return;
    if (!/^\d{6,12}$/.test(loginPin)) {
      setLoginError('Giriş kodu 6-12 rakam olmalı.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: loginPin }),
      });
      const data = await readResponse(response);
      if (!response.ok || !data?.ok) {
        setLoginError(data?.error || 'Giriş yapılamadı. Lütfen tekrar dene.');
        setLoginBusy(false);
        return;
      }
      setLoginPin('');
      setLoginError('');
      setFilters(EMPTY_FILTERS);
      setView('dashboard');
      await loadSubmissions({ silent: false });
    } catch {
      setLoginError('Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Arayüzü yine de giriş ekranına al; çerez sunucu tarafından temizlenmeye çalışıldı.
    } finally {
      logoutInFlight.current = false;
      setSubmissions([]);
      setFilters(EMPTY_FILTERS);
      setSelectedId(null);
      setPendingDelete(null);
      setPinOpen(false);
      setView('login');
      setLoginPin('');
      setLoginError('');
    }
  }

  async function toggleStatus(submission) {
    if (statusBusy) return;
    const nextStatus = submission.status === 'reviewed' ? 'new' : 'reviewed';
    setStatusBusy(true);
    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(submission.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await readResponse(response);
      if (response.status === 401) {
        setView('login');
        setLoginError('Oturumun sona erdi. Yeniden giriş yap.');
        setSelectedId(null);
        return;
      }
      if (!response.ok || !data?.ok) throw new Error(data?.error || 'Durum güncellenemedi.');
      setSubmissions((previous) =>
        previous.map((item) => (item.id === submission.id ? data.submission : item)),
      );
      showToast(nextStatus === 'reviewed' ? 'Teslim incelendi olarak işaretlendi.' : 'Teslim yeniden yeni durumuna alındı.');
    } catch (error) {
      console.error('[odev-teslim] durum:', error);
      showToast(error.message || 'Durum güncellenemedi.');
    } finally {
      setStatusBusy(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    const targetId = pendingDelete;
    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
      });
      const data = await readResponse(response);
      if (response.status === 401) {
        setPendingDelete(null);
        setSelectedId(null);
        setView('login');
        setLoginError('Oturumun sona erdi. Yeniden giriş yap.');
        return;
      }
      if (!response.ok || !data?.ok) throw new Error(data?.error || 'Teslim silinemedi.');
      setSubmissions((previous) => previous.filter((item) => item.id !== targetId));
      setPendingDelete(null);
      if (selectedId === targetId) setSelectedId(null);
      showToast('Teslim ve ekli dosyaları silindi.');
    } catch (error) {
      console.error('[odev-teslim] silme:', error);
      setDeleteError(error.message || 'Teslim silinemedi. Lütfen tekrar dene.');
    } finally {
      setDeleteBusy(false);
    }
  }

  function closePinDialog() {
    if (pinBusy) return;
    setPinOpen(false);
    setPinError('');
    setPinForm({ currentPin: '', newPin: '', confirmPin: '' });
  }

  async function handlePinChange(event) {
    event.preventDefault();
    if (pinBusy) return;
    if (!/^\d{6,12}$/.test(pinForm.currentPin) || !/^\d{6,12}$/.test(pinForm.newPin)) {
      setPinError('Giriş kodları 6-12 rakam olmalı.');
      return;
    }
    if (pinForm.newPin !== pinForm.confirmPin) {
      setPinError('Yeni kodlar birbiriyle eşleşmiyor.');
      return;
    }
    if (pinForm.newPin === pinForm.currentPin) {
      setPinError('Yeni kod mevcut koddan farklı olmalı.');
      return;
    }
    setPinBusy(true);
    setPinError('');
    try {
      const response = await fetch('/api/auth/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin: pinForm.currentPin, newPin: pinForm.newPin }),
      });
      const data = await readResponse(response);
      if (response.status === 401) {
        setPinOpen(false);
        setView('login');
        setLoginError('Oturumun sona erdi. Yeniden giriş yap.');
        return;
      }
      if (!response.ok || !data?.ok) {
        setPinError(data?.error || 'Giriş kodu değiştirilemedi.');
        return;
      }
      setPinForm({ currentPin: '', newPin: '', confirmPin: '' });
      setPinError('');
      setPinOpen(false);
      showToast('Giriş kodu güncellendi. Diğer oturumlar kapatıldı.');
    } catch {
      setPinError('Sunucuya ulaşılamadı. Lütfen tekrar dene.');
    } finally {
      setPinBusy(false);
    }
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
  }

  function updateFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  const header = (
    <header className="site-header teacher-header">
      <div className="container header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Ana menü">
          <Link className="nav-link" href="/">
            Ödev gönder
          </Link>
          {view === 'dashboard' && (
            <button type="button" className="btn btn-outline btn-small" onClick={handleLogout}>
              Çıkış yap
              <Icon name="logout" size={16} />
            </button>
          )}
        </nav>
      </div>
    </header>
  );

  if (view === 'checking') {
    return (
      <>
        {header}
        <main className="teacher-main">
          <div className="page-loader" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <p>Oturum kontrol ediliyor…</p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  if (view === 'login') {
    return (
      <>
        {header}
        <main className="teacher-main">
          <section className="login-view" aria-labelledby="loginTitle">
            <div className="container login-layout">
              <div className="login-intro">
                <p className="eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  Öğretmen alanı
                </p>
                <h1>
                  Öğrencilerin gönderileri,
                  <br />
                  <span className="highlight">tek yerde.</span>
                </h1>
                <p className="login-lead">
                  Teslimleri sınıfa göre filtrele, dosyaları aç ve incelendi olarak işaretle. Her şey
                  tek panelde.
                </p>
                <ul className="login-features">
                  <li>
                    <span>
                      <Icon name="users" size={19} />
                    </span>
                    Sınıfa ve içerik türüne göre filtrele
                  </li>
                  <li>
                    <span>
                      <Icon name="image" size={19} />
                    </span>
                    Fotoğraf ve PDF’leri güvenle görüntüle
                  </li>
                  <li>
                    <span>
                      <Icon name="check-circle" size={19} />
                    </span>
                    Teslimleri incelendi olarak takip et
                  </li>
                </ul>
                <div className="login-art" aria-hidden="true">
                  <img src="/hero-art.svg" alt="" width="560" height="500" />
                </div>
              </div>

              <div className="login-card">
                <span className="login-card-icon" aria-hidden="true">
                  <Icon name="lock" size={26} />
                </span>
                <h2 id="loginTitle">Öğretmen girişi</h2>
                <p>Panele erişmek için giriş kodunu gir.</p>
                <form onSubmit={handleLogin} noValidate>
                  <label htmlFor="teacherPin">Giriş kodu</label>
                  <PinInput
                    id="teacherPin"
                    value={loginPin}
                    onChange={(value) => {
                      setLoginPin(value);
                      if (loginError) setLoginError('');
                    }}
                    disabled={loginBusy}
                  />
                  {loginError && (
                    <div className="form-error login-error" role="alert">
                      <Icon name="alert" size={18} />
                      <span>{loginError}</span>
                    </div>
                  )}
                  <button
                    type="submit"
                    className={`btn btn-primary btn-large btn-block${loginBusy ? ' is-loading' : ''}`}
                    disabled={loginBusy}
                  >
                    <span>{loginBusy ? 'Kontrol ediliyor…' : 'Panele giriş yap'}</span>
                    <Icon name="arrow-right" size={19} />
                  </button>
                </form>
                <p className="login-note">
                  <Icon name="shield" size={16} />
                  Giriş kodu yalnızca öğretmene aittir.
                </p>
              </div>
            </div>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      {header}
      <main className="teacher-main">
        <div className="container dashboard">
          <div className="dashboard-top">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Öğretmen paneli
              </p>
              <h1>Teslimler</h1>
              <p className="dashboard-lead">
                {stats.total === 0
                  ? 'Öğrencilerin gönderileri burada listelenecek.'
                  : stats.fresh === 0
                    ? `Tüm ${stats.total} teslim incelendi.`
                    : `${stats.total} teslimden ${stats.fresh} tanesi incelenmeyi bekliyor.`}
              </p>
            </div>
            <div className="dashboard-actions">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => loadSubmissions()}
                disabled={listLoading}
              >
                <Icon name="refresh" size={18} className={`icon${listLoading ? ' spin' : ''}`} />
                {listLoading ? 'Yükleniyor…' : 'Yenile'}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setPinOpen(true)}>
                <Icon name="key" size={18} />
                Giriş kodunu değiştir
              </button>
            </div>
          </div>

          <div className="stats-grid" aria-label="Teslim özeti">
            <div className="stat-card stat-total">
              <span className="stat-icon">
                <Icon name="inbox" size={23} />
              </span>
              <div>
                <span className="stat-label">Toplam teslim</span>
                <strong>{stats.total}</strong>
                <small>Tüm gönderiler</small>
              </div>
            </div>
            <div className="stat-card stat-new">
              <span className="stat-icon">
                <Icon name="sparkle" size={23} />
              </span>
              <div>
                <span className="stat-label">İlgilenilecek</span>
                <strong>{stats.fresh}</strong>
                <small>Henüz incelenmedi</small>
              </div>
            </div>
            <div className="stat-card stat-reviewed">
              <span className="stat-icon">
                <Icon name="check-circle" size={23} />
              </span>
              <div>
                <span className="stat-label">İncelendi</span>
                <strong>{stats.reviewed}</strong>
                <small>Tamamlandı olarak işaretli</small>
              </div>
            </div>
          </div>

          <section className="filter-panel" aria-label="Teslimleri filtrele">
            <div className="class-filter" role="group" aria-label="Sınıfa göre filtrele">
              {CLASS_FILTERS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`filter-pill${filters.className === item ? ' is-active' : ''}`}
                  aria-pressed={filters.className === item}
                  onClick={() => updateFilter('className', item)}
                >
                  {item === 'all' ? 'Tümü' : item}
                  <span>{classCounts[item] || 0}</span>
                </button>
              ))}
            </div>
            <div className="filter-tools">
              <div className="search-field">
                <Icon name="search" size={19} />
                <input
                  type="search"
                  value={filters.query}
                  onChange={(event) => updateFilter('query', event.target.value)}
                  placeholder="Ad, ödev veya teslim no ara"
                  aria-label="Teslimlerde ara"
                />
              </div>
              <div className="select-wrap">
                <Icon name="paperclip" size={18} />
                <select
                  value={filters.type}
                  onChange={(event) => updateFilter('type', event.target.value)}
                  aria-label="İçerik türüne göre filtrele"
                >
                  <option value="all">Tüm içerikler</option>
                  <option value="photo">Fotoğraf içerenler</option>
                  <option value="pdf">PDF içerenler</option>
                  <option value="link">Bağlantı içerenler</option>
                </select>
              </div>
              <div className="select-wrap">
                <Icon name="check-circle" size={18} />
                <select
                  value={filters.status}
                  onChange={(event) => updateFilter('status', event.target.value)}
                  aria-label="Duruma göre filtrele"
                >
                  <option value="all">Tüm durumlar</option>
                  <option value="new">Yeni</option>
                  <option value="reviewed">İncelendi</option>
                </select>
              </div>
            </div>
          </section>

          <div className="list-summary">
            <p>
              {hasActiveFilters ? (
                <>
                  <strong>{filtered.length}</strong> sonuç gösteriliyor
                </>
              ) : (
                <>
                  Toplam <strong>{submissions.length}</strong> teslim
                </>
              )}
            </p>
            {hasActiveFilters && (
              <button type="button" className="text-button" onClick={clearFilters}>
                Filtreleri temizle
                <Icon name="x" size={15} />
              </button>
            )}
          </div>

          {listLoading && submissions.length === 0 ? (
            <div className="submission-list" aria-label="Teslimler yükleniyor" aria-busy="true">
              {[0, 1, 2].map((item) => (
                <div className="submission-skeleton" key={item}>
                  <span className="skeleton-avatar" />
                  <span className="skeleton-line skeleton-line-wide" />
                  <span className="skeleton-line" />
                </div>
              ))}
            </div>
          ) : listError && submissions.length === 0 ? (
            <div className="empty-state error-state">
              <span className="empty-icon">
                <Icon name="alert" size={30} />
              </span>
              <h2>Teslimler yüklenemedi</h2>
              <p>{listError}</p>
              <button type="button" className="btn btn-primary" onClick={() => loadSubmissions()}>
                <Icon name="refresh" size={18} />
                Tekrar dene
              </button>
            </div>
          ) : submissions.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="inbox" size={32} />
              </span>
              <p className="eyebrow">Burası şimdilik boş</p>
              <h2>Henüz teslim yok</h2>
              <p>
                Öğrenciler ödevlerini gönderdiğinde burada görünecek. Öğrenci sayfasının bağlantısını
                sınıfınla paylaşabilirsin.
              </p>
              <Link className="btn btn-quiet" href="/" target="_blank" rel="noopener noreferrer">
                Öğrenci sayfasını aç
                <Icon name="external" size={17} />
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="search" size={30} />
              </span>
              <h2>Bu filtrelerle teslim bulunamadı</h2>
              <p>Arama kelimesini değiştir ya da filtreleri temizleyerek tüm teslimlere dön.</p>
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                Filtreleri temizle
              </button>
            </div>
          ) : (
            <div className="submission-list">
              <div className="submission-head" aria-hidden="true">
                <span>Öğrenci</span>
                <span>Ödev</span>
                <span>Teslim tarihi</span>
                <span>Durum</span>
                <span />
              </div>
              {filtered.map((submission) => (
                <SubmissionRow key={submission.id} submission={submission} onOpen={setSelectedId} />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Teslim detayı */}
      <dialog
        ref={detailRef}
        className="modal"
        aria-labelledby="detailTitle"
        onClose={() => setSelectedId(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedId(null);
        }}
      >
        <div className="modal-card" onClick={(event) => event.stopPropagation()}>
          {selected && (
            <>
              <header className="modal-head">
                <div>
                  <p className="eyebrow">Teslim detayı</p>
                  <h2 id="detailTitle">{selected.assignment}</h2>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Detayı kapat"
                  onClick={() => setSelectedId(null)}
                >
                  <Icon name="x" size={22} />
                </button>
              </header>

              <div className="modal-body">
                <div className="detail-person">
                  <span
                    className={`avatar avatar-large avatar-tone-${avatarTone(selected.studentName)}`}
                    aria-hidden="true"
                  >
                    {initialsOf(selected.studentName)}
                  </span>
                  <div className="detail-person-text">
                    <h3>{selected.studentName}</h3>
                    <div className="detail-tags">
                      <span className="class-badge">{selected.className}</span>
                      <StatusBadge status={selected.status} />
                    </div>
                  </div>
                  <div className="detail-date">
                    <span>Teslim tarihi</span>
                    <strong>{formatDate(selected.createdAt)}</strong>
                  </div>
                </div>

                <div className="detail-grid">
                  <div className="detail-block">
                    <span className="detail-label">Teslim numarası</span>
                    <p className="mono">{selected.id}</p>
                  </div>
                  <div className="detail-block">
                    <span className="detail-label">Sınıf</span>
                    <p>{selected.className}</p>
                  </div>
                </div>

                {selected.note && (
                  <div className="detail-block">
                    <span className="detail-label">Öğretmenine notu</span>
                    <p className="detail-note">{selected.note}</p>
                  </div>
                )}

                {selected.link && safeUrl(selected.link) && (
                  <div className="detail-block">
                    <span className="detail-label">Paylaşılan bağlantı</span>
                    <a
                      className="detail-link"
                      href={safeUrl(selected.link)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Icon name="link" size={18} />
                      <span>{selected.link}</span>
                      <Icon name="external" size={17} />
                    </a>
                  </div>
                )}

                <div className="detail-attachments">
                  <div className="section-line">
                    <h3>Dosyalar</h3>
                    <span>{selected.files.length} ek</span>
                  </div>
                  {selected.files.length === 0 ? (
                    <p className="muted">Bu teslimde dosya yok.</p>
                  ) : (
                    <div className="attachment-grid">
                      {selected.files.map((file) => (
                        <AttachmentCard key={file.id} submission={selected} file={file} />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <footer className="modal-foot">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => toggleStatus(selected)}
                  disabled={statusBusy}
                >
                  <Icon name={selected.status === 'reviewed' ? 'refresh' : 'check'} size={18} />
                  {statusBusy
                    ? 'Güncelleniyor…'
                    : selected.status === 'reviewed'
                      ? 'Yeni olarak işaretle'
                      : 'İncelendi olarak işaretle'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setPendingDelete(selected.id)}
                  disabled={statusBusy}
                >
                  <Icon name="trash" size={18} />
                  Teslimi sil
                </button>
              </footer>
            </>
          )}
        </div>
      </dialog>

      {/* Silme onayı */}
      <dialog
        ref={confirmRef}
        className="modal confirm-modal"
        aria-labelledby="deleteTitle"
        onCancel={(event) => {
          if (deleteBusy) event.preventDefault();
        }}
        onClose={() => {
          if (!deleteBusy) setPendingDelete(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !deleteBusy) setPendingDelete(null);
        }}
      >
        <div className="modal-card confirm-card" onClick={(event) => event.stopPropagation()}>
          <span className="confirm-icon" aria-hidden="true">
            <Icon name="trash" size={26} />
          </span>
          <h2 id="deleteTitle">Teslimi silmek istediğine emin misin?</h2>
          <p>
            {deleteCandidate
              ? `${deleteCandidate.studentName} adlı öğrencinin “${deleteCandidate.assignment}” teslimi ve ekli dosyaları kalıcı olarak silinecek. Bu işlem geri alınamaz.`
              : 'Bu teslim ve ekli dosyaları kalıcı olarak silinecek.'}
          </p>
          {deleteError && (
            <div className="form-error" role="alert">
              <Icon name="alert" size={18} />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="confirm-actions">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setPendingDelete(null)}
              disabled={deleteBusy}
            >
              Vazgeç
            </button>
            <button
              type="button"
              className={`btn btn-danger-solid${deleteBusy ? ' is-loading' : ''}`}
              onClick={confirmDelete}
              disabled={deleteBusy}
            >
              {deleteBusy ? 'Siliniyor…' : 'Evet, sil'}
            </button>
          </div>
        </div>
      </dialog>

      {/* Giriş kodu değiştirme */}
      <dialog
        ref={pinDialogRef}
        className="modal pin-modal"
        aria-labelledby="pinTitle"
        onCancel={(event) => {
          if (pinBusy) event.preventDefault();
        }}
        onClose={closePinDialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePinDialog();
        }}
      >
        <div className="modal-card pin-card" onClick={(event) => event.stopPropagation()}>
          <header className="modal-head">
            <div>
              <p className="eyebrow">Güvenlik</p>
              <h2 id="pinTitle">Giriş kodunu değiştir</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Pencereyi kapat"
              onClick={closePinDialog}
              disabled={pinBusy}
            >
              <Icon name="x" size={22} />
            </button>
          </header>
          <form className="pin-form" onSubmit={handlePinChange} noValidate>
            <div className="field">
              <label htmlFor="currentPin">Mevcut kod</label>
              <PinInput
                id="currentPin"
                value={pinForm.currentPin}
                onChange={(value) => setPinForm((p) => ({ ...p, currentPin: value }))}
                disabled={pinBusy}
                placeholder="Mevcut 6-12 haneli kod"
              />
            </div>
            <div className="field">
              <label htmlFor="newPin">Yeni kod</label>
              <PinInput
                id="newPin"
                value={pinForm.newPin}
                onChange={(value) => setPinForm((p) => ({ ...p, newPin: value }))}
                disabled={pinBusy}
                autoComplete="new-password"
                placeholder="6-12 rakam"
              />
            </div>
            <div className="field">
              <label htmlFor="confirmPin">Yeni kod (tekrar)</label>
              <PinInput
                id="confirmPin"
                value={pinForm.confirmPin}
                onChange={(value) => setPinForm((p) => ({ ...p, confirmPin: value }))}
                disabled={pinBusy}
                autoComplete="new-password"
                placeholder="Yeni kodu tekrar yaz"
              />
            </div>
            <p className="field-hint">
              Kod 6-12 rakamdan oluşmalı. Değiştirdiğinde diğer açık oturumlar kapanır.
            </p>
            {pinError && (
              <div className="form-error" role="alert">
                <Icon name="alert" size={18} />
                <span>{pinError}</span>
              </div>
            )}
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={closePinDialog}
                disabled={pinBusy}
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className={`btn btn-primary${pinBusy ? ' is-loading' : ''}`}
                disabled={pinBusy}
              >
                {pinBusy ? 'Kaydediliyor…' : 'Kodu güncelle'}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      <div className={`toast${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>

      <SiteFooter />
    </>
  );
}
