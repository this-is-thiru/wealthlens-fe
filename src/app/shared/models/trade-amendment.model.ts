export type AmendmentKind = 'VOID' | 'AMEND';

/** Request payload for `POST /api/v1/me/portfolio/transactions/{id}/amendments` and `@AdminApi` counterpart (`W-540k`). */
export interface TradeAmendmentRequest {
  kind: AmendmentKind;
  reason: string;
  quantity?: number;
  price?: number;
  /** `yyyy-MM-dd` */
  transactionDate?: string;
}

/** Response item returned by `GET /api/v1/me/portfolio/transactions/amendments` and `POST .../amendments`. */
export interface TradeAmendmentResponse {
  id: string;
  transactionId: string;
  kind: AmendmentKind;
  before: string;
  after: string;
  reason: string;
  at: string;
}
