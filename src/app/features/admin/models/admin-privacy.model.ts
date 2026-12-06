export type BreachScope = 'LISTED' | 'EVERY_REGISTERED_USER';

export interface AdminGrievanceAnswer {
  text: string;
  answeredAt: string;
  answeredBy?: string;
}

export interface AdminGrievanceReceipt {
  id: string;
  email: string;
  text: string;
  receivedAt: string;
  respondBy: string;
  answer: AdminGrievanceAnswer | null;
  contact: string;
}

export interface GrievanceStatement {
  text: string;
}

export interface AccountErasureReceipt {
  email: string;
  requestedAt: string;
  erasedFrom: string;
  erasedAt: string | null;
  contact: string;
}

export interface ErasureReapplication {
  /** UTC timestamp formatted as `yyyy-MM-dd'T'HH:mm:ss` (no trailing `Z`). */
  snapshotTakenAt: string;
}

export interface ReappliedErasures {
  snapshotTakenAt: string;
  accountsErased: string[];
  accountsHeld: string[];
  profiles: string[];
}

export interface BreachText {
  description: string;
  consequences: string;
  mitigation: string;
  safetyMeasures: string;
}

export interface BreachNoticeRequest {
  text: BreachText;
  /** UTC timestamp formatted as `yyyy-MM-dd'T'HH:mm:ss` (no trailing `Z`). */
  becameAwareAt: string;
  scope: BreachScope;
  emails: string[];
}

export interface BoardSteps {
  reportDueAt: string;
  extensionReference: string | null;
  firstIntimatedAt: string | null;
  reportSentAt: string | null;
}

export interface BreachCase {
  id: string;
  text: BreachText;
  becameAwareAt: string;
  scope: BreachScope;
  affected: string[];
  postedAt: string;
  board: BoardSteps;
}

export interface BoardExtension {
  /** UTC timestamp formatted as `yyyy-MM-dd'T'HH:mm:ss` (no trailing `Z`). */
  reportDueAt: string;
  reference: string;
}

export interface BreachEmails {
  emails: string[];
}

export interface BreachIntimationLine {
  email: string;
  postedAt: string;
  readAt: string | null;
  emailedAt: string | null;
}

export interface BreachReport {
  breach: BreachCase;
  intimations: BreachIntimationLine[];
}
