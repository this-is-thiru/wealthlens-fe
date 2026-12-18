import { CorporateActionType } from '@models/corporate-action.model';

export type StagedCorporateActionExchange = 'NSE' | 'BSE';

export type StagedCorporateActionStatus =
  | 'PENDING_REVIEW'
  | 'PROMOTED'
  | 'REJECTED';

export interface StagedCorporateActionImportResult {
  staged: number;
  skippedDuplicate: number;
  skippedNotHeld: number;
  skippedNonStructural: number;
}

export interface StagedCorporateActionResponse {
  id: string;
  sourceExchange: StagedCorporateActionExchange | string;
  stockCode: string;
  isin?: string | null;
  companyName?: string | null;
  rawPurpose?: string | null;
  /** `yyyy-MM-dd` */
  exDate?: string | null;
  /** `yyyy-MM-dd` */
  recordDate?: string | null;
  proposedType?: CorporateActionType | null;
  proposedPayloadJson?: string | null;
  status: StagedCorporateActionStatus;
  promotedActionId?: string | null;
  reviewNote?: string | null;
  createdAt?: string | null;
}

export interface StagedCorporateActionPage {
  content: StagedCorporateActionResponse[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface StagedCorporateActionRejectRequest {
  reviewNote: string;
}
