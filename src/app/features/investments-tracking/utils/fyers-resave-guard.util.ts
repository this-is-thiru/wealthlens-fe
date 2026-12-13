/**
 * `W-540e` — heuristic, client-side, non-blocking detector for the signatures Excel
 * leaves behind when a genuine Fyers tradebook CSV is opened and resaved. Each
 * signature below breaks the backend's strict `FyersTradebook` parser, which checks
 * UTF-8 bytes exactly: the header `Symbol name, Symbol code, Date & time, Side,
 * Product type, Qty, Traded price, Total value, Segment, Exchange order ID, OMS
 * order ID`; dates as `dd MMM uuuu, hh:mm:ss a`; numbers as `9,999.99` (always two
 * decimals); and order ids as the spreadsheet formula `="digits"`.
 *
 * This runs on the file's raw text, not the SheetJS-parsed preview — SheetJS
 * normalizes dates/numbers for display, which would hide exactly what this looks for.
 */

export type FyersResaveSignatureCode =
  | 'CRLF_LINE_ENDINGS'
  | 'MISSING_AMPM'
  | 'MISSING_DECIMALS'
  | 'EVALUATED_ORDER_ID';

export interface FyersResaveWarning {
  code: FyersResaveSignatureCode;
  message: string;
}

const FYERS_HEADER = [
  'Symbol name',
  'Symbol code',
  'Date & time',
  'Side',
  'Product type',
  'Qty',
  'Traded price',
  'Total value',
  'Segment',
  'Exchange order ID',
  'OMS order ID',
];

const DATE_TIME_NO_AMPM_RE = /^\d{2} [A-Za-z]{3} \d{4}, \d{2}:\d{2}:\d{2}$/;
const DATE_TIME_WITH_AMPM_RE =
  /^\d{2} [A-Za-z]{3} \d{4}, \d{2}:\d{2}:\d{2} (AM|PM)$/i;
const FORMULA_ID_RE = /^="(\d+)"$/;
const BARE_DIGITS_RE = /^\d+$/;

const MAX_SAMPLE_ROWS = 25;

/** Lenient CSV line splitter mirroring the backend's quoting rules (best-effort, never throws). */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let i = 0;
  const len = line.length;
  while (true) {
    let field = '';
    if (i < len && line[i] === '"') {
      i++;
      while (i < len) {
        const ch = line[i];
        if (ch !== '"') {
          field += ch;
          i++;
        } else if (i + 1 < len && line[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          i++;
          break;
        }
      }
    } else {
      while (i < len && line[i] !== ',') {
        field += line[i];
        i++;
      }
    }
    fields.push(field);
    if (i >= len || line[i] !== ',') {
      return fields;
    }
    i++;
  }
}

function findHeaderIndex(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, '');
    if (!line.trim()) continue;
    const fields = splitCsvLine(line).map((f) => f.trim());
    if (
      fields.length === FYERS_HEADER.length &&
      fields.every((f, idx) => f === FYERS_HEADER[idx])
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Scans a Fyers tradebook's raw file text for resave signatures. Returns an empty
 * array when the text doesn't look like a Fyers tradebook at all (no 11-column
 * header found even after tolerating a stray CRLF) — this guard only warns about
 * files it can actually recognize.
 */
export function detectFyersResaveSignatures(
  rawText: string,
): FyersResaveWarning[] {
  const warnings: FyersResaveWarning[] = [];
  if (!rawText) return warnings;

  const hasCrlf = rawText.includes('\r\n');
  const lines = rawText.split('\n');
  const headerIndex = findHeaderIndex(lines);
  if (headerIndex === -1) {
    return warnings;
  }

  if (hasCrlf) {
    warnings.push({
      code: 'CRLF_LINE_ENDINGS',
      message:
        'This file uses Windows-style line endings (CRLF) — a common sign Excel resaved it. The backend matches the Fyers header exactly, and a stray carriage return on it can cause "No Fyers tradebook header found".',
    });
  }

  let missingAmPm = false;
  let missingDecimals = false;
  let evaluatedOrderId = false;

  const sampleLines = lines
    .slice(headerIndex + 1, headerIndex + 1 + MAX_SAMPLE_ROWS)
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim());

  for (const line of sampleLines) {
    const fields = splitCsvLine(line).map((f) => f.trim());
    if (fields.length !== FYERS_HEADER.length) continue;

    const dateTime = fields[2];
    if (
      !missingAmPm &&
      DATE_TIME_NO_AMPM_RE.test(dateTime) &&
      !DATE_TIME_WITH_AMPM_RE.test(dateTime)
    ) {
      missingAmPm = true;
    }

    if (!missingDecimals) {
      for (const idx of [5, 6, 7]) {
        if (BARE_DIGITS_RE.test(fields[idx])) {
          missingDecimals = true;
          break;
        }
      }
    }

    if (!evaluatedOrderId) {
      for (const idx of [9, 10]) {
        const value = fields[idx];
        if (BARE_DIGITS_RE.test(value) && !FORMULA_ID_RE.test(value)) {
          evaluatedOrderId = true;
          break;
        }
      }
    }
  }

  if (missingAmPm) {
    warnings.push({
      code: 'MISSING_AMPM',
      message:
        'Some "Date & time" values are missing AM/PM — Excel sometimes strips this on resave. The backend expects exactly "02 Apr 2025, 12:38:01 PM".',
    });
  }
  if (missingDecimals) {
    warnings.push({
      code: 'MISSING_DECIMALS',
      message:
        'Some Qty/Traded price/Total value values look like whole numbers without decimals — Excel often strips a trailing ".00" on resave. The backend expects exactly two decimals, e.g. "10.00".',
    });
  }
  if (evaluatedOrderId) {
    warnings.push({
      code: 'EVALUATED_ORDER_ID',
      message:
        'Some order id values look like plain numbers rather than the ="..." formula the original export writes — Excel evaluates this formula on resave. The backend expects the ="digits" form.',
    });
  }

  return warnings;
}
