import * as XLSX from 'xlsx';
import {
  ALLOWED_BROKERS,
  ALLOWED_TRADE_ASSET_TYPES,
  ALLOWED_TRADE_SEGMENTS,
  ALLOWED_TRANSACTION_TYPES,
  BrokerName,
  MAX_UPLOAD_FILE_SIZE_BYTES,
} from '@models/asset-request.model';

export interface ParsedTemplateSheet {
  headers: string[];
  rows: Record<string, unknown>[];
  textDateRows: number;
  rowIssues: string[];
}

export interface BrokerFormatSpec {
  extension: '.xlsx' | '.csv';
  accept: string;
  formatLabel: string;
  description: string;
  note?: string;
}

export const BROKER_FORMAT_SPECS: Record<BrokerName, BrokerFormatSpec> = {
  ZERODHA: {
    extension: '.xlsx',
    accept: '.xlsx',
    formatLabel: 'XLSX',
    description:
      'Raw Zerodha equity or mutual fund tradebook (.xlsx, Max 20 MB).',
  },
  UPSTOX: {
    extension: '.xlsx',
    accept: '.xlsx',
    formatLabel: 'XLSX',
    description:
      'Raw Upstox equity or mutual fund trade statement (.xlsx, Max 20 MB).',
  },
  FYERS: {
    extension: '.csv',
    accept: '.csv',
    formatLabel: 'CSV',
    description: 'Raw Fyers UTF-8 tradebook export (.csv, Max 20 MB).',
    note: 'Fyers CSV exports omit exchange — select NSE or BSE above (supports Delivery, Intraday, and "-" product types).',
  },
};

const REQUIRED_ENUM_COLUMNS: Record<string, readonly string[]> = {
  'broker name': ALLOWED_BROKERS,
  'asset type': ALLOWED_TRADE_ASSET_TYPES,
  'transaction type': ALLOWED_TRANSACTION_TYPES,
};

const OPTIONAL_ENUM_COLUMNS: Record<string, readonly string[]> = {
  segment: ALLOWED_TRADE_SEGMENTS,
};

const BACKEND_DATE_COLUMNS = new Set(['transaction date', 'maturity date']);
/** D4: STOCK CODE is shown in preview; only email and maturity date stay hidden. */
const PREVIEW_EXCLUDED_COLUMNS = new Set(['email', 'maturity date']);

