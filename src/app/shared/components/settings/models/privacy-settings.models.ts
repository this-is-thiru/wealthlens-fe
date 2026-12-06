export interface TimeZoneResponse {
  zone: string;
}

export interface BreachText {
  description: string;
  consequences: string;
  mitigation: string;
  safetyMeasures: string;
}

export interface UserBreachNotice {
  id: string;
  text: BreachText;
  postedAt: string;
  contact: string;
}

export interface GrievanceStatement {
  text: string;
}

export interface GrievanceAnswer {
  text: string;
  answeredAt: string;
}

export interface GrievanceReceipt {
  id: string;
  email: string;
  text: string;
  receivedAt: string;
  respondBy: string;
  answer: GrievanceAnswer | null;
  contact: string;
}

export interface AccountErasureReceipt {
  email: string;
  requestedAt: string;
  erasedFrom: string;
  erasedAt: string | null;
  contact: string;
}
