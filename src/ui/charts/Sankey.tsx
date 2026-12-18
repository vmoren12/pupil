import { Chart, wrap } from './Chart';

export interface SankeyNode {
  id: string;
  label: string;
  count: number;
  color?: string | undefined;
}
export interface SankeyLink {
  from: string;
  to: string;
  count: number;
  tip: string;
}

/** Flux entre columnes: el gruix de cada cinta és el nombre d'episodis. */
export function Sankey({
  label,
  heads,
  columns,
  links,
}: {
  label: string;
  heads: string[];
  columns: SankeyNode[][];
  /** links[i] uneix la columna i amb la i + 1. */
  links: SankeyLink[][];
}) {
  return (
    <Chart label={label} minWidth={256}>
      {({ width, u }) => {
        const bar = 10 * u;
        // Al mòbil no hi caben de costat: cada nom va a sobre del seu bloc.
        const narrow = width < 560 * u;
        const line = 14 * u;
        const room = narrow ? width / columns.length - 8 * u : (width / 2) * 0.8 - 24 * u;
        const names = columns.map((c) =>
          c.map((x) => wrap(`${x.label}: ${String(x.count)}`, room, u, narrow ? 2 : 1)),
        );
        const above = (k: number, i: number) =>
          narrow ? (names[k]?.[i]?.length ?? 1) * line + 2 * u : 0;
        const gap = 12 * u;
        const head = 28 * u;
        const total = Math.max(1, ...columns.map((c) => c.reduce((n, x) => n + x.count, 0)));
        const most = Math.max(1, ...columns.map((c) => c.length));
        const scale = Math.max(180 * u, most * 22 * u) / total;
        const height = (x: SankeyNode) => Math.max(16 * u, x.count * scale);
        const tall = (c: SankeyNode[], k: number) =>
          c.reduce((n, x, i) => n + above(k, i) + height(x), 0) + Math.max(0, c.length - 1) * gap;
        const body = Math.max(...columns.map(tall));
        const place = new Map<string, { x: number; y: number; out: number; in: number }>();
        columns.forEach((c, k) => {
          const x = (k / Math.max(1, columns.length - 1)) * (width - bar);
          let y = head + (body - tall(c, k)) / 2;
          for (const [i, node] of c.entries()) {
            y += above(k, i);
            place.set(`${String(k)}:${node.id}`, { x, y, out: 0, in: 0 });
            y += height(node) + gap;
          }
        });
        const ribbons = links.flatMap((group, k) =>
          group.map((link) => {
            const a = place.get(`${String(k)}:${link.from}`);
            const b = place.get(`${String(k + 1)}:${link.to}`);
            if (!a || !b) return null;
            const thick = Math.max(1.5, link.count * scale);
            const n = (v: number) => v.toFixed(1);
            const [y1, y2] = [n(a.y + a.out + thick / 2), n(b.y + b.in + thick / 2)];
            a.out += thick;
            b.in += thick;
            const mid = n((a.x + bar + b.x) / 2);
            return (
              <path
                key={`${String(k)}${link.from}${link.to}`}
                className="ribbon"
                data-tip={link.tip}
                strokeWidth={thick}
                d={`M${n(a.x + bar)} ${y1}C${mid} ${y1} ${mid} ${y2} ${n(b.x)} ${y2}`}
              />
            );
          }),
        );
        const anchor = (k: number) =>
          k === 0 ? 'start' : k === heads.length - 1 ? 'end' : 'middle';
        const content = (
          <>
            {heads.map((text, k) => (
              <text
                key={text}
                className="chart-strong"
                x={(k / Math.max(1, heads.length - 1)) * width}
                y={12 * u}
                textAnchor={anchor(k)}
              >
                {text}
              </text>
            ))}
            {ribbons}
            {columns.map((c, k) =>
              c.map((node, i) => {
                const at = place.get(`${String(k)}:${node.id}`);
                if (!at) return null;
                const last = k === columns.length - 1;
                const lines = names[k]?.[i] ?? [];
                const x = narrow
                  ? at.x + (k === 0 ? 0 : last ? bar : bar / 2)
                  : last
                    ? at.x - 6 * u
                    : at.x + bar + 6 * u;
                const y = narrow
                  ? at.y - 6 * u - (lines.length - 1) * line
                  : at.y + height(node) / 2 + 4 * u;
                return (
                  <g
                    key={`${String(k)}${node.id}`}
                    data-tip={`${node.label}: ${String(node.count)}`}
                  >
                    <rect
                      className={node.color ? 'swatch' : 'tone-accent'}
                      fill={node.color}
                      x={at.x}
                      y={at.y}
                      width={bar}
                      height={height(node)}
                      rx={2}
                    />
                    <text
                      className="chart-ink chart-halo"
                      textAnchor={narrow ? anchor(k) : last ? 'end' : 'start'}
                    >
                      {lines.map((text, j) => (
                        <tspan key={j} x={x} y={y + j * line}>
                          {text}
                        </tspan>
                      ))}
                    </text>
                  </g>
                );
              }),
            )}
          </>
        );
        return { height: head + body + 4, content };
      }}
    </Chart>
  );
}
