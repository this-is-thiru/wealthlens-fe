import { describe, it, expect } from 'vitest';
import { detectFyersResaveSignatures } from './fyers-resave-guard.util';

const HEADER =
  'Symbol name,Symbol code,Date & time,Side,Product type,Qty,Traded price,Total value,Segment,Exchange order ID,OMS order ID';

// The "Date & time" field contains a literal comma, so a real Fyers export quotes it.
function row(opts: {
  dateTime?: string;
  qty?: string;
  exchangeOrderId?: string;
  omsOrderId?: string;
}): string {
  const dateTime = opts.dateTime ?? '02 Apr 2025, 12:38:01 PM';
  const qty = opts.qty ?? '10.00';
  const exchangeOrderId = opts.exchangeOrderId ?? '="1234567890"';
  const omsOrderId = opts.omsOrderId ?? '="9876543210"';
  return [
    'RELIANCE',
    'RELIANCE-EQ',
    `"${dateTime}"`,
    'SELL',
    'Delivery',
    qty,
    '2450.50',
    '24505.00',
    'Equity',
    exchangeOrderId,
    omsOrderId,
  ].join(',');
}

describe('detectFyersResaveSignatures', () => {
  it('returns no warnings for a well-formed Fyers file', () => {
    const text = `${HEADER}\n${row({})}\n`;
    expect(detectFyersResaveSignatures(text)).toEqual([]);
  });

  it('returns no warnings when the header is not recognized at all', () => {
    const text = 'not,a,fyers,file\nsome,data,here,too\n';
    expect(detectFyersResaveSignatures(text)).toEqual([]);
  });

  it('flags CRLF line endings', () => {
    const text = `${HEADER}\r\n${row({})}\r\n`;
    const warnings = detectFyersResaveSignatures(text);
    expect(warnings.map((w) => w.code)).toContain('CRLF_LINE_ENDINGS');
  });

  it('flags a missing AM/PM suffix on the date/time column', () => {
    const text = `${HEADER}\n${row({ dateTime: '02 Apr 2025, 12:38:01' })}\n`;
    const warnings = detectFyersResaveSignatures(text);
    expect(warnings.map((w) => w.code)).toContain('MISSING_AMPM');
  });

  it('flags missing decimals on numeric columns', () => {
    const text = `${HEADER}\n${row({ qty: '10' })}\n`;
    const warnings = detectFyersResaveSignatures(text);
    expect(warnings.map((w) => w.code)).toContain('MISSING_DECIMALS');
  });

  it('flags an evaluated (bare-number) order id', () => {
    const text = `${HEADER}\n${row({ exchangeOrderId: '1234567890' })}\n`;
    const warnings = detectFyersResaveSignatures(text);
    expect(warnings.map((w) => w.code)).toContain('EVALUATED_ORDER_ID');
  });

  it('can report multiple signatures at once', () => {
    const text = `${HEADER}\r\n${row({
      dateTime: '02 Apr 2025, 12:38:01',
      qty: '10',
      exchangeOrderId: '1234567890',
    })}\r\n`;
    const codes = detectFyersResaveSignatures(text).map((w) => w.code);
    expect(codes).toContain('CRLF_LINE_ENDINGS');
    expect(codes).toContain('MISSING_AMPM');
    expect(codes).toContain('MISSING_DECIMALS');
    expect(codes).toContain('EVALUATED_ORDER_ID');
  });
});
