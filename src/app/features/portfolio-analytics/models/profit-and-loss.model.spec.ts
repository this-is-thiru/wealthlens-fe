import { describe, expect, it } from 'vitest';
import {
  ProfitReportTotals,
  financialYearsSince,
  summariseProfit,
} from './profit-and-loss.model';

const totals = (profit: number): ProfitReportTotals => ({
  purchaseAmount: 100,
  sellAmount: 200,
  profit,
  brokerage: 1,
  miscCharges: 2,
});

describe('profit and loss model', () => {
  it('adds up segments and lists months from April to March', () => {
    const summary = summariseProfit({
      financialYear: '2025-2026',
      accountHolderId: null,
      accountHolder: null,
      realisedProfits: {
        gainsByAssetAndSegment: {
          EQUITY: {
            DELIVERY: {
              ...totals(50),
              monthlyReport: { JANUARY: totals(20), APRIL: totals(30) },
            },
            INTRADAY: {
              ...totals(-10),
              monthlyReport: { APRIL: totals(-10) },
            },
          },
        },
      },
      heldTrades: 0,
      unknownCostSales: [],
    });
    expect(summary.total.profit).toBe(40);
    expect(summary.byAsset.map((r) => r.label)).toEqual([
      'Equity · Delivery',
      'Equity · Intraday',
    ]);
    expect(summary.byMonth.map((r) => [r.label, r.profit])).toEqual([
      ['April', 20],
      ['January', 20],
    ]);
  });

  it('lists financial years newest first, back to the first trade', () => {
    const today = new Date(2026, 2, 15);
    expect(financialYearsSince('2023-05-01', today)).toEqual([
      '2025-2026',
      '2024-2025',
      '2023-2024',
    ]);
    expect(financialYearsSince(null, today)).toEqual(['2025-2026']);
  });
});
