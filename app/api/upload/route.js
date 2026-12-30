import { handleUpload } from '@vercel/blob/client';
import { MAX_FILE_BYTES } from '@/lib/constants';
import { errorResponse, jsonResponse, logServerError } from '@/lib/http';
import { parseUploadPathname } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Tarayıcının Vercel Blob'a doğrudan yükleme yapabilmesi için kısa ömürlü istemci tokenı üretir.
 * Bu uç nokta öğrencilere açıktır; bu yüzden yalnızca izin verilen tür, boyut ve yol kalıbına token verir.
 */
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Geçersiz yükleme isteği.', 400);
  }

  if (!body || typeof body !== 'object' || body.type !== 'blob.generate-client-token') {
    return errorResponse('Geçersiz yükleme isteği.', 400);
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const parsed = parseUploadPathname(pathname);
        if (!parsed) throw new Error('Yükleme adresi geçersiz.');

        let payload = null;
        try {
          payload = JSON.parse(clientPayload || 'null');
        } catch {
          payload = null;
        }
        if (!payload || payload.uploadId !== parsed.uploadId) {
          throw new Error('Yükleme oturumu doğrulanamadı.');
        }

        return {
          allowedContentTypes: [parsed.spec.mime],
          maximumSizeInBytes: MAX_FILE_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
          cacheControlMaxAge: 60,
        };
      },
    });
    return jsonResponse(result);
  } catch (error) {
    logServerError('upload token', error);
    if (/No read-write token found|Invalid `BLOB_READ_WRITE_TOKEN`/i.test(error?.message || '')) {
      return errorResponse('Dosya depolama şu anda hazır değil. Lütfen daha sonra tekrar dene.', 503);
    }
    return errorResponse('Dosya yüklemeye hazırlanamadı. Lütfen tekrar dene.', 400);
  }
}
