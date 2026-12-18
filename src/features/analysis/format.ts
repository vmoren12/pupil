import type { Metric } from '../../analysis/dataset';
import { formatClock } from '../../domain/session';
import { formatNumber, t } from '../../i18n';

export const percent = (value: number, digits = 0) => `${formatNumber(value, digits)} %`;
/** Proporció de 0 a 1 com a percentatge. */
export const share = (value: number) => percent(value * 100);
export const DASH = '–';

export const signed = (value: number, digits = 1) =>
  `${value > 0 ? '+' : ''}${formatNumber(value, digits)}`;

/** Menys d'un minut, en segons; més, en minuts i segons. */
export const duration = (ms: number) =>
  Math.abs(ms) < 60_000
    ? `${formatNumber(ms / 1000, 1)} s`
    : `${ms < 0 ? '−' : ''}${formatClock(Math.abs(ms))}`;

/** Temps llarg amb paraules: «2 h 40 min». */
export function longDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const [h, min] = [Math.floor(minutes / 60), minutes % 60];
  return [h > 0 && `${String(h)} h`, (min > 0 || h === 0) && `${String(min)} min`]
    .filter(Boolean)
    .join(' ');
}

export function metricValue(metric: Metric, value: number | null): string {
  if (value === null) return DASH;
  switch (metric) {
    case 'percentTime':
    case 'percentIntervals':
      return percent(value);
    case 'totalMs':
    case 'meanMs':
    case 'latencyMs':
      return duration(value);
    case 'count':
      return formatNumber(value, 1);
    default:
      return formatNumber(value, 2);
  }
}

/** Valor amb la unitat escrita: «0,4 per minut». */
export const metricText = (metric: Metric, value: number | null) =>
  value === null ? DASH : t(`metric.short.${metric}`, { value: metricValue(metric, value) });

export const orDash = (value: number | null, format: (v: number) => string) =>
  value === null ? DASH : format(value);
