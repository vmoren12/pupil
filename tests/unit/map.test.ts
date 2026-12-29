import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAP,
  mapKey,
  parseMapKey,
  type MapView,
} from '../../src/features/analysis/mapView';
import { networkLayout, ringLayout, type Place } from '../../src/ui/charts/layout';

const far = (a?: Place, b?: Place) =>
  Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0));

describe('identificador del mapa de transicions', () => {
  it('els d’abans de la 1.9.0 continuen valent', () => {
    expect(mapKey(DEFAULT_MAP)).toBe('0');
    expect(parseMapKey(['0'])).toEqual(DEFAULT_MAP);
    expect(parseMapKey(['1'])).toEqual({ ...DEFAULT_MAP, kind: 'all' });
  });
  it('conserva els filtres i la disposició', () => {
    const views: MapView[] = [
      { kind: 'less', min: 25, layout: 'network', hidden: ['a', 'b'] },
      { ...DEFAULT_MAP, hidden: ['a'] },
      { ...DEFAULT_MAP, min: 10 },
      { ...DEFAULT_MAP, kind: 'more', layout: 'network' },
    ];
    for (const view of views) expect(parseMapKey(mapKey(view).split('|'))).toEqual(view);
  });
});

describe('col·locació dels nodes', () => {
  const ids = [0, 1, 2, 3, 4, 5];
  const links = [
    { from: 0, to: 3, weight: 1 },
    { from: 3, to: 0, weight: 1 },
    { from: 1, to: 4, weight: 0.8 },
  ];
  it('en rodona, el primer va a dalt i un de sol, al mig', () => {
    const ring = ringLayout(ids);
    expect(ring.get(0)?.x).toBeCloseTo(0.5);
    expect(ring.get(0)?.y).toBeCloseTo(0);
    expect(ringLayout([7]).get(7)).toEqual({ x: 0.5, y: 0.5 });
  });
  it('la xarxa és sempre la mateixa, dins del llenç i sense nodes encavalcats', () => {
    const net = networkLayout(ids, links, 1.5);
    expect(networkLayout(ids, links, 1.5)).toEqual(net);
    for (const a of ids) {
      const p = net.get(a);
      for (const v of [p?.x ?? -1, p?.y ?? -1]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      for (const b of ids) if (a < b) expect(far(p, net.get(b))).toBeGreaterThan(0.12);
    }
  });
  it('la xarxa acosta les conductes que s’encadenen', () => {
    const [ring, net] = [ringLayout(ids), networkLayout(ids, links, 1)];
    expect(far(net.get(0), net.get(3))).toBeLessThan(far(ring.get(0), ring.get(3)) * 0.75);
  });
});
