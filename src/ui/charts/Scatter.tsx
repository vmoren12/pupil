import { Chart, fit, textWidth } from './Chart';

export interface ScatterPoint {
  id: string;
  label: string;
  /** Tots dos eixos van de 0 a 1. */
  x: number;
  y: number;
  tip: string;
  /** Només els punts principals porten el nom al costat; els altres, a l'etiqueta i a la taula. */
  named: boolean;
}

/** Espai de contingència: per sobre de la diagonal, el terme va lligat a la conducta. */
export function Scatter({
  label,
  points,
  xAxis,
  yAxis,
  above,
  below,
  format,
}: {
  label: string;
  points: ScatterPoint[];
  xAxis: string;
  yAxis: string;
  above: string;
  below: string;
  format: (value: number) => string;
}) {
  return (
    <Chart label={label}>
      {({ width, u }) => {
        const left = 44 * u;
        const head = 24 * u;
        const side = Math.min(width - left - 20 * u, 360 * u);
        const bottom = head + side;
        const px = (v: number) => left + v * side;
        const py = (v: number) => bottom - v * side;
        const taken: number[] = [];
        // Dues etiquetes a la mateixa alçada se separen cap amunt, on no hi ha l'eix.
        const placed = [...points]
          .sort((a, b) => a.y - b.y)
          .map((p) => {
            let at = Math.min(py(p.y), bottom - 9 * u);
            while (p.named && taken.some((t) => Math.abs(t - at) < 14 * u)) at -= 14 * u;
            if (p.named) taken.push(at);
            return { p, at };
          });
        const content = (
          <>
            <text x={0} y={10 * u}>
              {fit(yAxis, width, u)}
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line className="grid" x1={left} x2={left + side} y1={py(v)} y2={py(v)} />
                <text x={left - 8 * u} y={py(v)} dy="0.35em" textAnchor="end">
                  {format(v)}
                </text>
                <text x={px(v)} y={bottom + 16 * u} textAnchor="middle">
                  {format(v)}
                </text>
              </g>
            ))}
            <line className="level-line" x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} />
            <text x={px(0.02)} y={py(0.95)}>
              {fit(above, side * 0.75, u)}
            </text>
            <text x={px(0.98)} y={py(0.36)} textAnchor="end">
              {fit(below, side * 0.75, u)}
            </text>
            <text x={left + side / 2} y={bottom + 36 * u} textAnchor="middle">
              {fit(xAxis, width, u)}
            </text>
            {placed.map(({ p, at }) => {
              const x = px(p.x);
              const flip = x + textWidth(p.label, u) + 12 * u > width;
              return (
                <g key={p.id} data-tip={p.tip}>
                  <circle className="hit" cx={x} cy={py(p.y)} r={14 * u} />
                  <circle className="data-point" cx={x} cy={py(p.y)} r={5 * u} />
                  {p.named && (
                    <text
                      className="chart-ink chart-halo"
                      x={flip ? x - 9 * u : x + 9 * u}
                      y={at}
                      dy="0.35em"
                      textAnchor={flip ? 'end' : 'start'}
                    >
                      {fit(p.label, flip ? x - left : width - x - 12 * u, u)}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        );
        return { height: bottom + 44 * u, content };
      }}
    </Chart>
  );
}
