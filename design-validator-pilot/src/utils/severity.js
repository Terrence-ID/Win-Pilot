import clsx from 'clsx';

export const SEVERITY_ORDER = ['high', 'medium', 'low', 'none'];

export const SEVERITY_LABEL = {
  high: 'Critical',
  medium: 'Warning',
  low: 'Minor',
  none: 'Pass',
};

export function severityPillClass(severity) {
  return clsx(
    'pill',
    severity === 'high' && 'pill-high',
    severity === 'medium' && 'pill-medium',
    severity === 'low' && 'pill-low',
    severity === 'none' && 'pill-none',
  );
}

export function severityAccentColor(severity) {
  switch (severity) {
    case 'high': return '#f87171';
    case 'medium': return '#e4c559';
    case 'low': return '#a39c82';
    default: return '#256b47';
  }
}
