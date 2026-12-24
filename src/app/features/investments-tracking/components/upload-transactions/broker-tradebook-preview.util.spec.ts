import * as XLSX from 'xlsx';
import {
  parseBrokerTradebookCsv,
  parseBrokerTradebookWorkbook,
  findUpstoxIpoScripCodes,
} from './broker-tradebook-preview.util';

describe('broker-tradebook-preview.util', () => {
  it('skips Zerodha metadata banner rows and locates the 13-column trade header', () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Zerodha Broking Ltd.'],
      ['Client ID: AB1234'],
      [],
      [
        'Symbol',
        'ISIN',
        'Trade Date',
        'Exchange',
        'Segment',
        'Series',
        'Trade Type',
        'Auction',
        'Quantity',
        'Price',
        'Trade ID',
        'Order ID',
        'Order Execution Time',
      ],
      [
        'INFY',
        'INE009A01021',
        45759,
        'NSE',
        'EQ',
        'EQ',
        'buy',
        false,
        10,
        1485.5,
        'T1',
        'O1',
        '2025-04-12T10:15:00',
      ],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, 'Tradebook');

    const result = parseBrokerTradebookWorkbook(wb, 'ZERODHA');
    expect(result.detectedHeaderMatched).toBe(true);
    expect(result.warning).toBeNull();
    expect(result.totalRows).toBe(1);
    expect(result.rows[0]['Symbol']).toBe('INFY');
    expect(result.rows[0]['Trade Date']).toBe('2025-04-12');
  });

  it('parses Upstox layout and skips trailing RKSV transition notice footer row', () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Upstox Trade Statement'],
      [
        'Date',
        'Company',
        'Amount',
        'Exchange',
        'Segment',
        'Scrip Code',
        'Instrument Type',
        'Trade Num',
        'Trade Time',
        'Side',
        'Quantity',
        'Price',
      ],
      [
        '2025-04-10',
        'TCS',
        '38000',
        'NSE',
        'EQ',
        'TCS',
        'EQ',
        '101',
        '10:00:00',
        'Buy',
        '10',
        '3800',
      ],
      [
        'From 19-Jul-2025, our Broking operations were transitioned from RKSV Commodities India Pvt. Ltd. to Upstox Securities Pvt. Ltd.',
      ],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, 'Trades');

    const result = parseBrokerTradebookWorkbook(wb, 'UPSTOX');
    expect(result.detectedHeaderMatched).toBe(true);
    expect(result.totalRows).toBe(1);
    expect(result.rows[0]['Company']).toBe('TCS');
  });

  it('skips Fyers PII label lines above the 11-column header and strips Excel formula wrappers on order IDs', () => {
    const csv = [
      'Client Name,Test User',
      'PAN,ABCDE1234F',
      '',
      'Symbol name,Symbol code,Date & time,Side,Product type,Qty,Traded price,Total value,Segment,Exchange order ID,OMS order ID',
      'Infosys,INFY,"02 Apr 2025, 12:38:01 PM",SELL,CNC,5,"1,500.00","7,500.00",EQ,"=""11000012345""","=""22000067890"""',
    ].join('\n');

    const result = parseBrokerTradebookCsv(csv, 'FYERS');
    expect(result.detectedHeaderMatched).toBe(true);
    expect(result.warning).toBeNull();
    expect(result.totalRows).toBe(1);
    expect(result.rows[0]['Symbol code']).toBe('INFY');
    expect(result.rows[0]['Exchange order ID']).toBe('11000012345');
    expect(result.rows[0]['OMS order ID']).toBe('22000067890');
  });

  it('emits a non-blocking mismatch warning when expected broker headers are absent', () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['ColA', 'ColB'],
      ['val1', 'val2'],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, 'Sheet1');

    const result = parseBrokerTradebookWorkbook(wb, 'ZERODHA');
    expect(result.detectedHeaderMatched).toBe(false);
    expect(result.suggestedBroker).toBeNull();
    expect(result.warning).toContain('ZERODHA');
    expect(result.totalRows).toBe(1);
    expect(result.buyCount).toBe(0);
    expect(result.sellCount).toBe(0);
    expect(result.rows[0]['ColA']).toBe('val1');
  });

  it('suggests the matching broker on header mismatch and computes BUY/SELL counts', () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Symbol', 'ISIN', 'Trade Date', 'Trade Type', 'Quantity', 'Price'],
      ['INFY', 'INE009A01021', '2025-04-12', 'buy', 10, 1500],
      ['TCS', 'INE467B01029', '2025-04-13', 'SELL', 5, 3800],
      ['HDFCBANK', 'INE040A01034', '2025-04-14', 'BUY', 2, 1600],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, 'Tradebook');

    // Wrong broker selected (UPSTOX) -> detects ZERODHA headers
    const mismatched = parseBrokerTradebookWorkbook(wb, 'UPSTOX');
    expect(mismatched.detectedHeaderMatched).toBe(false);
    expect(mismatched.suggestedBroker).toBe('ZERODHA');
    expect(mismatched.warning).toContain('ZERODHA');

    // Correct broker -> counts 2 BUY and 1 SELL
    const matched = parseBrokerTradebookWorkbook(wb, 'ZERODHA');
    expect(matched.detectedHeaderMatched).toBe(true);
    expect(matched.suggestedBroker).toBeNull();
    expect(matched.buyCount).toBe(2);
    expect(matched.sellCount).toBe(1);
  });

  it('finds Upstox IPO rows by a blank trade number and time, and ignores fund rows', () => {
    const row = (over: Record<string, string>) => ({
      Segment: 'EQ',
      Side: 'Buy',
      'Trade Num': '',
      'Trade Time': '',
      'Scrip Code': '543210',
      ...over,
    });
    const preview = {
      rows: [
        row({}),
        row({}),
        row({ Segment: 'MF', 'Scrip Code': 'INF1' }),
        row({ Side: 'Sell', 'Scrip Code': '1' }),
        row({ 'Trade Num': '77', 'Scrip Code': '2' }),
      ],
    } as unknown as Parameters<typeof findUpstoxIpoScripCodes>[0];
    expect(findUpstoxIpoScripCodes(preview)).toEqual(['543210']);
  });
});
