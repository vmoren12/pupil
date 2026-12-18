import { describe, expect, it } from 'vitest';
import { CODE_COLORS, contrast, inkOn, linearRgb, nextColor } from '../../src/domain/palette';

type Vec = [number, number, number];

const apply = (m: Vec[], v: Vec): Vec =>
  m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Vec;

/** Matrius de Machado, Oliveira i Fernandes (2009), severitat 1,0, sobre RGB lineal. */
const VISION: Record<string, Vec[]> = {
  normal: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

function oklab(rgb: Vec): Vec {
  const lms = apply(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    rgb,
  ).map(Math.cbrt) as Vec;
  return apply(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    lms,
  );
}

describe('paleta de codis', () => {
  it.each(Object.entries(VISION))('els 12 colors es distingeixen amb visió %s', (_, matrix) => {
    const labs = CODE_COLORS.map((c) =>
      oklab(apply(matrix, linearRgb(c.hex)).map((x) => Math.min(1, Math.max(0, x))) as Vec),
    );
    let min = Infinity;
    labs.forEach((a, i) => {
      labs.slice(i + 1).forEach((b) => {
        min = Math.min(min, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      });
    });
    expect(labs).toHaveLength(12);
    expect(min).toBeGreaterThan(0.11);
  });

  it('l’abreviatura sempre es llegeix damunt del color (4,5:1)', () => {
    for (const { hex } of CODE_COLORS)
      expect(contrast(hex, inkOn(hex)), hex).toBeGreaterThanOrEqual(4.5);
  });

  it('calcula el contrast extrem com les WCAG', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('dona els colors en ordre, sense repetir fins que s’acaben', () => {
    const used: string[] = [];
    for (let i = 0; i < 13; i++) used.push(nextColor(used));
    expect(used.slice(0, 12)).toEqual(CODE_COLORS.map((c) => c.hex));
    expect(used[12]).toBe(CODE_COLORS[0].hex);
  });
});
