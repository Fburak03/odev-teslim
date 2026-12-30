import { requireTeacher } from '@/lib/auth';
import { errorResponse, hasValidOrigin, jsonResponse, logServerError, readJsonBody } from '@/lib/http';
import {
  deleteSubmission,
  getSubmission,
  submissionPath,
  toPublicSubmission,
  writeJsonBlob,
} from '@/lib/store';
import { SUBMISSION_ID_RE } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const config = await requireTeacher(request);
    if (!config) return errorResponse('Bu işlem için öğretmen girişi gerekli.', 401);
    if (!hasValidOrigin(request)) return errorResponse('Geçersiz istek kaynağı.', 403);

    const { id } = await params;
    if (!SUBMISSION_ID_RE.test(id || '')) return errorResponse('Teslim bulunamadı.', 404);

    const body = await readJsonBody(request, 4096);
    if (!body || typeof body !== 'object' || !['new', 'reviewed'].includes(body.status)) {
      return errorResponse('Geçersiz durum değeri.', 400);
    }

    const meta = await getSubmission(id);
    if (!meta) return errorResponse('Teslim bulunamadı.', 404);

    meta.status = body.status;
    meta.updatedAt = new Date().toISOString();
    await writeJsonBlob(submissionPath(id), meta, { allowOverwrite: true });
    return jsonResponse({ ok: true, submission: toPublicSubmission(meta) });
  } catch (error) {
    logServerError('update submission', error);
    if (error?.status) return errorResponse(error.message, error.status);
    return errorResponse('Teslim güncellenemedi. Lütfen tekrar dene.', 500);
  }
}

export async function DELETE(request, { params }) {
  try {
    const config = await requireTeacher(request);
    if (!config) return errorResponse('Bu işlem için öğretmen girişi gerekli.', 401);
    if (!hasValidOrigin(request)) return errorResponse('Geçersiz istek kaynağı.', 403);

    const { id } = await params;
    if (!SUBMISSION_ID_RE.test(id || '')) return errorResponse('Teslim bulunamadı.', 404);

    const deleted = await deleteSubmission(id);
    if (!deleted) return errorResponse('Teslim bulunamadı.', 404);
    return jsonResponse({ ok: true, id });
  } catch (error) {
    logServerError('delete submission', error);
    return errorResponse('Teslim silinemedi. Lütfen tekrar dene.', 500);
  }
}
