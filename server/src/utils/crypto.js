import crypto from 'crypto';

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateOpaqueToken(prefix = 'sp_tok', bytes = 32) {
  const raw = crypto.randomBytes(bytes).toString('base64url');
  return `${prefix}_${raw}`;
}

export function verifyPkceS256(codeVerifier, codeChallenge) {
  const digest = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const a = Buffer.from(digest);
  const b = Buffer.from(codeChallenge);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