export function formatFileSize(size: number): string {
  return size < 1024 * 1024
    ? `${(size / 1024).toFixed(2)} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

export function validateTemplateFile(file: File): string | null {
  const ext = getFileExtension(file.name);
  if (ext !== '.xlsx') {
    return ext === '.xls'
      ? 'Old .xls files are not supported. Open it in Excel and save as .xlsx.'
      : `We accept .xlsx files only. Your file is ${ext || 'unknown type'}.`;
  }
  if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
    return `Maximum size is 20 MB. Yours is ${formatFileSize(file.size)}. Try splitting the file by quarter.`;
  }
  return null;
}

export function validateBrokerFile(
  file: File,
  brokerName: BrokerName,
): string | null {
  const spec = BROKER_FORMAT_SPECS[brokerName];
  const ext = getFileExtension(file.name);
  if (ext !== spec.extension) {
    return `${brokerName} tradebooks must be ${spec.extension} files. Your file is ${ext || 'unknown type'}.`;
  }
  if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
    return `Maximum size is 20 MB. Yours is ${formatFileSize(file.size)}.`;
  }
  return null;
}

export function isTypeColumn(col: string): boolean {
  const c = col.toLowerCase();
  return (
    c === 'type' ||
    c === 'transaction type' ||
    c === 'action' ||
    c === 'buy/sell' ||
    c === 'side'
  );
}

export function isPriceColumn(col: string): boolean {
  const c = col.toLowerCase();
  return (
    c.includes('price') ||
    c.includes('amount') ||
    c.includes('total') ||
    c.includes('value') ||
    c.includes('charge') ||
    c.includes('tax') ||
    c.includes('brokerage') ||
    c.includes('rate')
  );
}

export function isQtyColumn(col: string): boolean {
  const c = col.toLowerCase();
  return (
    c.includes('qty') ||
    c.includes('quantity') ||
    c.includes('volume') ||
    c.includes('shares')
  );
}

export function isDateColumn(col: string): boolean {
  const c = col.toLowerCase();
  return c.includes('date') || c.includes('time');
}

export function parseNumberCell(value: unknown): number | string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return value;
  let str = String(value)
    .trim()
    .replace(/[,\s₹$]/g, '');
  const negative = /^\(.*\)$/.test(str);
  if (negative) str = str.slice(1, -1);
  const parsed = Number(str);
  if (!str || !Number.isFinite(parsed)) return String(value);
  return negative ? -parsed : parsed;
}

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function todayLocalYmd(): string {
  const now = new Date();
  return formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Normalises Excel serials and common text formats to YYYY-MM-DD without timezone drift. */
export function parseDateCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';

  if (typeof value === 'number') {
    const date = new Date(
      Date.UTC(1899, 11, 30) + Math.round(value * 86400) * 1000,
    );
    return formatYmd(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
    );
  }

  const str = String(value).trim();
  if (!str) return '';

  const ymd = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) return formatYmd(+ymd[1], +ymd[2], +ymd[3]);

  const dmy = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) return formatYmd(+dmy[3], +dmy[2], +dmy[1]);

  const date = new Date(str.replace(/-/g, ' '));
  if (Number.isNaN(date.getTime())) return str;
  return formatYmd(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

const isFilled = (v: unknown): boolean =>
  v !== '' && v !== null && v !== undefined;

interface SheetColumnMeta {
  columns: {
    header: string;
    index: number;
    kind: 'date' | 'number' | 'text';
  }[];
  headerlessIndexes: number[];
  strictDateIndexes: number[];
  requiredEnums: {
    header: string;
    index: number;
    allowed: readonly string[];
  }[];
  optionalEnums: {
    header: string;
    index: number;
    allowed: readonly string[];
  }[];
  stockCodeIndex: number;
  priceIndex: number;
  quantityIndex: number;
  transactionDateIndex: number;
  hasRetiredAccountTypeColumn: boolean;
}

function inspectHeaderRow(headerRow: unknown[]): SheetColumnMeta {
  const meta: SheetColumnMeta = {
    columns: [],
    headerlessIndexes: [],
    strictDateIndexes: [],
    requiredEnums: [],
    optionalEnums: [],
    stockCodeIndex: -1,
    priceIndex: -1,
    quantityIndex: -1,
    transactionDateIndex: -1,
    hasRetiredAccountTypeColumn: false,
  };

  headerRow.forEach((rawHeader, index) => {
    const trimmed = String(rawHeader ?? '').trim();
    if (!trimmed) {
      meta.headerlessIndexes.push(index);
      return;
    }

    const lower = trimmed.toLowerCase();
    if (lower === 'account type') meta.hasRetiredAccountTypeColumn = true;
    if (BACKEND_DATE_COLUMNS.has(lower)) meta.strictDateIndexes.push(index);
    if (lower === 'transaction date') meta.transactionDateIndex = index;
    if (lower === 'stock code') meta.stockCodeIndex = index;
    if (lower === 'price') meta.priceIndex = index;
    if (lower === 'quantity') meta.quantityIndex = index;

    const reqAllowed = REQUIRED_ENUM_COLUMNS[lower];
    if (reqAllowed) {
      meta.requiredEnums.push({ header: trimmed, index, allowed: reqAllowed });
    }
    const optAllowed = OPTIONAL_ENUM_COLUMNS[lower];
    if (optAllowed) {
      meta.optionalEnums.push({ header: trimmed, index, allowed: optAllowed });
    }

    if (PREVIEW_EXCLUDED_COLUMNS.has(lower)) return;

    const kind = isDateColumn(trimmed)
      ? 'date'
      : isPriceColumn(trimmed) || isQtyColumn(trimmed)
        ? 'number'
        : 'text';
    meta.columns.push({ header: trimmed, index, kind });
  });

  return meta;
}

function validateDataRow(
  row: unknown[],
  excelRow: number,
  meta: SheetColumnMeta,
  todayYmd: string,
  rowIssues: string[],
): void {
  // Values in columns without a header are rejected by backend AssetRequestParserImpl.
  for (const idx of meta.headerlessIndexes) {
    if (isFilled(row[idx])) {
      rowIssues.push(
        `Row ${excelRow}: has a value in column ${idx + 1}, which has no header`,
      );
    }
  }

  for (const { header, index, allowed } of meta.requiredEnums) {
    const val = row[index];
    if (!isFilled(val)) {
      rowIssues.push(`Row ${excelRow}: ${header} is empty`);
    } else if (
      header.toLowerCase() === 'asset type' &&
      String(val).trim() === 'LAND_OR_BUILDING'
    ) {
      rowIssues.push(
        `Row ${excelRow}: ${header} "LAND_OR_BUILDING" is not allowed for broker trade uploads`,
      );
    } else if (typeof val !== 'string' || !allowed.includes(val)) {
      rowIssues.push(
        `Row ${excelRow}: ${header} "${val}" must be one of ${allowed.join(', ')}`,
      );
    }
  }

  for (const { header, index, allowed } of meta.optionalEnums) {
    const val = row[index];
    if (!isFilled(val)) continue;
    if (typeof val !== 'string' || !allowed.includes(val)) {
      rowIssues.push(
        `Row ${excelRow}: ${header} "${val}" must be one of ${allowed.join(', ')}`,
      );
    }
  }

  if (meta.stockCodeIndex >= 0) {
    const code = row[meta.stockCodeIndex];
    if (typeof code === 'string' && code !== code.trim()) {
      rowIssues.push(
        `Row ${excelRow}: STOCK CODE "${code}" must not have leading or trailing spaces`,
      );
    }
  }

  if (meta.quantityIndex >= 0) {
    const rawQty = row[meta.quantityIndex];
    const parsedQty = parseNumberCell(rawQty);
    if (!isFilled(rawQty) || typeof parsedQty !== 'number' || parsedQty <= 0) {
      rowIssues.push(`Row ${excelRow}: QUANTITY must be greater than 0`);
    }
  }

  if (meta.priceIndex >= 0) {
    const rawPrice = row[meta.priceIndex];
    const parsedPrice = parseNumberCell(rawPrice);
    if (
      !isFilled(rawPrice) ||
      typeof parsedPrice !== 'number' ||
      parsedPrice < 0
    ) {
      rowIssues.push(`Row ${excelRow}: PRICE must be 0 or greater`);
    }
  }

  if (meta.transactionDateIndex >= 0) {
    const rawDate = row[meta.transactionDateIndex];
    if (typeof rawDate === 'number') {
      const ymd = parseDateCell(rawDate);
      if (ymd && ymd > todayYmd) {
        rowIssues.push(
          `Row ${excelRow}: TRANSACTION DATE (${ymd}) cannot be in the future`,
        );
      }
    }
  }
}

/**
 * Parses and validates a WealthLens Excel template sheet against backend
 * `AssetRequestParserImpl` & `PortfolioService.validateAssetRequest` rules.
 * Completely blank rows are skipped silently (matching backend `hasAnyValue(row)`).
 */
export function parseTemplateSheet(
  sheet: XLSX.WorkSheet | undefined,
  todayYmd: string = todayLocalYmd(),
): ParsedTemplateSheet {
  const empty: ParsedTemplateSheet = {
    headers: [],
    rows: [],
    textDateRows: 0,
    rowIssues: [],
  };
  if (!sheet) return empty;

  const rawData = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: true,
    defval: '',
  });
  if (rawData.length < 2) return empty;

  const firstExcelRow = sheet['!ref']
    ? XLSX.utils.decode_range(sheet['!ref']).s.r + 1
    : 1;
  const headerRow = rawData[0] || [];
  const meta = inspectHeaderRow(headerRow);

  const rows: Record<string, unknown>[] = [];
  const rowIssues: string[] = [];
  let textDateRows = 0;

  if (meta.hasRetiredAccountTypeColumn) {
    rowIssues.push(
      "The ACCOUNT TYPE column is no longer read: a row's ACCOUNT HOLDER names whose trade it is; remove the column",
    );
  }

  for (let r = 1; r < rawData.length; r++) {
    const row = rawData[r] || [];
    const excelRow = firstExcelRow + r;

    // B3: Backend AssetRequestParserImpl skips empty/formatted blank rows via hasAnyValue(row).
    if (!row.some(isFilled)) continue;

    // Check cells extending beyond the header row length.
    for (let idx = headerRow.length; idx < row.length; idx++) {
      if (isFilled(row[idx])) {
        rowIssues.push(
          `Row ${excelRow}: has a value in column ${idx + 1}, which has no header`,
        );
      }
    }

    validateDataRow(row, excelRow, meta, todayYmd, rowIssues);

    if (!meta.columns.some((c) => isFilled(row[c.index]))) continue;

    if (
      meta.strictDateIndexes.some(
        (i) => isFilled(row[i]) && typeof row[i] !== 'number',
      )
    ) {
      textDateRows++;
    }

    const obj: Record<string, unknown> = {};
    for (const { header, index, kind } of meta.columns) {
      const val = row[index];
      obj[header] = !isFilled(val)
        ? ''
        : kind === 'date'
          ? parseDateCell(val)
          : kind === 'number'
            ? parseNumberCell(val)
            : val;
    }
    rows.push(obj);
  }

  return {
    headers: meta.columns.map((c) => c.header),
    rows,
    textDateRows,
    rowIssues,
  };
}
