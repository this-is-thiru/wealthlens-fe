import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from '../models/problem-detail.model';
import { sanitizeApiEndpoints } from './api-text-sanitizer.util';

function tryParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Extracts an RFC 9457 `ProblemDetail` payload from an `HttpErrorResponse` (or plain error object),
 * including when `responseType: 'text'` causes Angular to hand back `err.error` as a JSON string.
 */
export function parseProblemDetail(err: unknown): ProblemDetail | null {
  const errObj = asRecord(err);
  let body: unknown = errObj ? errObj['error'] : null;

  if (typeof body === 'string') {
    const parsed = tryParseJson(body);
    if (!parsed) return null;
    body = parsed;
  }

  const record = asRecord(body);
  if (!record) return null;

  // Support legacy `{ data: { ... } }` envelope if ever encountered
  const inner = asRecord(record['data']) ?? record;

  if (
    typeof inner['detail'] === 'string' ||
    typeof inner['title'] === 'string' ||
    typeof inner['type'] === 'string'
  ) {
    return inner as ProblemDetail;
  }

  return null;
}

/**
 * Extracts a user-friendly error message from an HTTP error or generic Error,
 * prioritizing RFC 9457 `ProblemDetail.detail`, then `ProblemDetail.title`, then
 * legacy `message` / `error` fields, then plain-text bodies, and finally `fallback`.
 */
export function extractErrorMessage(err: unknown, fallback: string): string {
  const problem = parseProblemDetail(err);
  if (problem?.detail && problem.detail.trim()) {
    return sanitizeApiEndpoints(problem.detail.trim());
  }
  if (problem?.title && problem.title.trim()) {
    return sanitizeApiEndpoints(problem.title.trim());
  }

  const errObj = asRecord(err);
  const rawBody = errObj ? errObj['error'] : null;

  if (typeof rawBody === 'string') {
    const parsed = tryParseJson(rawBody);
    const parsedRec = asRecord(parsed);
    if (parsedRec) {
      const legacy =
        (typeof parsedRec['message'] === 'string' &&
          parsedRec['message'].trim()) ||
        (typeof parsedRec['error'] === 'string' && parsedRec['error'].trim());
      if (legacy) return sanitizeApiEndpoints(legacy);
    } else if (rawBody.trim()) {
      return sanitizeApiEndpoints(rawBody.trim());
    }
  } else {
    const bodyRec = asRecord(rawBody);
    const inner = (bodyRec && asRecord(bodyRec['data'])) || bodyRec;
    if (inner) {
      const legacy =
        (typeof inner['message'] === 'string' && inner['message'].trim()) ||
        (typeof inner['error'] === 'string' && inner['error'].trim());
      if (legacy) return sanitizeApiEndpoints(legacy);
    }
  }

  // Avoid leaking Angular's technical "Http failure response for <url>..." to end users
  const isHttpError =
    err instanceof HttpErrorResponse ||
    (errObj && errObj['name'] === 'HttpErrorResponse');
  if (
    !isHttpError &&
    errObj &&
    typeof errObj['message'] === 'string' &&
    errObj['message'].trim()
  ) {
    return sanitizeApiEndpoints(errObj['message'].trim());
  }

  return sanitizeApiEndpoints(fallback);
}

/**
 * Parses the HTTP `Retry-After` response header (either integer seconds or HTTP-date),
 * falling back to parsing seconds from RFC 9457 `ProblemDetail.detail` (e.g.
 * `"Too many attempts; try again in 45 seconds"`) when CORS does not expose `Retry-After`.
 */
export function parseRetryAfterSeconds(err: unknown): number | null {
  if (err instanceof HttpErrorResponse && err.headers) {
    const header = err.headers.get('Retry-After');
    if (header) {
      const trimmed = header.trim();
      if (/^\d+$/.test(trimmed)) {
        const seconds = Number.parseInt(trimmed, 10);
        if (Number.isFinite(seconds) && seconds > 0) return seconds;
      } else {
        const targetMs = Date.parse(trimmed);
        if (!Number.isNaN(targetMs)) {
          const diffSeconds = Math.ceil((targetMs - Date.now()) / 1000);
          if (diffSeconds > 0) return diffSeconds;
        }
      }
    }
  }

  const problem = parseProblemDetail(err);
  const detail = problem?.detail?.trim();
  if (detail) {
    const match = /\b(\d+)\s+seconds?\b/i.exec(detail);
    if (match) {
      const seconds = Number.parseInt(match[1], 10);
      if (Number.isFinite(seconds) && seconds > 0) return seconds;
    }
  }

  return null;
}

/**
 * Formats a user-facing 429 rate-limit message using `ProblemDetail.detail` and/or `Retry-After`.
 */
export function formatRateLimitMessage(
  err: unknown,
  fallback = 'Too many attempts. Please wait a moment and try again.',
): string {
  const retryAfter = parseRetryAfterSeconds(err);
  const problem = parseProblemDetail(err);
  const detail = problem?.detail?.trim();

  if (detail && retryAfter) {
    return detail.toLowerCase().includes('second') ||
      detail.toLowerCase().includes('minute')
      ? detail
      : `${detail} Please try again in ${retryAfter} seconds.`;
  }
  if (detail) return detail;
  if (retryAfter) {
    return `Too many attempts. Please try again in ${retryAfter} seconds.`;
  }
  return fallback;
}
