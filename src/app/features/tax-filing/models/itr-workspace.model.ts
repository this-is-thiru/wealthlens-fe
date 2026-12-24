import { HttpErrorResponse } from '@angular/common/http';
import { TaxMoney } from './tax-filing.model';

export type DraftStatus = 'DRAFT' | 'READY' | 'ACTED_ON' | 'ARCHIVED';
export type CompletenessDirection = 'REDUCES' | 'RAISES';
export type ChecklistDocumentState =
  | 'HELD'
  | 'NOT_HELD'
  | 'NOT_ASKED'
  | 'NOT_RECORDED';
export type ItrFormStanding =
  | 'ELIGIBLE'
  | 'INELIGIBLE'
  | 'EXCLUDED'
  | 'UNDETERMINED';

export const REVISION_ETAG_PATTERN = /^"rev-(\d{1,9})"$/;

export interface WorkspaceResponse {
  id: string;
  profileId: string;
  taxYearStart: number;
  primaryDraftId: string | null;
}

/** Mirrors backend `DraftStaleness`: set when the rules the draft's last computation
 * ran under have since changed; cleared only by recomputing. */
export interface DraftStaleness {
  /** ISO datetime, UTC, when the rule change was first seen. */
  since: string;
  /** Receipt of the computation that went stale. */
  receipt: string;
  /** Rule versions the stale computation ran under. */
  computedUnder: string[];
  /** Rule versions in force now. */
  current: string[];
  /** Rules that differ between the two. */
  changedRules: string[];
  ruleDiffAvailable: boolean;
}

/** One broker-and-holder reset recorded on the draft (backend `DraftHoldingsChanged.Reset`). */
export interface DraftHoldingsReset {
  brokerName: string;
  /** ISO datetime, UTC. */
  at: string;
}

/** `W-540d4` / `W-586g` — set when a holding this draft is taxed on was corrected (via
 * Holding Rebuild) or reset (broker-and-holder reset) since the draft was last computed;
 * cleared only by recomputing. Separate from the rule-change `DraftStaleness`. */
export interface DraftHoldingsChanged {
  /** ISO datetime, UTC, when the first change was seen. */
  since: string;
  accountHolderId: string;
  /** Every holding-correction id seen since, oldest first. */
  correctionIds: string[];
  /** Every broker-and-holder reset seen since, oldest first (empty for rows stored before g3). */
  resets?: DraftHoldingsReset[];
}

export interface DraftView {
  id: string;
  workspaceId: string;
  label: string;
  status: DraftStatus;
  revision: number;
  regimeElection: string | null;
  inputs: Record<string, unknown>;
  staleness?: DraftStaleness | null;
  holdingsChanged?: DraftHoldingsChanged | null;
}

export interface DraftWithEtag {
  draft: DraftView;
  etag: string;
}

export interface NewDraftRequest {
  label: string;
}

export interface DraftStatusRequest {
  status: DraftStatus;
  regimeCode?: string | null;
}

export interface DraftConflict {
  message: string;
  current: DraftView;
  conflictingPaths: string[];
  etag?: string;
}

export interface WorkbookImport {
  fileName?: string | null;
  importedAt?: string | null;
  [key: string]: unknown;
}

export interface RevisionResponse {
  revisionNumber: number;
  changedBy: string;
  reopened: boolean;
  importedFrom?: WorkbookImport | null;
}

export interface PagedModel<T> {
  content: T[];
  page?: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
  totalElements?: number;
  totalPages?: number;
  number?: number;
  size?: number;
}

export interface DraftComputeRequest {
  regime?: string | null;
}

export interface ComputationBand {
  upper: TaxMoney;
  lower: TaxMoney;
  says: string;
}

export interface AdvanceTaxInstalment {
  /** `yyyy-MM-dd` */
  dueOn: string;
  dueByThen: TaxMoney;
  paidByThen: TaxMoney;
  stillOwed: TaxMoney;
}

export interface AdvanceTax {
  liable: boolean;
  amount: TaxMoney;
  instalments: AdvanceTaxInstalment[];
  reliefPaidBy?: string | null;
}

export interface OwedAmount {
  rule: string;
  kind: string;
  amount: TaxMoney;
}

export interface TaxNotice {
  sequence: number;
  severity: string;
  message: string;
  relatedRules: string[];
}

/** One computation's figures, as the backend's `ComputedTax` sends them. */
export interface ComputedTaxSummary {
  computationId: string;
  receipt: string;
  taxYear: string;
  regime: string;
  totalIncome: TaxMoney;
  /** Tax, surcharge and cess, before anything already paid. */
  bill: TaxMoney;
  /** Tax already paid for the year. */
  credits: TaxMoney;
  /** Bill less credits, with interest and fees: above zero payable, below zero refundable. */
  finalAmount: TaxMoney;
  /** Chapter VIII deductions allowed in all. */
  chapterEight: TaxMoney;
  /** House-property and other-sources heads, before set-off. */
  otherHeads: TaxMoney;
  advanceTax?: AdvanceTax | null;
  interestAndFees: OwedAmount[];
  interestOnRefund: OwedAmount[];
  notices: TaxNotice[];
}

export interface DraftComputationView {
  tax: ComputedTaxSummary;
  draftId: string;
  revision: number;
  capitalGainsIncluded: boolean;
  coarse?: boolean | null;
  band?: ComputationBand | null;
  notIncluded: string[];
}

export interface RegimePriced {
  regime: string;
  bill: TaxMoney;
}

export type RegimeStandingKind =
  | 'OPEN'
  | 'CONTINUING'
  | 'BY_WITHDRAWAL'
  | 'BARRED';

