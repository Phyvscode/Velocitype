import crypto from 'crypto';

let ephemeralDevSecret: string | null = null;

/**
 * Returns the JWT signing secret from environment variables.
 * Never falls back to a predictable hardcoded string.
 */
export const getJwtSecret = (): string => {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable must be set and at least 16 characters in production.');
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = envSecret || crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
};

const normalizeOrigin = (origin: string): string => origin.trim().replace(/\/+$/, '');

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
];

const LOCALHOST_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

const HOSTED_FRONTEND_ORIGIN_PATTERNS = [
  /^https:\/\/([a-z0-9-]+\.)*vercel\.app$/i,
  /^https:\/\/([a-z0-9-]+\.)*netlify\.app$/i,
  /^https:\/\/([a-z0-9-]+\.)*onrender\.com$/i,
  /^https:\/\/([a-z0-9-]+\.)*pages\.dev$/i,
  /^https:\/\/([a-z0-9-]+\.)*github\.io$/i,
  /^https:\/\/([a-z0-9-]+\.)*velocitype\.[a-z]{2,}$/i,
];

/**
 * Returns the list of allowed CORS origins from environment variables.
 */
export const getAllowedOrigins = (): string[] => {
  const raw = process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || '';
  const configured = raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  if (configured.length > 0) {
    return configured;
  }

  return DEFAULT_DEV_ORIGINS;
};

/**
 * Checks whether an incoming request Origin is allowed by CORS policy.
 */
export const isOriginAllowed = (origin?: string): boolean => {
  if (!origin) return true;

  const normalized = normalizeOrigin(origin);
  const raw = process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || '';
  const configured = raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  if (configured.length > 0) {
    if (configured.includes('*') || configured.includes(normalized)) {
      return true;
    }
    if (process.env.NODE_ENV !== 'production' && LOCALHOST_ORIGIN_REGEX.test(normalized)) {
      return true;
    }
    return false;
  }

  if (LOCALHOST_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  return HOSTED_FRONTEND_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized));
};
