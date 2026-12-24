import { diffInputs, returnKind } from './filing-inputs';
it('keeps the first filing date and separates original, late and revised kinds', () => {
  const first = { dueDate: '2026-07-31', furnishedOn: '2026-07-31' };
  expect(returnKind(2025, first, '2026-09-30')).toBe('S139_1');
  expect(returnKind(2025, { ...first, furnishedOn: '2026-08-01' })).toBe(
    'S139_4',
  );
  expect(
    returnKind(2025, {
      ...first,
      revisedReturn: {
        furnishedOn: '2026-10-01',
        firstReturnRegime: { value: 'NEW_TAX_REGIME' },
      },
    }),
  ).toBe('S139_5');
  expect(returnKind(2026, { dueDate: '2027-07-31' }, '2027-08-01')).toBe(
    'S263_4',
  );
});
it('escapes paths and preserves unchanged nested draft data', () => {
  const entered = { employments: [{ id: 'employment-0' }] };
  expect(
    diffInputs(
      { entered, filing: { 'x/y~': 1, drop: 2 } },
      { entered, filing: { 'x/y~': 0, answer: false } },
    ),
  ).toEqual([
    { op: 'replace', path: '/filing/x~1y~0', value: 0 },
    { op: 'remove', path: '/filing/drop' },
    { op: 'add', path: '/filing/answer', value: false },
  ]);
});
