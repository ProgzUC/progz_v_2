import { sendError } from "../utils/apiError.js";
import { getClientIp } from "./rateLimit.js";

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || 10);
const WINDOW_MS = Number(process.env.LOGIN_WINDOW_MS || 10 * 60 * 1000);
const LOCK_MS = Number(process.env.LOGIN_LOCK_MS || 5 * 60 * 1000);

const attempts = new Map();

const getClientKey = (req) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (email) return `${getClientIp(req)}:${email}`;
  const token = String(req.params?.token || "").trim();
  if (token) return `${getClientIp(req)}:magic:${token.slice(0, 16)}`;
  return `${getClientIp(req)}:anon`;
};

const getRetryAfterSeconds = (until) => {
  const msRemaining = Math.max(0, until - Date.now());
  return Math.max(1, Math.ceil(msRemaining / 1000));
};

export const loginLockMessage = (retryAfterSeconds) => {
  const minutes = Math.max(1, Math.ceil(Number(retryAfterSeconds || 0) / 60));
  return `Too many login attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
};

export const rejectLockedLogin = (res) => {
  const retryAfter = res.locals.loginRetryAfter || 60;
  return sendError(res, 429, loginLockMessage(retryAfter), {
    code: "LOGIN_RATE_LIMITED",
    retryAfter,
  });
};

export const loginRateLimit = (req, res, next) => {
  // Skip lockout in local/dev so testing is not blocked after failed attempts.
  if (process.env.NODE_ENV === "test" || process.env.NODE_ENV === "development") {
    res.locals.loginRateLimitKey = getClientKey(req);
    return next();
  }
  const key = getClientKey(req);
  const now = Date.now();
  const record = attempts.get(key);

  if (!record) {
    res.locals.loginRateLimitKey = key;
    return next();
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    // Keep checking credentials so a correct password can unlock the account.
    res.locals.loginRateLimitKey = key;
    res.locals.loginRateLimited = true;
    res.locals.loginRetryAfter = getRetryAfterSeconds(record.lockedUntil);
    return next();
  }

  if (now - record.firstAttemptAt > WINDOW_MS) {
    attempts.delete(key);
  }

  res.locals.loginRateLimitKey = key;
  next();
};

export const recordLoginFailure = (key) => {
  if (!key) return;

  const now = Date.now();
  const current = attempts.get(key);

  if (current?.lockedUntil && current.lockedUntil > now) {
    return;
  }

  if (!current || now - current.firstAttemptAt > WINDOW_MS) {
    attempts.set(key, {
      count: 1,
      firstAttemptAt: now,
      lockedUntil: null,
    });
    return;
  }

  current.count += 1;
  if (current.count >= MAX_ATTEMPTS) {
    current.lockedUntil = now + LOCK_MS;
  }
  attempts.set(key, current);
};

export const clearLoginFailures = (key) => {
  if (!key) return;
  attempts.delete(key);
};
