const SESSION_COOKIE_NAME = 'journal_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const GEMINI_MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1';
const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const loginRateLimits = new Map<string, { count: number; resetAt: number }>();

export function getGeminiApiKey(env: {
  GEMINI_API_KEY?: string;
  GEMINI_API_KEYS?: string;
}): string {
  const single = normalizeApiKey(env.GEMINI_API_KEY);
  if (single) return single;
  const first = normalizeApiKey(env.GEMINI_API_KEYS?.split(',')[0]);
  return first;
}

export function normalizeApiKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  const separatorIndex = value.indexOf('=');
  if (separatorIndex > 0 && /^[A-Za-z_][A-Za-z0-9_]*$/.test(value.slice(0, separatorIndex).trim())) {
    value = value.slice(separatorIndex + 1).trim();
  }
  return value.replace(/^(['"])(.*)\1$/, '$2').trim();
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

async function sha256(text: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

export async function secretsMatch(provided: unknown, expected: unknown): Promise<boolean> {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const [providedHash, expectedHash] = await Promise.all([sha256(provided), sha256(expected)]);
  return timingSafeEqualBytes(providedHash, expectedHash);
}

export async function verifyGeminiLoginKey(
  provided: string,
  expected: string,
  fetcher: typeof fetch = fetch
): Promise<'not_configured' | 'identity_mismatch' | 'invalid_key' | 'unavailable' | 'valid'> {
  if (!expected) return 'not_configured';
  if (!provided || !(await secretsMatch(provided, expected))) return 'identity_mismatch';

  try {
    const response = await fetcher(GEMINI_MODELS_URL, {
      headers: { 'x-goog-api-key': provided },
      signal: AbortSignal.timeout(8_000),
    });
    if ([400, 401, 403].includes(response.status)) return 'invalid_key';
    if (!response.ok) return 'unavailable';
    const body = (await response.json()) as { models?: unknown[] };
    return Array.isArray(body?.models) && body.models.length > 0 ? 'valid' : 'invalid_key';
  } catch {
    return 'unavailable';
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function hmacSha256(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return new Uint8Array(signature);
}

export async function createSessionToken(secret: string, now = Date.now()): Promise<string> {
  const issuedAt = Math.floor(now / 1000);
  const payloadBytes = new TextEncoder().encode(
    JSON.stringify({ sub: 'owner', iat: issuedAt, exp: issuedAt + SESSION_TTL_SECONDS })
  );
  const payload = bytesToBase64Url(payloadBytes);
  const signature = bytesToBase64Url(await hmacSha256(secret, payload));
  return `${payload}.${signature}`;
}

export async function verifySessionToken(
  token: string,
  secret: string,
  now = Date.now()
): Promise<boolean> {
  try {
    const [payload, signature, ...extraParts] = token.split('.');
    if (!payload || !signature || extraParts.length > 0) return false;

    const suppliedSignature = base64UrlToBytes(signature);
    if (!suppliedSignature) return false;
    const expectedSignature = await hmacSha256(secret, payload);
    if (!timingSafeEqualBytes(suppliedSignature, expectedSignature)) return false;

    const payloadBytes = base64UrlToBytes(payload);
    if (!payloadBytes) return false;
    const session = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      sub?: string;
      iat?: number;
      exp?: number;
    };
    const currentTime = Math.floor(now / 1000);
    return (
      session.sub === 'owner' &&
      Number.isInteger(session.iat) &&
      Number.isInteger(session.exp) &&
      (session.iat as number) <= currentTime + 60 &&
      (session.exp as number) > currentTime &&
      (session.exp as number) > (session.iat as number) &&
      (session.exp as number) - (session.iat as number) <= SESSION_TTL_SECONDS
    );
  } catch {
    return false;
  }
}

function readCookie(request: Request, name: string): string {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return '';
  const prefix = `${name}=`;
  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : '';
}

export async function hasValidSession(
  request: Request,
  secret: string,
  now = Date.now()
): Promise<boolean> {
  if (!secret) return false;
  return verifySessionToken(readCookie(request, SESSION_COOKIE_NAME), secret, now);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

export function consumeLoginRateLimit(clientKey: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  for (const [key, entry] of loginRateLimits.entries()) {
    if (now >= entry.resetAt) loginRateLimits.delete(key);
  }
  const bucketKey = Array.from(sha256Sync(clientKey)).join(',');
  const existing = loginRateLimits.get(bucketKey);
  if (!existing || now >= existing.resetAt) {
    loginRateLimits.set(bucketKey, { count: 1, resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (existing.count >= LOGIN_RATE_LIMIT_MAX) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

// Синхронный SHA-256 недоступен в Web Crypto — используем простой не криптостойкий bucket,
// rate limit здесь best-effort защита от перебора, а не граница безопасности.
function sha256Sync(text: string): Uint8Array {
  const bytes = new TextEncoder().encode(text);
  const out = new Uint8Array(32);
  for (let i = 0; i < bytes.length; i += 1) {
    out[i % 32] = (out[i % 32] + bytes[i] * (i + 1)) % 256;
  }
  return out;
}

export function resetLoginRateLimit(clientKey: string): void {
  loginRateLimits.delete(Array.from(sha256Sync(clientKey)).join(','));
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim() ?? request.headers.get('host');
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const protocol = forwardedProtocol || (request.url.startsWith('https:') ? 'https' : 'http');
  if (!origin || !host) return false;
  try {
    return new URL(origin).origin === new URL(`${protocol}://${host}`).origin;
  } catch {
    return false;
  }
}

export function isSecureRequest(request: Request): boolean {
  const protocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  return protocol ? protocol === 'https' : request.url.startsWith('https:');
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}${secure ? '; Secure' : ''}`;
}

export function expiredSessionCookie(secure: boolean): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure ? '; Secure' : ''}`;
}
