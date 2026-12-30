export const SITE_NAME = 'Ödev Kutusu';

export const CLASSES = ['5-A', '5-B', '6-A', '6-B', '7-A', '9-A', '9-B', '10-A', '10-B'];

export const LIMITS = {
  maxFiles: 6,
  maxFileSizeMB: 20,
  maxTotalSizeMB: 60,
  maxStudentNameLength: 80,
  maxAssignmentLength: 100,
  maxNoteLength: 600,
  maxLinkLength: 2048,
};

export const MAX_FILE_BYTES = LIMITS.maxFileSizeMB * 1024 * 1024;
export const MAX_TOTAL_BYTES = LIMITS.maxTotalSizeMB * 1024 * 1024;

/** Uzantıya göre kabul edilen dosya türleri. MIME ve tür bilgisi istemciden değil, buradan belirlenir. */
export const ALLOWED_TYPES = {
  jpg: { mime: 'image/jpeg', type: 'photo', previewable: true, label: 'JPG' },
  jpeg: { mime: 'image/jpeg', type: 'photo', previewable: true, label: 'JPG' },
  png: { mime: 'image/png', type: 'photo', previewable: true, label: 'PNG' },
  webp: { mime: 'image/webp', type: 'photo', previewable: true, label: 'WEBP' },
  gif: { mime: 'image/gif', type: 'photo', previewable: true, label: 'GIF' },
  heic: { mime: 'image/heic', type: 'photo', previewable: false, label: 'HEIC' },
  heif: { mime: 'image/heif', type: 'photo', previewable: false, label: 'HEIF' },
  pdf: { mime: 'application/pdf', type: 'pdf', previewable: false, label: 'PDF' },
};

export const ALLOWED_MIMES = [...new Set(Object.values(ALLOWED_TYPES).map((item) => item.mime))];
export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED_TYPES);
export const ACCEPT_ATTRIBUTE =
  '.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,application/pdf';

export const STATUS_LABELS = {
  all: 'Tüm durumlar',
  new: 'Yeni',
  reviewed: 'İncelendi',
};
