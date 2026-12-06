import { describe, expect, it } from 'vitest';
import {
  ChargeCatalogueEntry,
  ChargeLine,
  UserCharge,
} from '../models/broker-charges.model';
import {
  summarizeChargeBreakdown,
  summarizeLedgerByCategory,
} from './charge-deductibility.util';

describe('charge-deductibility.util (honest ChargeCategory breakdown)', () => {
  const catalogue: ChargeCatalogueEntry[] = [
    {
      code: 'STT',
      displayName: 'Securities Transaction Tax',
      category: 'STATUTORY',
      status: 'ACTIVE',
    },
    {
      code: 'STAMP_DUTY',
      displayName: 'Stamp Duty',
      category: 'STATUTORY',
      status: 'ACTIVE',
    },
    {
      code: 'BROKERAGE',
      displayName: 'Brokerage',
      category: 'BROKERAGE',
      status: 'ACTIVE',
    },
    {
      code: 'GST',
      displayName: 'Goods and Services Tax',
      category: 'TAX',
      status: 'ACTIVE',
    },
  ];

  it('splits STATUTORY vs other charges using verified line categories and computes turnover', () => {
    const lines: ChargeLine[] = [
      {
        code: 'STT',
        displayName: 'STT',
        category: 'STATUTORY',
        amount: 150,
        taxable: false,
      },
      {
        code: 'STAMP_DUTY',
        displayName: 'Stamp Duty',
        category: 'STATUTORY',
        amount: 22.5,
        taxable: false,
      },
      {
        code: 'BROKERAGE',
        displayName: 'Brokerage',
        category: 'BROKERAGE',
        amount: 20,
        taxable: true,
      },
      {
        code: 'GST',
        displayName: 'GST',
        category: 'TAX',
        amount: 3.6,
        taxable: false,
      },
    ];

    const result = summarizeChargeBreakdown(lines, catalogue, {
      quantity: 100,
      price: 1500,
    });

    expect(result).toEqual({
      turnover: 150000,
      statutoryCharges: 172.5,
      otherCharges: 23.6,
      classified: true,
    });
  });

  it('returns zero totals for empty lines', () => {
    expect(summarizeChargeBreakdown([], catalogue)).toEqual({
      turnover: null,
      statutoryCharges: 0,
      otherCharges: 0,
      classified: true,
    });
  });

  it('aggregates ledger charges from lines and falls back to catalogue for amountByCode', () => {
    const charges: UserCharge[] = [
      {
        email: 'u@test.com',
        brokerName: 'ZERODHA',
        assetType: 'EQUITY',
        transactionId: 't1',
        event: 'BUY',
        transactionDate: '2026-03-20',
        resolution: 'RESOLVED',
        scheduleCode: 'ZRD',
        totalCharges: 170,
        amountByCode: {},
        lines: [
          {
            code: 'STT',
            displayName: 'STT',
            category: 'STATUTORY',
            amount: 150,
            taxable: false,
          },
          {
            code: 'BROKERAGE',
            displayName: 'Brokerage',
            category: 'BROKERAGE',
            amount: 20,
            taxable: true,
          },
        ],
      },
      {
        email: 'u@test.com',
        brokerName: 'ZERODHA',
        assetType: 'EQUITY',
        transactionId: 't2',
        event: 'SELL',
        transactionDate: '2026-03-21',
        resolution: 'RESOLVED',
        scheduleCode: 'ZRD',
        totalCharges: 13.6,
        amountByCode: { STAMP_DUTY: 10, GST: 3.6 },
        lines: [],
      },
    ];

    expect(summarizeLedgerByCategory(charges, catalogue)).toEqual({
      statutory: 160,
      other: 23.6,
      classified: true,
    });
  });

  it('marks unclassified when amountByCode contains a code missing from catalogue', () => {
    const charges: UserCharge[] = [
      {
        email: 'u@test.com',
        brokerName: 'ZERODHA',
        assetType: 'EQUITY',
        transactionId: 't3',
        event: 'BUY',
        transactionDate: '2026-03-22',
        resolution: 'RESOLVED',
        scheduleCode: 'ZRD',
        totalCharges: 50,
        amountByCode: { UNKNOWN_FEE: 50 },
        lines: [],
      },
    ];

    expect(summarizeLedgerByCategory(charges, catalogue)).toEqual({
      statutory: null,
      other: null,
      classified: false,
    });
  });
});
