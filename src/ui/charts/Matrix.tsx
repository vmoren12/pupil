import { Chart, fit, textWidth, wrap } from './Chart';

export interface MatrixCell {
  text: string;
  /** Intensitat del color, de −1 a 1; el signe en tria el to. Null: cel·la sense dada. */
  level: number | null;
  strong?: boolean;
  tip?: string;
}
export interface MatrixHead {
  id: string;
  label: string;
  color?: string;
}

const MAX_OPACITY = 0.5;

/**
 * Taula de calor amb les xifres sempre visibles: el color només ajuda a trobar-les. Els tons
 * positiu i negatiu es distingeixen també amb visió reduïda del color.
 */
export function Matrix({
  label,
  rows,
  columns,
  cells,
  cellWidth = 46,
  diverging = false,
}: {
  label: string;
  rows: MatrixHead[];
  columns: MatrixHead[];
  cells: (MatrixCell | null)[][];
  /** Amplada mínima de cada columna, en píxels. */
  cellWidth?: number;
  diverging?: boolean;
}) {
  return (
    <Chart label={label} minWidth={104 + columns.length * cellWidth}>
      {({ width, u }) => {
        const names = Math.max(...rows.map((r) => textWidth(r.label, u)), 0) + 26 * u;
        const left = Math.min(names, Math.max(104 * u, width * 0.32));
        const w = Math.min((width - left) / Math.max(1, columns.length), 120 * u);
        const heads = columns.map((c) => wrap(c.label, w - 6 * u, u, 3));
        const head = Math.max(1, ...heads.map((h) => h.length)) * 14 * u + 8 * u;
        const h = 30 * u;
        const content = (
          <>
            {columns.map((c, j) => (
              <text key={c.id} textAnchor="middle" data-tip={c.label}>
                {heads[j]?.map((line, i, lines) => (
                  <tspan
                    key={i}
                    x={left + w * (j + 0.5)}
                    y={head - 8 * u - (lines.length - 1 - i) * 14 * u}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            ))}
            {rows.map((row, i) => {
              const y = head + i * h;
              return (
                <g key={row.id}>
                  {row.color && (
                    <rect
                      className="swatch"
                      x={0.5}
                      y={y + h / 2 - 5 * u}
                      width={10 * u}
                      height={10 * u}
                      rx={3}
                      fill={row.color}
                    />
                  )}
                  <text
                    className="chart-ink"
                    x={row.color ? 16 * u : 0}
                    y={y + h / 2}
                    dy="0.35em"
                    data-tip={row.label}
                  >
                    {fit(row.label, left - 22 * u, u)}
                  </text>
                  {columns.map((c, j) => {
                    const cell = cells[i]?.[j];
                    if (!cell) return null;
                    const x = left + j * w;
                    const box = { x: x + 1, y: y + 1, width: w - 2, height: h - 2, rx: 4 };
                    const tone = diverging ? ((cell.level ?? 0) > 0 ? 'one' : 'two') : 'accent';
                    return (
                      <g key={c.id} data-tip={cell.tip ?? `${row.label}, ${c.label}: ${cell.text}`}>
                        <rect className={cell.level === null ? 'cell-empty' : 'cell'} {...box} />
                        {!!cell.level && (
                          <rect
                            className={`tone-${tone}`}
                            fillOpacity={Math.min(1, Math.abs(cell.level)) * MAX_OPACITY}
                            {...box}
                          />
                        )}
                        <text
                          className={cell.strong ? 'chart-ink chart-strong' : 'chart-ink'}
                          x={x + w / 2}
                          y={y + h / 2}
                          dy="0.35em"
                          textAnchor="middle"
                        >
                          {cell.text}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </>
        );
        return { height: head + rows.length * h + 2, content };
      }}
    </Chart>
  );
}
