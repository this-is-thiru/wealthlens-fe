import * as XLSX from 'xlsx';
import {
  parseDateCell,
  parseNumberCell,
  parseTemplateSheet,
  validateBrokerFile,
  validateTemplateFile,
} from './upload-validation.util';

function makeFile(name: string, sizeBytes: number): File {
  const blob = new Blob([new ArrayBuffer(sizeBytes)]);
  return new File([blob], name);
}

describe('upload-validation.util', () => {
  it('validates template files (.xlsx only, max 20 MB)', () => {
    expect(validateTemplateFile(makeFile('trades.xlsx', 1024))).toBeNull();
    expect(
      validateTemplateFile(makeFile('trades.xlsx', 15 * 1024 * 1024)),
    ).toBeNull();
    expect(
      validateTemplateFile(makeFile('huge.xlsx', 21 * 1024 * 1024)),
    ).toContain('20 MB');
    expect(validateTemplateFile(makeFile('old.xls', 1024))).toContain('.xlsx');
    expect(validateTemplateFile(makeFile('raw.csv', 1024))).toContain('.xlsx');
  });

  it('validates broker files per broker format and 20 MB cap', () => {
    expect(validateBrokerFile(makeFile('z.xlsx', 1024), 'ZERODHA')).toBeNull();
    expect(validateBrokerFile(makeFile('z.csv', 1024), 'ZERODHA')).toContain(
      '.xlsx',
    );
    expect(validateBrokerFile(makeFile('u.xlsx', 1024), 'UPSTOX')).toBeNull();
    expect(validateBrokerFile(makeFile('f.csv', 1024), 'FYERS')).toBeNull();
    expect(validateBrokerFile(makeFile('f.xlsx', 1024), 'FYERS')).toContain(
      '.csv',
    );
    expect(
      validateBrokerFile(makeFile('f.csv', 21 * 1024 * 1024), 'FYERS'),
    ).toContain('20 MB');
  });

  it('normalises Excel serial dates and numeric formats without timezone drift', () => {
    expect(parseDateCell(46037)).toBe('2026-01-15');
    expect(parseDateCell('15-01-2026')).toBe('2026-01-15');
    expect(parseDateCell('2026-01-15')).toBe('2026-01-15');
    expect(parseNumberCell('1,234.50')).toBe(1234.5);
    expect(parseNumberCell('(250)')).toBe(-250);
  });

  it('includes STOCK CODE in preview headers (D4) and silently skips blank rows (B3)', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        'EMAIL',
        'STOCK CODE',
        'STOCK NAME',
        'BROKER NAME',
        'ASSET TYPE',
        'TRANSACTION TYPE',
        'QUANTITY',
        'PRICE',
      ],
      ['a@b.com', 'INFY', 'Infosys', 'ZERODHA', 'EQUITY', 'BUY', 10, 1500],
      [],
      ['a@b.com', 'TCS', 'TCS', 'ZERODHA', 'EQUITY', 'SELL', 5, 3800],
    ]);
    sheet['!ref'] = 'A1:H7';
    const parsed = parseTemplateSheet(sheet, '2026-05-01');

    expect(parsed.headers).toContain('STOCK CODE');
    expect(parsed.headers).not.toContain('EMAIL');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rowIssues).toEqual([]);
  });

  it('flags B4 backend validation violations (enums, LAND_OR_BUILDING, qty, price, future date, whitespace, headerless col)', () => {
    // Excel serial 46143 = 2026-05-01; 46144 = 2026-05-02 (future relative to 2026-05-01)
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        'STOCK CODE',
        'BROKER NAME',
        'ASSET TYPE',
        'TRANSACTION TYPE',
        'SEGMENT',
        'QUANTITY',
        'PRICE',
        'TRANSACTION DATE',
        '',
      ],
      [
        ' INFY ',
        'Zerodha',
        'LAND_OR_BUILDING',
        'BUY',
        'F_AND_O',
        0,
        -10,
        46144,
        'stray',
      ],
    ]);
    const parsed = parseTemplateSheet(sheet, '2026-05-01');

    expect(parsed.rowIssues).toEqual(
      expect.arrayContaining([
        expect.stringContaining('column 9, which has no header'),
        expect.stringContaining('BROKER NAME "Zerodha"'),
        expect.stringContaining('LAND_OR_BUILDING'),
        expect.stringContaining('SEGMENT "F_AND_O"'),
        expect.stringContaining('leading or trailing spaces'),
        expect.stringContaining('QUANTITY must be greater than 0'),
        expect.stringContaining('PRICE must be 0 or greater'),
        expect.stringContaining('cannot be in the future'),
      ]),
    );
  });

  it('rejects a legacy template carrying the retired ACCOUNT TYPE column matching backend AssetRequestParser', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        'STOCK CODE',
        'BROKER NAME',
        'ACCOUNT TYPE',
        'ASSET TYPE',
        'TRANSACTION TYPE',
        'QUANTITY',
        'PRICE',
        'TRANSACTION DATE',
      ],
      ['INFY', 'ZERODHA', 'OUTSOURCED', 'EQUITY', 'BUY', 2, 1500, 46140],
    ]);

    const parsed = parseTemplateSheet(sheet, '2026-05-01');

    expect(parsed.rowIssues).toEqual(
      expect.arrayContaining([
        expect.stringContaining('ACCOUNT TYPE column is no longer read'),
      ]),
    );
  });
});
