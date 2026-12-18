import { Chart, fit, niceTicks, textWidth } from './Chart';

export interface LinePoint {
  value: number;
  /** Etiqueta de l'eix horitzontal. */
  x: string;
  tip: string;
}
export interface LineRun {
  id: string;
  /** Nom de la fase, damunt del tram. */
  label?: string | undefined;
  points: LinePoint[];
  /** Línia de referència del tram, en valor. */
  level?: number | undefined;
  /** Tendència del tram: valor al primer i a l'últim punt. */
  trend?: [number, number] | undefined;
}

/**
 * Evolució per trams. Els trams són fases: els separa una línia vertical i els punts de fases
 * diferents no s'uneixen, com és habitual en els gràfics de cas únic.
 */
export function LineChart({
  label,
  runs,
  format,
  axis,
  max,
}: {
  label: string;
  runs: LineRun[];
  format: (value: number) => string;
  axis: string;
  max?: number;
}) {
  const all = runs.flatMap((r) => r.points);
  const ticks = niceTicks(max ?? Math.max(...all.map((p) => p.value), 0));
  const top = ticks.at(-1) ?? 1;
  return (
    <Chart label={label}>
      {({ width, u }) => {
        const left = Math.max(...ticks.map((v) => textWidth(format(v), u))) + 10 * u;
        const head = (runs.some((r) => r.label) ? 46 : 26) * u;
        const body = Math.min(260 * u, Math.max(150 * u, width * 0.42));
        const bottom = head + body;
        const step = (width - left - 8 * u) / Math.max(1, all.length);
        const px = (i: number) => left + step * (i + 0.5);
        const py = (v: number) => bottom - (Math.min(v, top) / top) * body;
        const widest = Math.max(...all.map((p) => textWidth(p.x, u)), 1) + 10 * u;
        const every = Math.max(1, Math.ceil(widest / step));
        const starts = runs.map((_, k) =>
          runs.slice(0, k).reduce((n, r) => n + r.points.length, 0),
        );
        const line = (points: [number, number][]) =>
          points.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('');
        const content = (
          <>
            <text x={0} y={10 * u}>
              {axis}
            </text>
            {ticks.map((v) => (
              <g key={v}>
                <line className="grid" x1={left} x2={width} y1={py(v)} y2={py(v)} />
                <text x={left - 8 * u} y={py(v)} dy="0.35em" textAnchor="end">
                  {format(v)}
                </text>
              </g>
            ))}
            {runs.map((run, k) => {
              const start = starts[k] ?? 0;
              const end = start + run.points.length - 1;
              const from = px(start) - step / 2;
              const spots = run.points.map((p, i): [number, number] => [
                px(start + i),
                py(p.value),
              ]);
              return (
                <g key={run.id}>
                  {k > 0 && (
                    <line
                      className="phase-line"
                      x1={from}
                      x2={from}
                      y1={head - 26 * u}
                      y2={bottom}
                    />
                  )}
                  {run.label && (
                    <text className="chart-ink chart-strong" x={from + 6 * u} y={head - 15 * u}>
                      {fit(run.label, step * run.points.length - 10 * u, u)}
                    </text>
                  )}
                  {run.level !== undefined && run.points.length > 1 && (
                    <line
                      className="level-line"
                      x1={px(start) - step * 0.3}
                      x2={px(end) + step * 0.3}
                      y1={py(run.level)}
                      y2={py(run.level)}
                    />
                  )}
                  {run.trend && run.points.length > 2 && (
                    <line
                      className="trend-line"
                      x1={px(start)}
                      x2={px(end)}
                      y1={py(Math.max(0, run.trend[0]))}
                      y2={py(Math.max(0, run.trend[1]))}
                    />
                  )}
                  <path className="data-line" d={line(spots)} />
                  {spots.map(([x, y], i) => (
                    <g key={i} data-tip={run.points[i]?.tip}>
                      <rect className="hit" x={x - step / 2} y={head} width={step} height={body} />
                      {step > 7 && (
                        <circle className="data-point" cx={x} cy={y} r={Math.min(4.5 * u, 7)} />
                      )}
                    </g>
                  ))}
                </g>
              );
            })}
            {all.map((p, i) =>
              i % every === 0 ? (
                <text key={i} x={px(i)} y={bottom + 18 * u} textAnchor="middle">
                  {p.x}
                </text>
              ) : null,
            )}
          </>
        );
        return { height: bottom + 26 * u, content };
      }}
    </Chart>
  );
}
