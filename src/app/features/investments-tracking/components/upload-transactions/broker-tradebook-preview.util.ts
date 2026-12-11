import * as XLSX from 'xlsx';
import { BrokerName } from '@models/asset-request.model';
import { isDateColumn, parseDateCell } from './upload-validation.util';

export interface ParsedBrokerTradebookPreview {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
  sheetName: string | null;
  detectedHeaderMatched: boolean;
  warning: string | null;
}

const BROKER_REQUIRED_HEADERS: Record<BrokerName, readonly string[]> = {
  ZERODHA: ['symbol', 'isin', 'trade date', 'trade type', 'quantity', 'price'],
  UPSTOX: ['date', 'company', 'scrip code', 'side', 'quantity', 'price'],
  FYERS: [
    'symbol name',
    'symbol code',
    'date & time',
    'side',
    'qty',
    'traded price',
  ],
};

const UPSTOX_TRANSITION_PREFIX =
  'from 19-jul-2025, our broking operations were transitioned';

const EXCEL_FORMULA_ID_RE = /^="([^"]*)"$/;

function normalizeCellText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value).trim();
  const formulaMatch = EXCEL_FORMULA_ID_RE.exec(str);
  return formulaMatch ? formulaMatch[1] : str;
}

function formatPreviewCell(value: unknown, header: string): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  if (typeof value === 'number' && isDateColumn(header)) {
    return parseDateCell(value);
  }
  return normalizeCellText(value);
}

function findHeaderRowIndex(
  matrix: unknown[][],
  brokerName: BrokerName,
): number {
  const required = BROKER_REQUIRED_HEADERS[brokerName];
  for (let i = 0; i < matrix.length; i++) {
    const normalizedCells = new Set(
      (matrix[i] ?? []).map((cell) => normalizeCellText(cell).toLowerCase()),
    );
    if (required.every((col) => normalizedCells.has(col))) {
      return i;
    }
  }
  return -1;
}

function findFirstNonEmptyRowIndex(matrix: unknown[][]): number {
  for (let i = 0; i < matrix.length; i++) {
    const row = matrix[i] ?? [];
    if (row.some((cell) => normalizeCellText(cell) !== '')) {
      return i;
    }
  }
  return -1;
}

function isUpstoxFooterRow(row: unknown[]): boolean {
  const nonEmpty = row
    .map((cell) => normalizeCellText(cell))
    .filter((text) => text !== '');
  if (nonEmpty.length !== 1) {
    return false;
  }
  return nonEmpty[0].toLowerCase().startsWith(UPSTOX_TRANSITION_PREFIX);
}

function parseMatrixForBroker(
  matrix: unknown[][],
  brokerName: BrokerName,
  sheetName: string | null,
): ParsedBrokerTradebookPreview {
  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      totalRows: 0,
      sheetName,
      detectedHeaderMatched: false,
      warning: 'The selected file appears to be empty.',
    };
  }

  const matchedHeaderIdx = findHeaderRowIndex(matrix, brokerName);
  const headerIdx =
    matchedHeaderIdx >= 0
      ? matchedHeaderIdx
      : findFirstNonEmptyRowIndex(matrix);

  if (headerIdx < 0) {
    return {
      headers: [],
      rows: [],
      totalRows: 0,
      sheetName,
      detectedHeaderMatched: false,
      warning: 'The selected file appears to be empty.',
    };
  }

  const rawHeaderRow = matrix[headerIdx] ?? [];
  const headerEntries: { label: string; index: number }[] = [];
  rawHeaderRow.forEach((cell, index) => {
    const label = normalizeCellText(cell);
    if (label) {
      headerEntries.push({ label, index });
    }
  });

  const rows: Record<string, string>[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r] ?? [];
    if (brokerName === 'UPSTOX' && isUpstoxFooterRow(rawRow)) {
      continue;
    }
    const hasAnyValue = headerEntries.some(
      ({ index }) => normalizeCellText(rawRow[index]) !== '',
    );
    if (!hasAnyValue) {
      continue;
    }
    const obj: Record<string, string> = {};
    for (const { label, index } of headerEntries) {
      obj[label] = formatPreviewCell(rawRow[index], label);
    }
    rows.push(obj);
  }

  const detectedHeaderMatched = matchedHeaderIdx >= 0;
  const warning = detectedHeaderMatched
    ? null
    : `Expected ${brokerName} tradebook headers were not detected. Double-check the selected broker before importing.`;

  return {
    headers: headerEntries.map((h) => h.label),
    rows,
    totalRows: rows.length,
    sheetName,
    detectedHeaderMatched,
    warning,
  };
}

/** Parses an already-loaded SheetJS workbook for Zerodha or Upstox tradebook preview. */
export function parseBrokerTradebookWorkbook(
  workbook: XLSX.WorkBook,
  brokerName: BrokerName,
): ParsedBrokerTradebookPreview {
  const sheetName = workbook.SheetNames?.[0] ?? null;
  if (!sheetName) {
    return {
      headers: [],
      rows: [],
      totalRows: 0,
      sheetName: null,
      detectedHeaderMatched: false,
      warning: 'No worksheet found in the selected workbook.',
    };
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: '',
  });
  return parseMatrixForBroker(matrix, brokerName, sheetName);
}

/** Parses UTF-8 CSV text for Fyers tradebook preview. */
export function parseBrokerTradebookCsv(
  csvText: string,
  brokerName: BrokerName = 'FYERS',
): ParsedBrokerTradebookPreview {
  const workbook = XLSX.read(csvText, { type: 'string', raw: true });
  return parseBrokerTradebookWorkbook(workbook, brokerName);
}

/** Reads a browser File (.xlsx for Zerodha/Upstox, .csv for Fyers) into a preview table model. */
export async function parseBrokerTradebookFile(
  file: File,
  brokerName: BrokerName,
): Promise<ParsedBrokerTradebookPreview> {
  if (brokerName === 'FYERS') {
    const text = await file.text();
    return parseBrokerTradebookCsv(text, brokerName);
  }
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  return parseBrokerTradebookWorkbook(workbook, brokerName);
}
