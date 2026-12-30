export function jsonResponse(data, { status = 200, headers = {} } = {}) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function errorResponse(message, status = 400, extra = {}) {
  return jsonResponse({ ok: false, error: message, ...extra }, { status });
}

export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

/**
 * Çerezle yapılan değişikliklerde tarayıcıların gönderdiği Origin başlığını doğrular.
 * Origin yoksa (doğrudan API istemcileri) istek reddedilmez; oturum çerezi yine gerekir.
 */
export function hasValidOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const requestHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
      .split(',')[0]
      .trim();
    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
}

export async function readJsonBody(request, maxBytes = 64 * 1024) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > maxBytes) {
    const error = new Error('İstek çok büyük.');
    error.status = 413;
    throw error;
  }
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    const error = new Error('İstek çok büyük.');
    error.status = 413;
    throw error;
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    const error = new Error('İstek gövdesi geçerli JSON değil.');
    error.status = 400;
    throw error;
  }
}

export function logServerError(context, error) {
  console.error(`[odev-teslim] ${context}:`, error?.message || error);
}
