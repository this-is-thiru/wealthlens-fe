export type BrokerName = 'UPSTOX' | 'FYERS' | 'ZERODHA';

export type PropertyAcquisitionMode =
  | 'PURCHASE'
  | 'GIFT'
  | 'WILL'
  | 'INHERITANCE';

export type PropertyKind = 'RESIDENTIAL_HOUSE' | 'OTHER_LAND_OR_BUILDING';

export type PropertyExpense =
  | 'STAMP_DUTY'
  | 'REGISTRATION'
  | 'BROKERAGE'
  | 'LEGAL_FEE';

export interface BrokerImportStartRequest {
  brokerName: BrokerName;
  accountHolderId?: string | null;
  startsOn: string;
}

export interface PropertyImprovement {
  incurredOn: string;
  amountRupees: number;
  description?: string | null;
}

export interface PropertyPreviousOwner {
  acquiredOn: string;
  costRupees?: number | null;
  fairMarketValueRupees?: number | null;
  acquisitionExpenses: Record<string, number>;
  improvements: PropertyImprovement[];
}

export interface PropertySaleRequest {
  propertyName: string;
  acquiredOn: string;
  acquisitionMode?: PropertyAcquisitionMode | null;
  costRupees: number;
  acquisitionExpenses: Record<string, number>;
  transferredOn: string;
  considerationRupees: number;
  transferExpenses: Record<string, number>;
  stampDutyValueRupees: number;
  improvements: PropertyImprovement[];
  previousOwner?: PropertyPreviousOwner | null;
  taxedOnReceiptRupees?: number | null;
  propertyKind?: PropertyKind | null;
  accountHolderId?: string | null;
}

export interface PropertySaleResponse {
  id: string;
  propertyName: string;
  acquiredOn: string;
  acquisitionMode: PropertyAcquisitionMode | null;
  costRupees: number;
  acquisitionExpenses: Record<string, number>;
  transferredOn: string;
  considerationRupees: number;
  transferExpenses: Record<string, number>;
  stampDutyValueRupees: number | null;
  improvements: PropertyImprovement[];
  previousOwner: PropertyPreviousOwner | null;
  taxedOnReceiptRupees: number | null;
  propertyKind: PropertyKind | null;
}

export interface PagedPropertySales {
  content: PropertySaleResponse[];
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

export function requiresPreviousOwner(
  mode: PropertyAcquisitionMode | null | undefined,
): boolean {
  return mode === 'GIFT' || mode === 'WILL' || mode === 'INHERITANCE';
}
