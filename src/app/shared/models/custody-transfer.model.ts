import { AssetType, BrokerName } from './asset-request.model';
import { AcquisitionMode } from './security-movement.model';

export interface CustodyTransferRequest {
  accountHolderId?: string | null;
  fromBroker: BrokerName;
  toBroker: BrokerName;
  assetType: AssetType;
  stockCode: string;
  stockName?: string | null;
  isin?: string | null;
  quantity: number;
  /** `yyyy-MM-dd` */
  transferDate: string;
  dpCharge?: number | null;
  notes?: string | null;
  sourceLotIds?: string[] | null;
}

export interface CustodyTransferLotResponse {
  id: string;
  sourceLotId: string;
  destinationLotId: string;
  movedQuantity: number;
  originalAcquisitionDate: string;
  unitCost: number;
  allocatedBrokerCharges: number;
  allocatedMiscCharges: number;
  buyChargeBreakup: Record<string, number> | null;
  acquisitionMode: AcquisitionMode;
}

export interface CustodyTransferResponse {
  id: string;
  accountHolderId: string | null;
  fromBroker: BrokerName;
  toBroker: BrokerName;
  assetType: AssetType;
  stockCode: string;
  stockName: string | null;
  isin: string | null;
  quantity: number;
  transferDate: string;
  dpCharge: number;
  notes: string | null;
  voided: boolean;
  createdAt: string | null;
  lots: CustodyTransferLotResponse[];
}
