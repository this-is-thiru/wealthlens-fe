import { DisabilitySeverity, TaxMoney } from './tax-filing.model';

export type FamilyRelationship =
  | 'SPOUSE'
  | 'CHILD'
  | 'PARENT'
  | 'SIBLING'
  | 'DEPENDANT_OTHER';

export type EmployerType = 'GOVT' | 'PSU' | 'PRIVATE';

export type LenderKind =
  | 'BANK'
  | 'HOUSING_FINANCE_COMPANY'
  | 'EMPLOYER'
  | 'OTHER';

export type AccountKind =
  | 'SAVINGS'
  | 'TIME_DEPOSIT'
  | 'CURRENT'
  | 'POST_OFFICE';

export type DocumentType =
  | 'FORM_16'
  | 'FORM_130'
  | 'FORM_122'
  | 'FORM_123'
  | 'FORM_168'
  | 'TRACES_STATEMENT';

export type ParseState = 'WAITING' | 'READ';
export type PanCheck = 'MATCHES' | 'DIFFERS' | 'NOT_READ';

/** Exact backend pattern in `BankAccountRequest.java` (W-482, D-1270). */
export const BANK_MASKED_NUMBER_PATTERN = /^[Xx*]{4,}\d{0,4}$/;

export function isPlainTextDocumentType(type: DocumentType): boolean {
  return type === 'TRACES_STATEMENT';
}

// ---------------------------------------------------------------------------
// 1. TaxProfileReferenceController DTOs (5 entities)
// ---------------------------------------------------------------------------

export interface FamilyMemberRequest {
  name: string;
  relationship: FamilyRelationship;
  dateOfBirth: string;
  dependant?: boolean;
  disability?: DisabilitySeverity | null;
  dateOfDeath?: string | null;
  multipleBirthAfterFirstChild?: boolean;
  residentInIndia?: boolean;
  pan?: string | null;
}

export interface FamilyMemberResponse {
  id: string;
  name: string;
  relationship: FamilyRelationship;
  dateOfBirth: string;
  dependant: boolean;
  disability: DisabilitySeverity | null;
  dateOfDeath: string | null;
  multipleBirthAfterFirstChild: boolean;
  residentInIndia: boolean;
  maskedPan: string | null;
}

export interface EmployerRequest {
  name: string;
  tan: string;
  pan?: string | null;
  type: EmployerType;
  address?: string | null;
}

export interface EmployerResponse {
  id: string;
  name: string;
  maskedTan: string;
  maskedPan: string | null;
  type: EmployerType;
  address: string | null;
}

export interface LandlordRequest {
  name: string;
  address?: string | null;
  pan?: string | null;
  relationshipToTaxpayer?: FamilyRelationship | null;
}

export interface LandlordResponse {
  id: string;
  name: string;
  address: string | null;
  maskedPan: string | null;
  relationshipToTaxpayer: FamilyRelationship | null;
}

export interface LenderRequest {
  name: string;
  address?: string | null;
  pan?: string | null;
  kind: LenderKind;
}

export interface LenderResponse {
  id: string;
  name: string;
  address: string | null;
  maskedPan: string | null;
  kind: LenderKind;
}

export interface BankAccountRequest {
  bankName: string;
  ifsc?: string | null;
  maskedNumber?: string | null;
  kind: AccountKind;
  nominatedForRefund?: boolean;
}

export interface BankAccountResponse {
  id: string;
  bankName: string;
  ifsc: string | null;
  maskedNumber: string | null;
  kind: AccountKind;
  nominatedForRefund: boolean;
}

// ---------------------------------------------------------------------------
// 2. SalaryImportController DTOs
// ---------------------------------------------------------------------------

export interface PayLineComponent {
  code: string;
  displayName?: string;
  name?: string;
  [key: string]: unknown;
}

export interface ImportedSalaryLine {
  row: number;
  label: string;
  code: string;
  displayName: string;
  annualAmount: TaxMoney | number;
  fromMonthly: boolean;
}

export interface ReturnedSalaryRow {
  row: number;
  label: string;
  annualAmount?: TaxMoney | number | null;
  fromMonthly: boolean;
  why: string;
}

export interface SalaryImportPreview {
  draftId: string;
  taxYear: string;
  matched: ImportedSalaryLine[];
  returned: ReturnedSalaryRow[];
  matchedTotal: TaxMoney | number;
  components: PayLineComponent[];
}

export interface SalaryImportMapping {
  row: number;
  code: string;
}

export interface SalaryImportDecisions {
  mappings: SalaryImportMapping[];
  leftOut: number[];
  employment: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// 3. DocumentController DTOs
// ---------------------------------------------------------------------------

export interface DocumentView {
  documentId: string;
  profileId: string;
  taxYear: string;
  documentType: DocumentType;
  pages: number;
  uploadedAt: string;
  newlyStored: boolean;
}

export interface ParseField {
  path: string;
  rawText?: string | null;
  value?: string | null;
  confidence: number;
  page?: number | null;
}

export interface ParseReading {
  attemptId: string;
  outcome: string;
  fields: ParseField[];
  unmappedText: string[];
  notes: string[];
}

export interface ParseView {
  documentId: string;
  state: ParseState;
  reading?: ParseReading | null;
  employeePan: PanCheck;
  confirmed: boolean;
}

export interface ConfirmationRequest {
  attemptId: string;
  accepted: string[];
  corrected: Record<string, string>;
  rejected: string[];
}
