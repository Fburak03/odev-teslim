import {
  createSessionToken,
  isValidPin,
  requireTeacher,
  sessionCookie,
  updatePin,
  verifyPin,
} from '@/lib/auth';
import {
  errorResponse,
  hasValidOrigin,
  jsonResponse,
  logServerError,
  readJsonBody,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const config = await requireTeacher(request);
    if (!config) return errorResponse('Bu işlem için öğretmen girişi gerekli.', 401);
    if (!hasValidOrigin(request)) return errorResponse('Geçersiz istek kaynağı.', 403);

    let body;
    try {
      body = await readJsonBody(request, 4096);
    } catch (error) {
      return errorResponse(error.message || 'İstek okunamadı.', error.status || 400);
    }

    const currentPin =
      body && typeof body === 'object' && typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
    const newPin =
      body && typeof body === 'object' && typeof body.newPin === 'string' ? body.newPin.trim() : '';
    if (!verifyPin(currentPin, config)) {
      return errorResponse('Mevcut giriş kodu hatalı.', 400);
    }
    if (!isValidPin(newPin)) {
      return errorResponse('Yeni giriş kodu 6-12 rakam olmalı.', 400);
    }
    if (newPin === currentPin) {
      return errorResponse('Yeni kod mevcut koddan farklı olmalı.', 400);
    }

    const updated = await updatePin(newPin);
    return jsonResponse(
      { ok: true },
      { headers: { 'Set-Cookie': sessionCookie(request, createSessionToken(updated)) } },
    );
  } catch (error) {
    logServerError('change pin', error);
    if (error?.code === 'CONFIG_ERROR') {
      return errorResponse('Sunucu yapılandırması eksik.', 503);
    }
    return errorResponse('Giriş kodu değiştirilemedi. Lütfen tekrar dene.', 500);
  }
}