/** Whether a regime can be chosen for the year, and why not where it cannot. */
export interface RegimeStanding {
  regime: string;
  standing: RegimeStandingKind;
  says?: string | null;
}

export interface DraftRegimeComparison {
  chosen: string;
  mode: string;
  priced: RegimePriced[];
  standings: RegimeStanding[];
  coarse: boolean;
  says?: string | null;
}

export interface ItrFormRequest {
  regime: string;
  returnKind: string;
}

export interface ItrFormVerdict {
  form: string;
  displayName: string;
  standing: ItrFormStanding;
  reasons: string[];
  excludedBy?: string | null;
  unanswered: string[];
}

export interface ItrFormCell {
  schedule: string;
  path: string;
  cell: string;
  label: string;
  amount?: TaxMoney | number | null;
  unavailableBecause?: string | null;
}

export interface ItrFormChoice {
  taxYear: string;
  regime: string;
  returnKind: string;
  form?: string | null;
  furnishing: string[];
  verdicts: ItrFormVerdict[];
  message?: string | null;
  cells: ItrFormCell[];
}

export interface DraftCompletenessItem {
  rule: string;
  direction: CompletenessDirection;
  counted: TaxMoney | number;
  room: TaxMoney | number;
  rentNeeded?: TaxMoney | number | null;
  location?: string | null;
  worth: TaxMoney | number;
}

export interface DraftCompleteness {
  asOf: string;
  regime: string;
  revision: number;
  top: DraftCompletenessItem[];
  others: DraftCompletenessItem[];
  topWorth: TaxMoney | number;
  notIncluded: string[];
}

export interface ChecklistOutstanding {
  amount?: TaxMoney | number | null;
  months?: number | null;
}

export interface DraftDocumentChecklistItem {
  name: string;
  closedBy: string;
  from: string;
  askFor?: string | null;
  state: ChecklistDocumentState;
  outstanding?: ChecklistOutstanding | null;
  says: string;
}

export interface DraftDocumentChecklistClaim {
  rule: string;
  plainName: string;
  documents: DraftDocumentChecklistItem[];
}

export interface DraftDocumentChecklist {
  asOf: string;
  regime: string;
  revision: number;
  claims: DraftDocumentChecklistClaim[];
  notIncluded: string[];
}

export interface ComputationListing {
  receipt: string;
  taxYear: string;
  draftLabel: string;
  revision: number;
  regime: string;
  computedAt?: string | null;
}

export interface ErasureReceipt {
  profileId: string;
  requestedAt: string;
  eraseOn: string;
  erased: string[];
  heldUntilThen: string;
  contact: string;
}

/**
 * Formats a strict quoted `If-Match` revision ETag (`"rev-N"`) matching backend `^"rev-(\d{1,9})"$`.
 * Returns `null` if the revision is not a positive integer within 9 digits.
 */
export function formatRevisionEtag(revision: number): string | null {
  if (!Number.isInteger(revision) || revision < 0 || revision > 999_999_999) {
    return null;
  }
  return `"rev-${revision}"`;
}

/**
 * Validates whether a raw header string matches the strict quoted `"rev-N"` ETag contract.
 */
export function isValidRevisionEtag(etag: string | null | undefined): boolean {
  if (!etag) {
    return false;
  }
  return REVISION_ETAG_PATTERN.test(etag.trim());
}

/**
 * Resolves the authoritative ETag from an HTTP `ETag` response header, falling back
 * deterministically to `DraftView.revision` when CORS/proxies do not expose `ETag`.
 */
export function resolveDraftEtag(
  headerEtag: string | null | undefined,
  revision: number,
): string {
  const trimmed = headerEtag?.trim();
  if (trimmed && REVISION_ETAG_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return (
    formatRevisionEtag(revision) ?? `"rev-${Math.max(0, Math.trunc(revision))}"`
  );
}

/**
 * Draft inputs are editable only when status is `DRAFT` or `READY`.
 */
export function isDraftEditable(
  status: DraftStatus | null | undefined,
): boolean {
  return status === 'DRAFT' || status === 'READY';
}

/**
 * Returns the allowed next `DraftStatus` values per the backend state machine.
 */
export function getAllowedStatusTransitions(
  status: DraftStatus,
): DraftStatus[] {
  switch (status) {
    case 'DRAFT':
      return ['READY', 'ARCHIVED'];
    case 'READY':
      return ['DRAFT', 'ACTED_ON', 'ARCHIVED'];
    case 'ACTED_ON':
      return ['ARCHIVED'];
    case 'ARCHIVED':
      return ['DRAFT'];
  }
}

/**
 * Extracts a typed `DraftConflict` payload from an HTTP `409 Conflict` error, or returns `null`.
 */
export function parseDraftConflict(err: unknown): DraftConflict | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 409) {
    return null;
  }
  const raw = err.error;
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const current = record['current'];
  if (!current || typeof current !== 'object') {
    return null;
  }
  const currentDraft = current as DraftView;
  if (
    typeof currentDraft.id !== 'string' ||
    typeof currentDraft.revision !== 'number'
  ) {
    return null;
  }
  const paths = Array.isArray(record['conflictingPaths'])
    ? record['conflictingPaths'].filter(
        (p): p is string => typeof p === 'string',
      )
    : [];
  const message =
    typeof record['message'] === 'string' && record['message'].trim()
      ? record['message'].trim()
      : `Draft was modified at revision ${currentDraft.revision}.`;
  const etag = resolveDraftEtag(
    err.headers?.get('ETag'),
    currentDraft.revision,
  );

  return {
    message,
    current: currentDraft,
    conflictingPaths: paths,
    etag,
  };
}
