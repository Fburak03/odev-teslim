import crypto from 'node:crypto';
import { AUTH_CONFIG_PATH, readJsonBlob, writeJsonBlob } from './store.js';

export const SESSION_COOKIE = 'odev_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60;
const PIN_RE = /^\d{6,12}$/;

function configError(message) {
  const error = new Error(message);
  error.code = 'CONFIG_ERROR';
  return error;
}

function envPin() {
  const pin = process.env.TEACHER_PIN || '';
  if (!PIN_RE.test(pin)) {
    throw configError('TEACHER_PIN ortam değişkeni 6-12 rakam olmalıdır.');
  }
  return pin;
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || '';
  if (secret.length < 32) {
    throw configError('SESSION_SECRET ortam değişkeni en az 32 karakter olmalıdır.');
  }
  return secret;
}

function hashPin(pin, saltHex) {
  return crypto.scryptSync(pin, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function pinRecord(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    pinSalt: salt,
    pinHash: hashPin(pin, salt),
    sessionVersion: crypto.randomBytes(8).toString('hex'),
  };
}

export function isValidPin(pin) {
  return typeof pin === 'string' && PIN_RE.test(pin);
}

export function verifyPin(pin, config) {
  if (!isValidPin(pin) || !config?.pinSalt || !config?.pinHash) return false;
  const attempted = Buffer.from(hashPin(pin, config.pinSalt), 'hex');
  const stored = Buffer.from(config.pinHash, 'hex');
  return attempted.length === stored.length && crypto.timingSafeEqual(attempted, stored);
}

/** İlk çalıştırmada auth kaydını TEACHER_PIN'den oluşturur; sonraki girişlerde Blob'daki kaydı kullanır. */
export async function getAuthConfig({ create = true } = {}) {
  let config = await readJsonBlob(AUTH_CONFIG_PATH);
  if (config && typeof config === 'object' && config.pinHash && config.sessionVersion) return config;
  if (!create) return null;

  const initialPin = envPin();
  const candidate = {
    version: 1,
    ...pinRecord(initialPin),
    updatedAt: new Date().toISOString(),
  };

  try {
    await writeJsonBlob(AUTH_CONFIG_PATH, candidate, { allowOverwrite: false });
    return candidate;
  } catch (error) {
    // Başka bir örnek aynı anda oluşturduysa onun kaydını kullan.
    config = await readJsonBlob(AUTH_CONFIG_PATH);
    if (config?.pinHash && config?.sessionVersion) return config;
    throw error;
  }
}

function sign(data) {
  return crypto.createHmac('sha256', sessionSecret()).update(data).digest('base64url');
}

export function createSessionToken(config) {
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
      sv: config.sessionVersion,
    }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token, config) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!payload || !signature) return false;
  try {
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return false;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return (
      typeof data.exp === 'number' &&
      data.exp > Math.floor(Date.now() / 1000) &&
      data.sv === config.sessionVersion
    );
  } catch {
    return false;
  }
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isHttps(request) {
  const proto = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
  return proto === 'https' || new URL(request.url).protocol === 'https:';
}

export function sessionCookie(request, token, { clear = false } = {}) {
  const parts = [
    `${SESSION_COOKIE}=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${clear ? 0 : SESSION_TTL_SECONDS}`,
  ];
  if (isHttps(request)) parts.push('Secure');
  return parts.join('; ');
}

/** Geçerli öğretmen oturumu varsa auth kaydını, yoksa null döner. */
export async function requireTeacher(request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const config = await getAuthConfig({ create: false });
  if (!config) return null;
  return verifySessionToken(token, config) ? config : null;
}

/** Yeni PIN'i kaydeder, oturum sürümünü değiştirerek eski oturumları geçersiz kılar. */
export async function updatePin(newPin) {
  const candidate = {
    version: 1,
    ...pinRecord(newPin),
    updatedAt: new Date().toISOString(),
  };
  await writeJsonBlob(AUTH_CONFIG_PATH, candidate, { allowOverwrite: true });
  return candidate;
}

// Giriş denemeleri için bellek içi, örnek başına kaba bir sınırlama.
const attemptStore = (globalThis.__odevLoginAttempts ||= new Map());
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

function pruneAttempts(now = Date.now()) {
  for (const [key, value] of attemptStore) {
    if (value.resetAt <= now) attemptStore.delete(key);
  }
}

export function loginAllowed(ip) {
  pruneAttempts();
  const entry = attemptStore.get(ip);
  return !entry || entry.failures < MAX_FAILED_ATTEMPTS;
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  const entry = attemptStore.get(ip);
  if (!entry || entry.resetAt <= now) {
    attemptStore.set(ip, { failures: 1, resetAt: now + ATTEMPT_WINDOW_MS });
  } else {
    entry.failures += 1;
  }
}

export function clearLoginFailures(ip) {
  attemptStore.delete(ip);
}

export const AUTH_SESSION_TTL_SECONDS = SESSION_TTL_SECONDS;
