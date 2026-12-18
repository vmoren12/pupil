import { Chart, textWidth, wrap } from './Chart';

export interface Bar {
  value: number | null;
  text: string;
  /** Classe de color (`tone-accent`, `tone-one`…). */
  tone?: string;
  tip?: string;
}
export interface BarRow {
  id: string;
  label: string;
  color?: string;
  bars: Bar[];
}

/** Recta a la base i arrodonida a l'extrem de la dada. */
function barPath(x: number, y: number, length: number, height: number): string {
  const r = Math.min(4, length / 2);
  const n = (v: number) => v.toFixed(1);
  return `M${n(x)} ${n(y)}h${n(length - r)}q${n(r)} 0 ${n(r)} ${n(r)}v${n(height - 2 * r)}q0 ${n(r)} ${n(-r)} ${n(r)}h${n(r - length)}z`;
}

/**
 * Barres horitzontals des de zero, amb el valor escrit al final. Si les etiquetes no caben al
 * costat, passen a sobre de la barra.
 */
export function BarChart({
  label,
  rows,
  max,
}: {
  label: string;
  rows: BarRow[];
  max?: number | undefined;
}) {
  const top = max ?? Math.max(0, ...rows.flatMap((r) => r.bars.map((b) => b.value ?? 0)));
  return (
    <Chart label={label}>
      {({ width, u }) => {
        const names = Math.max(...rows.map((r) => textWidth(r.label, u)), 0) + 28 * u;
        const stacked = width < 480 * u || names > width * 0.4;
        const left = stacked ? 0 : names;
        const labels = rows.map((r) => wrap(r.label, (stacked ? width : left) - 20 * u, u));
        const texts = rows.flatMap((r) => r.bars.map((b) => textWidth(b.text, u, 12.5)));
        const room = Math.max(20, width - left - Math.max(...texts, 0) - 10 * u);
        const thick = 14 * u;
        const line = 15 * u;
        const gap = 10 * u;
        const headOf = (k: number) => (stacked ? (labels[k]?.length ?? 1) * line + 4 * u : 0);
        const heightOf = (r: BarRow, k: number) => headOf(k) + r.bars.length * (thick + 2) - 2;
        const tops = rows.map((_, i) =>
          rows.slice(0, i).reduce((y, r, k) => y + heightOf(r, k) + gap, 2),
        );
        const content = rows.map((row, k) => {
          const from = tops[k] ?? 0;
          const head = headOf(k);
          const middle = from + (stacked ? line + 4 * u : heightOf(row, k)) / 2;
          return (
            <g key={row.id}>
              {row.color && (
                <rect
                  className="swatch"
                  x={0.5}
                  y={middle - 5 * u}
                  width={10 * u}
                  height={10 * u}
                  rx={3}
                  fill={row.color}
                />
              )}
              <text className="chart-ink" x={row.color ? 16 * u : 0} y={middle}>
                {labels[k]?.map((text, i) => (
                  <tspan key={i} x={row.color ? 16 * u : 0} dy={i === 0 ? '0.35em' : line}>
                    {text}
                  </tspan>
                ))}
              </text>
              {row.bars.map((bar, i) => {
                const at = from + head + i * (thick + 2);
                const length = top > 0 ? ((bar.value ?? 0) / top) * room : 0;
                return (
                  <g key={i} data-tip={bar.tip ?? `${row.label}: ${bar.text}`}>
                    <rect className="track" x={left} y={at} width={room} height={thick} rx={3} />
                    {length > 0 && (
                      <path
                        className={bar.tone ?? 'tone-accent'}
                        d={barPath(left, at, Math.max(2, length), thick)}
                      />
                    )}
                    <text
                      className="chart-ink chart-value"
                      x={left + length + 6 * u}
                      y={at + thick / 2}
                      dy="0.35em"
                    >
                      {bar.text}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        });
        const last = rows.at(-1);
        return {
          height: last ? (tops.at(-1) ?? 0) + heightOf(last, rows.length - 1) + 2 : 1,
          content,
        };
      }}
    </Chart>
  );
}
