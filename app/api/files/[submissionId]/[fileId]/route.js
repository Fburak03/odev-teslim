import { get } from '@vercel/blob';
import { requireTeacher } from '@/lib/auth';
import { errorResponse, logServerError } from '@/lib/http';
import { BLOB_ACCESS, getSubmission } from '@/lib/store';
import { FILE_ID_RE, SUBMISSION_ID_RE } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function encodeRFC5987(value) {
  return encodeURIComponent(value).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Özel Blob deposundaki dosyayı yalnızca giriş yapmış öğretmene aktarır. */
export async function GET(request, { params }) {
  try {
    const config = await requireTeacher(request);
    if (!config) return errorResponse('Bu dosyayı görmek için öğretmen girişi gerekli.', 401);

    const { submissionId, fileId } = await params;
    if (!SUBMISSION_ID_RE.test(submissionId || '') || !FILE_ID_RE.test(fileId || '')) {
      return errorResponse('Dosya bulunamadı.', 404);
    }

    const meta = await getSubmission(submissionId);
    const file = meta?.files?.find((item) => item.id === fileId);
    if (!file) return errorResponse('Dosya bulunamadı.', 404);

    const result = await get(file.pathname, { access: BLOB_ACCESS, useCache: false });
    if (!result || result.statusCode !== 200) return errorResponse('Dosya bulunamadı.', 404);

    const wantsDownload = new URL(request.url).searchParams.get('download') === '1';
    const canShowInline = file.type === 'pdf' || file.previewable;
    const disposition = wantsDownload || !canShowInline ? 'attachment' : 'inline';
    const ext = String(file.pathname).split('.').pop() || 'dosya';

    const headers = {
      'Content-Type': file.mime,
      'Content-Disposition': `${disposition}; filename="dosya.${ext}"; filename*=UTF-8''${encodeRFC5987(file.originalName)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    // Tarayıcıların yerleşik PDF görüntüleyicisi sandbox CSP başlığıyla açılmadığı için yalnızca diğer yanıtlarda uygulanır.
    if (!(file.type === 'pdf' && disposition === 'inline')) {
      headers['Content-Security-Policy'] =
        "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'";
    }

    return new Response(result.stream, {
      status: 200,
      headers,
    });
  } catch (error) {
    logServerError('serve file', error);
    return errorResponse('Dosya açılamadı. Lütfen tekrar dene.', 500);
  }
}
