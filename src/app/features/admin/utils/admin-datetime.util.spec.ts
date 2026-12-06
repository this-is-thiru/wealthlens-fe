import {
  formatDateAsBackendUtc,
  formatUtcDisplay,
  localDateTimeInputToBackendUtc,
} from './admin-datetime.util';

describe('admin-datetime.util', () => {
  it('converts positive non-UTC offset (+05:30) crossing a date boundary backwards with explicit seconds', () => {
    const res = localDateTimeInputToBackendUtc('2026-12-07T01:30:15', {
      fixedOffsetMinutes: 330,
    });
    expect(res).toEqual({ ok: true, utc: '2026-12-06T20:00:15' });
  });

  it('converts negative non-UTC offset (-05:00) crossing a date boundary forwards and defaults omitted seconds to :00', () => {
    const res = localDateTimeInputToBackendUtc('2026-12-06T21:30', {
      fixedOffsetMinutes: -300,
    });
    expect(res).toEqual({ ok: true, utc: '2026-12-07T02:30:00' });
  });

  it('handles month and year boundary crossings cleanly (+05:30 New Year rollover)', () => {
    const res = localDateTimeInputToBackendUtc('2027-01-01T00:30:45', {
      fixedOffsetMinutes: 330,
    });
    expect(res).toEqual({ ok: true, utc: '2026-12-31T19:00:45' });
  });

  it('rejects non-existent DST spring-forward local wall-clock times instead of silently shifting', () => {
    // Simulate a browser rolling 02:30 forward to 03:30 during DST spring-forward
    const res = localDateTimeInputToBackendUtc('2026-03-08T02:30:00', {
      buildLocalDate: () => new Date(2026, 2, 8, 3, 30, 0, 0),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('DST spring-forward');
    }
  });

  it('rejects malformed strings and invalid calendar dates', () => {
    expect(localDateTimeInputToBackendUtc('').ok).toBe(false);
    expect(localDateTimeInputToBackendUtc('2026-12-07').ok).toBe(false);
    expect(
      localDateTimeInputToBackendUtc('2026-02-30T10:00', {
        fixedOffsetMinutes: 0,
      }).ok,
    ).toBe(false);
  });

  it('converts browser-local Date via default path without trailing Z', () => {
    const localDate = new Date(2026, 5, 15, 14, 25, 30, 0);
    const res = localDateTimeInputToBackendUtc('2026-06-15T14:25:30');
    expect(res).toEqual({ ok: true, utc: formatDateAsBackendUtc(localDate) });
    if (res.ok) {
      expect(res.utc.endsWith('Z')).toBe(false);
    }
  });

  it('formats backend UTC timestamps with explicit UTC label', () => {
    expect(formatUtcDisplay('2026-12-06T20:00:15')).toBe(
      '2026-12-06 20:00:15 UTC',
    );
    expect(formatUtcDisplay(null)).toBe('—');
    expect(formatUtcDisplay(undefined)).toBe('—');
  });
});
