export type UtcConversionResult =
  | { ok: true; utc: string }
  | { ok: false; error: string };

const LOCAL_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a JS `Date` instant as `yyyy-MM-dd'T'HH:mm:ss` in UTC (no trailing `Z`),
 * matching backend `TCollectionUtil.DATE_TIME_FORMAT`.
 */
export function formatDateAsBackendUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}`;
}

/**
 * Verifies that a local `Date` resolved to the exact wall-clock components entered by the user.
 * Returns `false` for invalid calendar dates (e.g. Feb 30) and non-existent DST spring-forward times
 * where the browser silently rolled the clock forward.
 */
export function matchesLocalWallClock(
  date: Date,
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
): boolean {
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hours &&
    date.getMinutes() === minutes &&
    date.getSeconds() === seconds
  );
}

/**
 * Converts a `<input type="datetime-local" step="1">` browser-local wall-clock string
 * (`YYYY-MM-DDTHH:mm` or `YYYY-MM-DDTHH:mm:ss`) into the exact UTC wire format
 * `yyyy-MM-dd'T'HH:mm:ss` required by `AccountErasureAdminController` and `BreachNoticeController`.
 *
 * Optionally accepts a custom `buildLocalDate` factory for deterministic DST testing,
 * or `fixedOffsetMinutes` (east of UTC positive, e.g. `+330` for IST `+05:30`, `-300` for `-05:00`)
 * for deterministic timezone-offset testing across UTC CI runners.
 */
export function localDateTimeInputToBackendUtc(
  localValue: string,
  options?: {
    fixedOffsetMinutes?: number;
    buildLocalDate?: (
      y: number,
      m: number,
      d: number,
      hh: number,
      mm: number,
      ss: number,
    ) => Date;
  },
): UtcConversionResult {
  const trimmed = (localValue ?? '').trim();
  const match = LOCAL_DATETIME_RE.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'Enter a valid local date and time (YYYY-MM-DDTHH:mm[:ss]).',
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const seconds = match[6] !== undefined ? Number(match[6]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hours > 23 ||
    minutes > 59 ||
    seconds > 59
  ) {
    return { ok: false, error: 'Date or time components are out of range.' };
  }

  if (options?.fixedOffsetMinutes !== undefined) {
    const utcCheck = new Date(
      Date.UTC(year, month - 1, day, hours, minutes, seconds, 0),
    );
    if (
      utcCheck.getUTCFullYear() !== year ||
      utcCheck.getUTCMonth() !== month - 1 ||
      utcCheck.getUTCDate() !== day
    ) {
      return { ok: false, error: 'Enter a valid calendar date.' };
    }
    const utcMs = utcCheck.getTime() - options.fixedOffsetMinutes * 60_000;
    return { ok: true, utc: formatDateAsBackendUtc(new Date(utcMs)) };
  }

  const localDate = options?.buildLocalDate
    ? options.buildLocalDate(year, month, day, hours, minutes, seconds)
    : new Date(year, month - 1, day, hours, minutes, seconds, 0);

  if (
    !matchesLocalWallClock(localDate, year, month, day, hours, minutes, seconds)
  ) {
    return {
      ok: false,
      error:
        'This local date/time does not exist in your timezone (invalid calendar date or skipped DST spring-forward hour).',
    };
  }

  return { ok: true, utc: formatDateAsBackendUtc(localDate) };
}

/**
 * Formats a backend UTC `LocalDateTime` string (`yyyy-MM-dd'T'HH:mm:ss`) for UI display
 * with an explicit `UTC` label.
 */
export function formatUtcDisplay(utcIso: string | null | undefined): string {
  if (!utcIso) {
    return '—';
  }
  const normalized = utcIso.trim().replace('T', ' ').replace(/Z$/i, '');
  return `${normalized} UTC`;
}
