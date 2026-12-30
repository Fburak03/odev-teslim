import { sessionCookie } from '@/lib/auth';
import { errorResponse, hasValidOrigin, jsonResponse } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!hasValidOrigin(request)) return errorResponse('Geçersiz istek kaynağı.', 403);
  return jsonResponse(
    { ok: true },
    { headers: { 'Set-Cookie': sessionCookie(request, '', { clear: true }) } },
  );
}
