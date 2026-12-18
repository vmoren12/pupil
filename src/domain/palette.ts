/**
 * Paleta dels codis de conducta. S'ha obtingut maximitzant la distància mínima (OKLab) entre
 * els 12 colors amb visió normal i amb protanopia, deuteranopia i tritanopia simulades.
 * L'ordre separa al màxim els primers, que són els que més es fan servir.
 */
export const CODE_COLORS = [
  { hex: '#43668a', name: 'steel' },
  { hex: '#c2e233', name: 'lime' },
  { hex: '#6b2f01', name: 'chocolate' },
  { hex: '#3bc59e', name: 'emerald' },
  { hex: '#9d5bf4', name: 'violet' },
  { hex: '#a85419', name: 'rust' },
  { hex: '#e58212', name: 'orange' },
  { hex: '#49eaf2', name: 'cyan' },
  { hex: '#aa9cf7', name: 'lavender' },
  { hex: '#183a5b', name: 'navy' },
  { hex: '#6407af', name: 'purple' },
  { hex: '#4e9397', name: 'teal' },
] as const;

/** El primer color menys utilitzat, per ordre de paleta. */
export function nextColor(used: string[]): string {
  const uses = (hex: string) => used.filter((u) => u === hex).length;
  let best: string = CODE_COLORS[0].hex;
  for (const { hex } of CODE_COLORS) if (uses(hex) < uses(best)) best = hex;
  return best;
}

/** Components RGB lineals, de 0 a 1. */
export function linearRgb(hex: string): [number, number, number] {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
}

/** Raó de contrast de les WCAG. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = linearRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Blanc o negre, el que es llegeixi millor damunt del color. */
export function inkOn(hex: string): '#ffffff' | '#000000' {
  return contrast(hex, '#ffffff') >= contrast(hex, '#000000') ? '#ffffff' : '#000000';
}
