/** Totals of one group of sales. `profit` is after charges. */
export interface ProfitReportTotals {
  purchaseAmount: number;
  sellAmount: number;
  profit: number;
  brokerage: number;
  miscCharges: number;
}

export interface ProfitReport extends ProfitReportTotals {
  /** Keyed by month name in capitals, such as `APRIL`. */
  monthlyReport: Record<string, ProfitReportTotals>;
}

/** A sale left out of every profit figure because its cost is not known. */
export interface UnknownCostSale {
  id: string;
  stockCode: string;
  /** `yyyy-MM-dd` */
  sellDate: string;
  quantity: number;
  saleValue: number;
}

/** `GET /me/portfolio/profit-and-loss`: one account holder, one financial year. */
export interface ProfitAndLossResponse {
  financialYear: string;
  accountHolderId: string | null;
  accountHolder: string | null;
  realisedProfits: {
    gainsByAssetAndSegment: Record<string, Record<string, ProfitReport>>;
  } | null;
  /** Trades waiting for an answer; none of them is in these figures. */
  heldTrades: number;
  unknownCostSales: UnknownCostSale[];
}

export interface ProfitRow extends ProfitReportTotals {
  label: string;
}

const FINANCIAL_YEAR_MONTHS = [
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
  'JANUARY',
  'FEBRUARY',
  'MARCH',
];

function emptyRow(label: string): ProfitRow {
  return {
    label,
    purchaseAmount: 0,
    sellAmount: 0,
    profit: 0,
    brokerage: 0,
    miscCharges: 0,
  };
}

function addTo(row: ProfitRow, totals: ProfitReportTotals): void {
  row.purchaseAmount += totals.purchaseAmount;
  row.sellAmount += totals.sellAmount;
  row.profit += totals.profit;
  row.brokerage += totals.brokerage;
  row.miscCharges += totals.miscCharges;
}

function readable(code: string): string {
  const words = code.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The server's figures as a total, rows by asset and segment, and rows by month in year order. */
export function summariseProfit(answer: ProfitAndLossResponse): {
  total: ProfitRow;
  byAsset: ProfitRow[];
  byMonth: ProfitRow[];
} {
  const total = emptyRow('Total');
  const byAsset: ProfitRow[] = [];
  const months = new Map<string, ProfitRow>();
  const gains = answer.realisedProfits?.gainsByAssetAndSegment ?? {};
  for (const [asset, segments] of Object.entries(gains)) {
    for (const [segment, report] of Object.entries(segments)) {
      const label =
        segment === 'NA'
          ? readable(asset)
          : `${readable(asset)} · ${readable(segment)}`;
      const row = emptyRow(label);
      addTo(row, report);
      addTo(total, report);
      byAsset.push(row);
      for (const [month, totals] of Object.entries(
        report.monthlyReport ?? {},
      )) {
        const monthRow = months.get(month) ?? emptyRow(readable(month));
        addTo(monthRow, totals);
        months.set(month, monthRow);
      }
    }
  }
  return {
    total,
    byAsset,
    byMonth: FINANCIAL_YEAR_MONTHS.flatMap((m) => months.get(m) ?? []),
  };
}

/** Financial years as `YYYY-YYYY`, newest first, from the year of `earliest` to the year of `today`. */
export function financialYearsSince(
  earliest: string | null,
  today: Date = new Date(),
): string[] {
  const startYear = (year: number, month: number) =>
    month >= 4 ? year : year - 1;
  const last = startYear(today.getFullYear(), today.getMonth() + 1);
  const match = /^(\d{4})-(\d{2})/.exec(earliest ?? '');
  const first = match ? startYear(Number(match[1]), Number(match[2])) : last;
  const years: string[] = [];
  for (let y = last; y >= Math.min(first, last); y--) {
    years.push(`${y}-${y + 1}`);
  }
  return years;
}
