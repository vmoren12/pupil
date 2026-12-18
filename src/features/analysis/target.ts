import { describe, type Dataset } from '../../analysis/dataset';
import type { BehaviorCode } from '../../domain/types';

/** La conducta que més interessa de bon principi: la problemàtica que s'ha vist més. */
export function targetCode(data: Dataset): BehaviorCode | undefined {
  const seen = (c: BehaviorCode) => {
    const d = describe(data, c);
    return d.count ?? d.percentIntervals ?? d.rating ?? 0;
  };
  const ranked = [...data.codes].sort((a, b) => seen(b) - seen(a));
  return ranked.find((c) => c.valence === 'problem' && seen(c) > 0) ?? ranked[0];
}
