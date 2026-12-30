import { del, get, list, put } from '@vercel/blob';
import { SUBMISSION_ID_RE } from './validation.js';

/** Blob deposu PRIVATE olarak oluşturulmalıdır. Dosyalar yalnızca yetkili API üzerinden sunulur. */
export const BLOB_ACCESS = 'private';
export const SUBMISSION_PREFIX = 'submissions/';
export const AUTH_CONFIG_PATH = 'config/auth.json';

export async function readJsonBlob(pathname, { fresh = true } = {}) {
  const result = await get(pathname, {
    access: BLOB_ACCESS,
    useCache: !fresh,
  });
  if (!result || result.statusCode !== 200) return null;
  return await new Response(result.stream).json();
}

export async function writeJsonBlob(pathname, data, { allowOverwrite = false } = {}) {
  return put(pathname, JSON.stringify(data), {
    access: BLOB_ACCESS,
    addRandomSuffix: false,
    allowOverwrite,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

export function submissionPath(id) {
  if (!SUBMISSION_ID_RE.test(id || '')) throw new Error('Geçersiz teslim numarası.');
  return `${SUBMISSION_PREFIX}${id}.json`;
}

/** Alt görevleri sınırlı eşzamanlılıkla çalıştırır (Blob'a aynı anda çok fazla istek atmamak için). */
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

/** Tüm teslim kayıtlarını Blob'dan okur. Bozuk veya silinmiş bir kayıt diğerlerini engellemez. */
export async function listSubmissions() {
  const entries = [];
  let cursor;
  do {
    const page = await list({
      prefix: SUBMISSION_PREFIX,
      limit: 1000,
      cursor,
    });
    for (const blob of page.blobs) {
      if (/^submissions\/ODV-\d{8}-[A-F0-9]{6}\.json$/.test(blob.pathname)) {
        entries.push(blob.pathname);
      }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const submissions = await mapLimit(entries, 8, async (pathname) => {
    try {
      const data = await readJsonBlob(pathname);
      if (!data || typeof data !== 'object' || !Array.isArray(data.files)) return null;
      return data;
    } catch (error) {
      console.error('[odev-teslim] Teslim kaydı okunamadı:', pathname, error?.message || error);
      return null;
    }
  });

  return submissions
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getSubmission(id) {
  if (!SUBMISSION_ID_RE.test(id || '')) return null;
  return await readJsonBlob(submissionPath(id));
}

/**
 * Öğretmen paneline dönen biçim. Depolama yolu istemciye gönderilmez;
 * dosyalara erişim yalnızca /api/files/{teslimId}/{dosyaId} üzerinden ve oturumla olur.
 */
export function toPublicSubmission(meta) {
  return {
    ...meta,
    files: (meta.files || []).map((file) => ({
      id: file.id,
      originalName: file.originalName,
      size: file.size,
      mime: file.mime,
      type: file.type,
      previewable: Boolean(file.previewable),
      label: file.label,
    })),
  };
}

export async function deleteSubmission(id) {
  const meta = await getSubmission(id);
  if (!meta) return null;
  const pathnames = [
    submissionPath(id),
    ...(meta.files || []).map((file) => file.pathname).filter((value) => typeof value === 'string'),
  ];
  await del(pathnames);
  return meta;
}
