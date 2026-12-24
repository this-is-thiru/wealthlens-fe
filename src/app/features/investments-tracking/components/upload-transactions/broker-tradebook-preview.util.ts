import * as XLSX from 'xlsx';
import { ALLOWED_BROKERS, BrokerName } from '@models/asset-request.model';
import { isDateColumn, parseDateCell } from './upload-validation.util';

export interface ParsedBrokerTradebookPreview {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
  buyCount: number;
  sellCount: number;
  sheetName: string | null;
  detectedHeaderMatched: boolean;
  suggestedBroker: BrokerName | null;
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

function detectOtherMatchingBroker(
  matrix: unknown[][],
  selectedBroker: BrokerName,
): BrokerName | null {
  for (const candidate of ALLOWED_BROKERS) {
    if (candidate === selectedBroker) continue;
    if (findHeaderRowIndex(matrix, candidate) >= 0) {
      return candidate;
    }
  }
  return null;
}

function isSideHeader(header: string): boolean {
  const normalized = header.trim().toLowerCase();
  return normalized === 'side' || normalized === 'trade type';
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
      buyCount: 0,
      sellCount: 0,
      sheetName,
      detectedHeaderMatched: false,
      suggestedBroker: null,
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
      buyCount: 0,
      sellCount: 0,
      sheetName,
      detectedHeaderMatched: false,
      suggestedBroker: null,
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

  const sideHeader = headerEntries.find((h) => isSideHeader(h.label))?.label;
  const rows: Record<string, string>[] = [];
  let buyCount = 0;
  let sellCount = 0;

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
    if (sideHeader) {
      const sideVal = (obj[sideHeader] ?? '').trim().toLowerCase();
      if (sideVal === 'buy') buyCount++;
      else if (sideVal === 'sell') sellCount++;
    }
    rows.push(obj);
  }

  const detectedHeaderMatched = matchedHeaderIdx >= 0;
  const suggestedBroker = detectedHeaderMatched
    ? null
    : detectOtherMatchingBroker(matrix, brokerName);

  let warning: string | null = null;
  if (!detectedHeaderMatched) {
    warning = suggestedBroker
      ? `Expected ${brokerName} tradebook headers were not detected — this file looks like a ${suggestedBroker} tradebook.`
      : `Expected ${brokerName} tradebook headers were not detected. Double-check the selected broker before importing.`;
  }

  return {
    headers: headerEntries.map((h) => h.label),
    rows,
    totalRows: rows.length,
    buyCount,
    sellCount,
    sheetName,
    detectedHeaderMatched,
    suggestedBroker,
    warning,
  };
}

/**
 * Scrip codes of the IPO allotments in an Upstox tradebook. The backend reads an equity Buy with
 * no trade number and no trade time as an allotment; fund rows never carry either, so they are not.
 */
export function findUpstoxIpoScripCodes(
  preview: ParsedBrokerTradebookPreview,
): string[] {
  const codes = preview.rows
    .filter((row) => {
      const cell = cellReader(row);
      return (
        cell('segment') === 'EQ' &&
        cell('side') === 'Buy' &&
        !cell('trade num') &&
        !cell('trade time')
      );
    })
    .map((row) => cellReader(row)('scrip code'))
    .filter(Boolean);
  return [...new Set(codes)];
}

function cellReader(row: Record<string, string>): (header: string) => string {
  const byHeader = new Map(
    Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]),
  );
  return (header) => (byHeader.get(header) ?? '').trim();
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
      buyCount: 0,
      sellCount: 0,
      sheetName: null,
      detectedHeaderMatched: false,
      suggestedBroker: null,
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
