import { inkOn } from '../../domain/palette';
import { Chart } from './Chart';

export interface StateNode {
  id: number;
  short: string;
  name: string;
  color: string;
}
export interface StateEdge {
  from: number;
  to: number;
  /** De 0 a 1: en determina el gruix. */
  weight: number;
  text: string;
  tip: string;
  tone: 'one' | 'two' | 'muted';
}

interface Spot {
  x: number;
  y: number;
}
const n = (v: number) => v.toFixed(1);
const at = (p: Spot) => `${n(p.x)} ${n(p.y)}`;
/** Punt a distància `gap` de `from`, en direcció a `to`. */
const toward = (from: Spot, to: Spot, gap: number): Spot => {
  const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / far) * gap, y: from.y + ((to.y - from.y) / far) * gap };
};
/** Punta de fletxa que acaba a `tip` venint de `origin`. */
function arrowHead(origin: Spot, tip: Spot, size: number): string {
  const base = toward(tip, origin, size);
  const [dx, dy] = [(tip.x - base.x) * 0.6, (tip.y - base.y) * 0.6];
  return `M${at(tip)}L${at({ x: base.x - dy, y: base.y + dx })}L${at({ x: base.x + dy, y: base.y - dx })}z`;
}

/** Diagrama d'estats: cada cercle és una conducta i cada fletxa, una transició. */
export function StateDiagram({
  label,
  nodes,
  edges,
}: {
  label: string;
  nodes: StateNode[];
  edges: StateEdge[];
}) {
  return (
    <Chart label={label} minWidth={280}>
      {({ width, u }) => {
        const size = Math.min(width, 440 * u);
        const r = Math.min(22 * u, size * 0.065);
        const ring = nodes.length < 2 ? 0 : size / 2 - r * 2.4;
        const center = { x: width / 2, y: size / 2 };
        const spots = new Map(
          nodes.map((node, i) => {
            const angle = (i / nodes.length) * 2 * Math.PI - Math.PI / 2;
            const out = { x: Math.cos(angle), y: Math.sin(angle) };
            return [
              node.id,
              { x: center.x + ring * out.x, y: center.y + ring * out.y, out },
            ] as const;
          }),
        );
        // Cada xifra busca, al llarg de la seva fletxa, un lloc que no en tapi cap altra.
        const taken: Spot[] = [...spots.values()];
        const place = (along: (k: number) => Spot): Spot => {
          const free = [0.38, 0.5, 0.28, 0.62, 0.7, 0.2].map(along);
          const spot =
            free.find((p) =>
              taken.every((q, i) =>
                i < nodes.length
                  ? Math.hypot(p.x - q.x, p.y - q.y) > r + 8 * u
                  : Math.abs(p.x - q.x) > 32 * u || Math.abs(p.y - q.y) > 15 * u,
              ),
            ) ?? along(0.38);
          taken.push(spot);
          return spot;
        };
        const content = (
          <>
            {edges.map((e) => {
              const [a, b] = [spots.get(e.from), spots.get(e.to)];
              if (!a || !b) return null;
              const thick = (1.5 + e.weight * 4.5) * u;
              const head = 4 * u + thick * 1.5;
              let path: string;
              let arrow: string;
              let text: Spot;
              if (e.from === e.to) {
                // Bucle per la banda de fora del cercle.
                const { out } = a;
                const point = (along: number, across: number): Spot => ({
                  x: a.x + (out.x * along - out.y * across) * r,
                  y: a.y + (out.y * along + out.x * across) * r,
                });
                const [start, c1, c2, end] = [
                  point(0.85, 0.55),
                  point(2.3, 1.1),
                  point(2.3, -1.1),
                  point(0.85, -0.6),
                ];
                path = `M${at(start)}C${at(c1)} ${at(c2)} ${at(toward(end, c2, head))}`;
                arrow = arrowHead(c2, end, head);
                text = point(1.95, 0);
              } else {
                // La corba fa que l'anada i la tornada no es trepitgin.
                const bow = {
                  x: (a.x + b.x) / 2 - (b.y - a.y) * 0.16,
                  y: (a.y + b.y) / 2 + (b.x - a.x) * 0.16,
                };
                const start = toward(a, bow, r + 2);
                const end = toward(b, bow, r + 2);
                const stop = toward(b, bow, r + 2 + head * 0.8);
                path = `M${at(start)}Q${at(bow)} ${at(stop)}`;
                arrow = arrowHead(bow, end, head);
                const mix = (k: number, p: number, q: number, s: number) =>
                  (1 - k) ** 2 * p + 2 * k * (1 - k) * q + k * k * s;
                text = place((k) => ({
                  x: mix(k, start.x, bow.x, stop.x),
                  y: mix(k, start.y, bow.y, stop.y),
                }));
              }
              return (
                <g key={`${String(e.from)}-${String(e.to)}`} data-tip={e.tip}>
                  <path className={`edge edge-${e.tone}`} strokeWidth={thick} d={path} />
                  <path className={`tone-${e.tone}`} d={arrow} />
                  <text
                    className="chart-ink chart-halo chart-strong"
                    {...text}
                    dy="0.35em"
                    textAnchor="middle"
                  >
                    {e.text}
                  </text>
                </g>
              );
            })}
            {nodes.map((node) => {
              const spot = spots.get(node.id) ?? center;
              return (
                <g key={node.id} data-tip={node.name}>
                  <circle className="swatch" cx={spot.x} cy={spot.y} r={r} fill={node.color} />
                  <text
                    className="chart-strong"
                    style={{ fill: inkOn(node.color) }}
                    x={spot.x}
                    y={spot.y}
                    dy="0.35em"
                    textAnchor="middle"
                  >
                    {node.short}
                  </text>
                </g>
              );
            })}
          </>
        );
        return { height: size, content };
      }}
    </Chart>
  );
}
