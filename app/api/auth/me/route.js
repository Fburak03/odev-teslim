import { requireTeacher } from '@/lib/auth';
import { errorResponse, jsonResponse, logServerError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const config = await requireTeacher(request);
    return jsonResponse({ ok: true, authenticated: Boolean(config) });
  } catch (error) {
    logServerError('auth me', error);
    return errorResponse('Oturum kontrol edilemedi.', 503);
  }
}
