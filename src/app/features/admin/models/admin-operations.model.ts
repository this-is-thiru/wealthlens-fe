export interface ProfitAndLossRebuildResponse {
  written: boolean;
  legacyRows: number;
  rebuiltRows: number;
  differences: string[];
}

export const KNOWN_TAX_JOBS = [
  'account-erasure',
  'auto-archive',
  'gazette-watch',
  'log-retention',
  'parse-documents',
  'retention-purge',
  'staleness-sweep',
] as const;

export type KnownTaxJobName = (typeof KNOWN_TAX_JOBS)[number];

export interface JobRunReceipt {
  job: string;
  ran: boolean;
}

export interface GazetteLeadResponse {
  id: string;
  url: string;
  year: number;
  number: number;
  page: number;
  matchedTerms: string[];
  possiblyAffected: string[];
  note: string | null;
  foundAt: string;
}

export interface GazetteCursorRequest {
  year: number;
  lastNumber: number;
}

export interface GazetteCursorResponse {
  id: string;
  year: number;
  lastNumber: number;
  updatedAt: string;
  updatedBy: string;
}

export interface PagedAdminResponse<T> {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
}
