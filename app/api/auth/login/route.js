import {
  clearLoginFailures,
  createSessionToken,
  getAuthConfig,
  isValidPin,
  loginAllowed,
  recordLoginFailure,
  sessionCookie,
  verifyPin,
} from '@/lib/auth';
import {
  clientIp,
  errorResponse,
  hasValidOrigin,
  jsonResponse,
  logServerError,
  readJsonBody,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!hasValidOrigin(request)) return errorResponse('Geçersiz istek kaynağı.', 403);
  const ip = clientIp(request);
  if (!loginAllowed(ip)) {
    return errorResponse('Çok fazla hatalı deneme yapıldı. Lütfen birkaç dakika sonra tekrar dene.', 429);
  }

  let body;
  try {
    body = await readJsonBody(request, 4096);
  } catch (error) {
    return errorResponse(error.message || 'İstek okunamadı.', error.status || 400);
  }

  const pin = body && typeof body === 'object' && typeof body.pin === 'string' ? body.pin.trim() : '';
  if (!isValidPin(pin)) {
    recordLoginFailure(ip);
    return errorResponse('Giriş kodu 6-12 rakam olmalı.', 400);
  }

  try {
    const config = await getAuthConfig();
    if (!verifyPin(pin, config)) {
      recordLoginFailure(ip);
      return errorResponse('Giriş kodu hatalı. Tekrar dene.', 401);
    }
    clearLoginFailures(ip);
    return jsonResponse(
      { ok: true },
      { headers: { 'Set-Cookie': sessionCookie(request, createSessionToken(config)) } },
    );
  } catch (error) {
    logServerError('login', error);
    return errorResponse('Sunucu girişi şu anda hazır değil. Lütfen daha sonra tekrar dene.', 503);
  }
}
