import crypto from 'node:crypto';
import { head } from '@vercel/blob';
import { LIMITS, MAX_FILE_BYTES, MAX_TOTAL_BYTES } from '@/lib/constants';
import { errorResponse, jsonResponse, logServerError, readJsonBody } from '@/lib/http';
import { requireTeacher } from '@/lib/auth';
import {
  listSubmissions,
  submissionPath,
  toPublicSubmission,
  writeJsonBlob,
} from '@/lib/store';
import {
  makeReceiptId,
  parseUploadPathname,
  sanitizeFileName,
  validateSubmissionDetails,
} from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Öğretmen paneli için tüm teslimleri döndürür. */
export async function GET(request) {
  try {
    const config = await requireTeacher(request);
    if (!config) return errorResponse('Bu işlem için öğretmen girişi gerekli.', 401);
    const submissions = await listSubmissions();
    return jsonResponse({ ok: true, submissions: submissions.map(toPublicSubmission) });
  } catch (error) {
    logServerError('list submissions', error);
    return errorResponse('Teslimler şu anda yüklenemedi. Lütfen tekrar dene.', 500);
  }
}

/**
 * Öğrenci teslimini kaydeder. Dosyaların kendisi buraya gelmez; istemci tarafından Blob'a yüklenen
 * dosyaların yolu, türü ve boyutu burada yeniden doğrulanır.
 */
export async function POST(request) {
  let body;
  try {
    body = await readJsonBody(request, 96 * 1024);
  } catch (error) {
    return errorResponse(error.message || 'İstek okunamadı.', error.status || 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return errorResponse('Geçersiz teslim isteği.', 400);
  }
  if (typeof body.website === 'string' && body.website.trim()) {
    return errorResponse('Teslim kaydedilemedi.', 400);
  }

  const details = validateSubmissionDetails(body);
  const errors = { ...details.errors };
  const rawFiles = Array.isArray(body.files) ? body.files : [];

  if (rawFiles.length > LIMITS.maxFiles) {
    errors.files = `En fazla ${LIMITS.maxFiles} dosya ekleyebilirsin.`;
  } else if (rawFiles.length === 0 && !details.value.link && !details.errors.link) {
    errors.files = 'Bir dosya ekle ya da bağlantı yaz.';
  }
  if (Object.keys(errors).length > 0) {
    return errorResponse('Formda eksik veya hatalı alanlar var.', 422, { errors });
  }

  try {
    const files = [];
    const seenPaths = new Set();
    const seenIds = new Set();
    let uploadId = null;
    let totalBytes = 0;

    for (const item of rawFiles) {
      if (!item || typeof item !== 'object' || typeof item.pathname !== 'string') {
        return errorResponse('Dosya bilgisi eksik. Lütfen dosyaları tekrar yükle.', 400, {
          errors: { files: 'Dosya bilgisi eksik. Lütfen dosyaları tekrar yükle.' },
        });
      }
      const parsed = parseUploadPathname(item.pathname);
      if (!parsed) {
        return errorResponse('Yüklenen dosya doğrulanamadı. Lütfen tekrar yükle.', 400, {
          errors: { files: 'Yüklenen dosya doğrulanamadı. Lütfen tekrar yükle.' },
        });
      }
      if (uploadId && parsed.uploadId !== uploadId) {
        return errorResponse('Dosyalar aynı teslime ait değil. Lütfen tümünü yeniden yükle.', 400, {
          errors: { files: 'Dosyalar aynı teslime ait değil. Lütfen tümünü yeniden yükle.' },
        });
      }
      uploadId = parsed.uploadId;
      if (seenPaths.has(item.pathname) || seenIds.has(parsed.fileId)) {
        return errorResponse('Aynı dosya birden fazla kez eklenmiş.', 400, {
          errors: { files: 'Aynı dosya birden fazla kez eklenmiş.' },
        });
      }
      seenPaths.add(item.pathname);
      seenIds.add(parsed.fileId);

      let info;
      try {
        info = await head(item.pathname);
      } catch {
        return errorResponse('Yüklenen dosyalardan biri bulunamadı. Lütfen tekrar yükle.', 400, {
          errors: { files: 'Yüklenen dosyalardan biri bulunamadı. Lütfen tekrar yükle.' },
        });
      }

      if (!Number.isFinite(info.size) || info.size <= 0) {
        return errorResponse('Yüklenen dosyalardan biri boş görünüyor. Lütfen tekrar yükle.', 400, {
          errors: { files: 'Yüklenen dosyalardan biri boş görünüyor. Lütfen tekrar yükle.' },
        });
      }
      if (info.size > MAX_FILE_BYTES) {
        return errorResponse(`Dosya başına en fazla ${LIMITS.maxFileSizeMB} MB yükleyebilirsin.`, 400, {
          errors: { files: `Dosya başına en fazla ${LIMITS.maxFileSizeMB} MB yükleyebilirsin.` },
        });
      }
      totalBytes += info.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        return errorResponse(`Dosyaların toplam boyutu en fazla ${LIMITS.maxTotalSizeMB} MB olabilir.`, 400, {
          errors: {
            files: `Dosyaların toplam boyutu en fazla ${LIMITS.maxTotalSizeMB} MB olabilir.`,
          },
        });
      }

      files.push({
        id: parsed.fileId,
        pathname: item.pathname,
        originalName: sanitizeFileName(item.name, parsed.ext),
        size: info.size,
        mime: parsed.spec.mime,
        type: parsed.spec.type,
        previewable: parsed.spec.previewable,
        label: parsed.spec.label,
      });
    }

    const now = new Date().toISOString();
    let saved = null;
    for (let attempt = 0; attempt < 4 && !saved; attempt += 1) {
      const id = makeReceiptId(new Date(), crypto.randomBytes(3).toString('hex'));
      const meta = {
        version: 1,
        id,
        studentName: details.value.studentName,
        className: details.value.className,
        assignment: details.value.assignment,
        note: details.value.note,
        link: details.value.link,
        files,
        status: 'new',
        createdAt: now,
        updatedAt: now,
      };
      try {
        await writeJsonBlob(submissionPath(id), meta, { allowOverwrite: false });
        saved = meta;
      } catch (error) {
        const isConflict = /already exists/i.test(error?.message || '');
        if (!isConflict || attempt === 3) throw error;
      }
    }

    return jsonResponse(
      {
        ok: true,
        submission: {
          id: saved.id,
          studentName: saved.studentName,
          className: saved.className,
          assignment: saved.assignment,
          createdAt: saved.createdAt,
          fileCount: saved.files.length,
          hasLink: Boolean(saved.link),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    logServerError('create submission', error);
    return errorResponse('Teslim kaydedilemedi. Lütfen tekrar dene.', 500);
  }
}
