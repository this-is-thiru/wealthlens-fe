import { sanitizeApiEndpoints } from './api-text-sanitizer.util';

describe('sanitizeApiEndpoints', () => {
  it('returns text untouched when no /api/v path is present', () => {
    const input = 'From FYERS.csv: 10 recorded, 0 already recorded';
    expect(sanitizeApiEndpoints(input)).toBe(input);
  });

  it('rewrites pending-trades endpoint to user-friendly guidance', () => {
    const raw =
      'From FYERS_tradebook.csv: 37 recorded, 0 already recorded by an earlier import or upload, 3 held for your answer at GET /api/v1/me/portfolio/pending-trades';
    const result = sanitizeApiEndpoints(raw);
    expect(result).toBe(
      'From FYERS_tradebook.csv: 37 recorded, 0 already recorded by an earlier import or upload, 3 held for your answer in the Pending Trades tab',
    );
    expect(result).not.toContain('/api/v1');
  });

  it('rewrites missing broker-import-starts error while preserving trigger wording', () => {
    const raw =
      'No import start is set for FYERS and this account holder: set it at PUT /api/v1/me/portfolio/broker-import-starts first';
    const result = sanitizeApiEndpoints(raw);
    expect(result).toBe(
      'No import start is set for FYERS and this account holder: set it in Import Start Date settings first',
    );
    expect(result.toLowerCase()).toContain('no import start');
    expect(result).not.toContain('/api/v1');
  });

  it('rewrites admin instrument-aliases endpoint references', () => {
    const raw =
      'Row 9: BROKER_SYMBOL "BAJAJ AUTO" is not registered; register it at POST /api/v1/admin/portfolio/instrument-aliases.';
    const result = sanitizeApiEndpoints(raw);
    expect(result).toBe(
      'Row 9: BROKER_SYMBOL "BAJAJ AUTO" is not registered; register it in Admin Portal → Holdings & Instruments.',
    );
  });

  it('strips unknown /api/v* paths with generic fallback and cleans whitespace', () => {
    const raw =
      'Operation failed at POST /api/v2/internal/some-endpoint ; please retry.';
    const result = sanitizeApiEndpoints(raw);
    expect(result).toBe('Operation failed; please retry.');
    expect(result).not.toContain('/api/v2');
  });
});
