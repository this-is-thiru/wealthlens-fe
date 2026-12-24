import { RegimeStandingKind } from './itr-workspace.model';

const STANDING_LABELS: Record<RegimeStandingKind, string> = {
  OPEN: 'Available',
  CONTINUING: 'Already applies',
  BY_WITHDRAWAL: 'Withdraws your earlier choice',
  BARRED: 'Not available',
};

export function regimeStandingLabel(standing: RegimeStandingKind): string {
  return STANDING_LABELS[standing] ?? standing;
}

export function regimeStandingTone(
  standing: RegimeStandingKind,
): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (standing) {
    case 'OPEN':
      return 'success';
    case 'CONTINUING':
      return 'neutral';
    case 'BY_WITHDRAWAL':
      return 'warning';
    case 'BARRED':
      return 'danger';
    default:
      return 'neutral';
  }
}
