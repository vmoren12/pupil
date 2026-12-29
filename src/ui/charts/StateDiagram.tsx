import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { inkOn } from '../../domain/palette';
import { t } from '../../i18n';
import { IconButton } from '../controls';
import { Chart } from './Chart';
import { networkLayout, ringLayout, type Link, type Place, type Places } from './layout';

export interface StateNode {
  id: number;
  short: string;
  name: string;
  color: string;
  /** De 0 a 1: en determina la mida. */
  size: number;
}
export interface StateEdge extends Link {
  text: string;
  tip: string;
  tone: 'one' | 'two' | 'muted';
}
/** El que s'ha triat: una conducta o, si hi ha `to`, una transició. */
export interface Picked {
  from: number;
  to?: number;
}

interface View {
  /** Desplaçament, en proporció de l'amplada i de l'alçada. */
  x: number;
  y: number;
  zoom: number;
}
const HOME: View = { x: 0, y: 0, zoom: 1 };
const [ZOOM_MIN, ZOOM_MAX] = [0.5, 3];
/** Amplia o redueix deixant quiet el punt `at` del llenç. */
function zoomAt(view: View, by: number, at: Place = { x: 0.5, y: 0.5 }): View {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, view.zoom * by));
  const k = zoom / view.zoom;
  return { zoom, x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k };
}
const between = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

const n = (v: number) => v.toFixed(1);
const at = (p: Place) => `${n(p.x)} ${n(p.y)}`;
/** Punt a distància `gap` de `from`, en direcció a `to`. */
const toward = (from: Place, to: Place, gap: number): Place => {
  const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / far) * gap, y: from.y + ((to.y - from.y) / far) * gap };
};
/** Punta de fletxa que acaba a `tip` venint de `origin`. */
function arrowHead(origin: Place, tip: Place, size: number): string {
  const base = toward(tip, origin, size);
  const [dx, dy] = [(tip.x - base.x) * 0.6, (tip.y - base.y) * 0.6];
  return `M${at(tip)}L${at({ x: base.x - dy, y: base.y + dx })}L${at({ x: base.x + dy, y: base.y - dx })}z`;
}

const GLIDE_MS = 420;
/** Els nodes no salten: van de la posició que tenien a la nova. */
function useGlide(target: Places, still: boolean): Places {
  const [now, setNow] = useState(target);
  const last = useRef(target);
  useEffect(() => {
    const origin = last.current;
    const quick = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const k = quick ? 1 : between((time - start) / GLIDE_MS, 0, 1);
      const ease = 1 - (1 - k) ** 3;
      const next: Places = new Map(
        [...target].map(([id, end]) => {
          const from = origin.get(id) ?? end;
          return [id, { x: from.x + (end.x - from.x) * ease, y: from.y + (end.y - from.y) * ease }];
        }),
      );
      last.current = next;
      setNow(next);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, still]);
  return now;
}

interface StageProps {
  nodes: StateNode[];
  edges: StateEdge[];
  places: Places;
  width: number;
  height: number;
  u: number;
  /** Sense això, el dibuix és una imatge fixa (a l'informe). */
  live?: {
    picked: Picked | null;
    onPick: (picked: Picked | null) => void;
    view: View;
    onView: (change: (view: View) => View) => void;
    onMove: (id: number, place: Place) => void;
    dragging: boolean;
    onDragging: (dragging: boolean) => void;
  };
}

/** El dibuix: fletxes i cercles, i els gestos per moure'ls. */
function Stage({ nodes, edges, places, width, height, u, live }: StageProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const background = useRef<SVGRectElement>(null);
  const gesture = useRef({ moved: false, x: 0, y: 0, dx: 0, dy: 0 });
  const fingers = useRef(new Map<number, Place>());
  const view = live?.view ?? HOME;
  const onView = live?.onView;

  // Cal un oient propi: els de React no poden aturar el zoom de la pàgina.
  useEffect(() => {
    const svg = background.current?.ownerSVGElement;
    if (!svg || !onView) return;
    const wheel = (e: WheelEvent) => {
      // La roda sola desplaça la pàgina; amb Ctrl (o pinçant a la superfície tàctil), amplia el mapa.
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const point = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      onView((v) => zoomAt(v, Math.exp(-between(e.deltaY, -60, 60) * 0.006), point));
    };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => {
      svg.removeEventListener('wheel', wheel);
    };
  }, [onView]);

  const base = Math.min(22 * u, Math.min(width, height) * 0.065);
  const radius = (node: StateNode) => base * (0.85 + 0.45 * Math.sqrt(node.size));
  const margin = base * 2.4;
  const [spanX, spanY] = [width - margin * 2, height - margin * 2];
  const spots = new Map(
    nodes.map((node) => {
      const p = places.get(node.id) ?? { x: 0.5, y: 0.5 };
      return [node.id, { x: margin + p.x * spanX, y: margin + p.y * spanY, r: radius(node) }];
    }),
  );

  /* ---------- Què es ressalta ---------- */

  const picked = live?.picked ?? null;
  const focus: Picked | null = picked ?? (hovered === null ? null : { from: hovered });
  const lit = (e: StateEdge) =>
    !focus ||
    (focus.to === undefined
      ? e.from === focus.from || e.to === focus.from
      : e.from === focus.from && e.to === focus.to);
  const near = new Set(focus ? [focus.from, focus.to] : []);
  if (focus) for (const e of edges) if (lit(e)) near.add(e.from).add(e.to);

  /* ---------- Gestos ---------- */

  const local = (e: PointerEvent<SVGElement>): Place => {
    const r = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };
  /** Mou un node sense deixar-lo sortir del que es veu ara mateix. */
  const moveNode = (node: StateNode, x: number, y: number) => {
    const r = radius(node);
    const [left, top] = [-(view.x * width) / view.zoom, -(view.y * height) / view.zoom];
    live?.onMove(node.id, {
      x: (between(x, left + r, left + width / view.zoom - r) - margin) / spanX,
      y: (between(y, top + r, top + height / view.zoom - r) - margin) / spanY,
    });
  };
  const nodeGestures = (node: StateNode) => ({
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      if (e.button !== 0) return;
      const spot = spots.get(node.id);
      const p = local(e);
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.current = {
        moved: false,
        ...p,
        dx: p.x / view.zoom - (spot?.x ?? 0),
        dy: p.y / view.zoom - (spot?.y ?? 0),
      };
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const g = gesture.current;
      const p = local(e);
      if (!g.moved && Math.hypot(p.x - g.x, p.y - g.y) < 5) return;
      if (!g.moved) live?.onDragging(true);
      g.moved = true;
      moveNode(node, p.x / view.zoom - g.dx, p.y / view.zoom - g.dy);
    },
    onLostPointerCapture: () => {
      live?.onDragging(false);
    },
    onClick: () => {
      // Deixar anar un node després d'arrossegar-lo no el tria.
      if (gesture.current.moved) gesture.current.moved = false;
      else
        live?.onPick(
          picked?.from === node.id && picked.to === undefined ? null : { from: node.id },
        );
    },
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      const spot = spots.get(node.id);
      const step = 16 * u;
      const move = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[e.key];
      if (move && spot) moveNode(node, spot.x + (move[0] ?? 0), spot.y + (move[1] ?? 0));
      else if (e.key === 'Enter' || e.key === ' ') live?.onPick({ from: node.id });
      else if (e.key === 'Escape') live?.onPick(null);
      else return;
      e.preventDefault();
    },
    onPointerEnter: (e: PointerEvent<SVGGElement>) => {
      if (e.pointerType === 'mouse') setHovered(node.id);
    },
    onPointerLeave: () => {
      setHovered(null);
    },
  });
  const lift = (e: PointerEvent<SVGRectElement>) => {
    fingers.current.delete(e.pointerId);
  };
  const backgroundGestures = {
    onPointerDown: (e: PointerEvent<SVGRectElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = local(e);
      if (fingers.current.size === 0) gesture.current = { moved: false, ...p, dx: 0, dy: 0 };
      fingers.current.set(e.pointerId, p);
    },
    onPointerMove: (e: PointerEvent<SVGRectElement>) => {
      const before = fingers.current.get(e.pointerId);
      if (!before) return;
      const p = local(e);
      const g = gesture.current;
      if (!g.moved && Math.hypot(p.x - g.x, p.y - g.y) < 5) return;
      g.moved = true;
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
      fingers.current.set(e.pointerId, p);
      if (other) {
        const far = (a: Place) => Math.hypot(a.x - other.x, a.y - other.y) || 1;
        const middle = { x: (p.x + other.x) / 2 / width, y: (p.y + other.y) / 2 / height };
        onView?.((v) => zoomAt(v, far(p) / far(before), middle));
      } else
        onView?.((v) => ({
          ...v,
          x: between(v.x + (p.x - before.x) / width, 0.3 - v.zoom, 0.7),
          y: between(v.y + (p.y - before.y) / height, 0.3 - v.zoom, 0.7),
        }));
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onClick: () => {
      if (gesture.current.moved) gesture.current.moved = false;
      else live?.onPick(null);
    },
  };

  /* ---------- Dibuix ---------- */

  // Cada xifra busca, al llarg de la seva fletxa, un lloc que no en tapi cap altra.
  const taken: Place[] = [];
  const place = (along: (k: number) => Place): Place => {
    const free = [0.38, 0.5, 0.28, 0.62, 0.7, 0.2].map(along);
    const spot =
      free.find(
        (p) =>
          [...spots.values()].every((q) => Math.hypot(p.x - q.x, p.y - q.y) > q.r + 8 * u) &&
          taken.every((q) => Math.abs(p.x - q.x) > 32 * u || Math.abs(p.y - q.y) > 15 * u),
      ) ?? along(0.38);
    taken.push(spot);
    return spot;
  };
  const drawEdge = (e: StateEdge) => {
    const [a, b] = [spots.get(e.from), spots.get(e.to)];
    if (!a || !b) return null;
    const thick = (1.5 + e.weight * 4.5) * u;
    const head = 4 * u + thick * 1.5;
    let path: string;
    let arrow: string;
    let text: Place;
    if (e.from === e.to) {
      // Bucle per la banda de fora del mapa.
      const center = { x: width / 2, y: height / 2 };
      const far = Math.hypot(a.x - center.x, a.y - center.y);
      const out =
        far < 1 ? { x: 0, y: -1 } : { x: (a.x - center.x) / far, y: (a.y - center.y) / far };
      const point = (along: number, across: number): Place => ({
        x: a.x + (out.x * along - out.y * across) * a.r,
        y: a.y + (out.y * along + out.x * across) * a.r,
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
      const start = toward(a, bow, a.r + 2);
      const end = toward(b, bow, b.r + 2);
      const stop = toward(b, bow, b.r + 2 + head * 0.8);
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
      // Amb el teclat, les transicions es trien des de la fitxa de la conducta.

      <g
        key={`${String(e.from)}-${String(e.to)}`}
        className={lit(e) ? 'map-edge' : 'map-edge map-dim'}
        data-tip={live?.dragging ? undefined : e.tip}
        {...(live && {
          onClick: () => {
            live.onPick({ from: e.from, to: e.to });
          },
        })}
      >
        {live && <path className="map-hit" strokeWidth={16 * u} d={path} />}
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
  };
  const drawNode = (node: StateNode) => {
    const spot = spots.get(node.id);
    if (!spot) return null;
    const chosen = picked !== null && (picked.from === node.id || picked.to === node.id);
    const content = (
      <>
        {chosen && <circle className="map-ring" cx={spot.x} cy={spot.y} r={spot.r + 4 * u} />}
        <circle className="swatch" cx={spot.x} cy={spot.y} r={spot.r} fill={node.color} />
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
      </>
    );
    if (!live) return <g key={node.id}>{content}</g>;
    return (
      <g
        key={node.id}
        className={!focus || near.has(node.id) ? 'map-node' : 'map-node map-dim'}
        role="button"
        tabIndex={0}
        // Comença pel que es veu escrit, perquè també es pugui triar dient-ho.
        aria-label={`${node.short}, ${node.name}`}
        aria-pressed={chosen}
        data-tip={live.dragging ? undefined : node.name}
        {...nodeGestures(node)}
      >
        {content}
      </g>
    );
  };

  if (!live)
    return (
      <>
        {edges.map(drawEdge)}
        {nodes.map(drawNode)}
      </>
    );
  return (
    <>
      {/* Amb el teclat, la tria es treu amb Esc o amb el botó de tancar de la fitxa. */}
      {}
      <rect
        ref={background}
        className="map-background"
        data-zoomed={view.zoom > 1}
        width={width}
        height={height}
        {...backgroundGestures}
      />
      <g
        transform={`translate(${n(view.x * width)} ${n(view.y * height)}) scale(${view.zoom.toFixed(3)})`}
      >
        {edges.map(drawEdge)}
        {nodes.map(drawNode)}
      </g>
    </>
  );
}

function GlidingStage(props: StageProps & { still: boolean }) {
  const { still, places, ...rest } = props;
  return <Stage {...rest} places={useGlide(places, still)} />;
}

/**
 * Diagrama d'estats: cada cercle és una conducta i cada fletxa, una transició. Amb `onPick` és un
 * mapa viu: els cercles s'arrosseguen, el fons es desplaça i s'amplia, i es pot triar qualsevol
 * element. Sense, una imatge fixa.
 */
export function StateDiagram({
  label,
  nodes,
  edges,
  links,
  layout,
  picked = null,
  onPick,
  note,
}: {
  label: string;
  nodes: StateNode[];
  edges: StateEdge[];
  /** Les transicions que acosten els nodes a la xarxa, es dibuixin o no. */
  links: Link[];
  layout: 'ring' | 'network';
  picked?: Picked | null;
  onPick?: (picked: Picked | null) => void;
  /** Indicació sota del mapa. */
  note?: ReactNode;
}) {
  const [view, setView] = useState(HOME);
  const [moved, setMoved] = useState<Places>(() => new Map());
  const [dragging, setDragging] = useState(false);
  const [lastLayout, setLastLayout] = useState(layout);
  // Canviar de disposició torna a col·locar-ho tot.
  if (lastLayout !== layout) {
    setLastLayout(layout);
    setMoved(new Map());
  }
  const untouched = view === HOME && moved.size === 0;
  const zoom = (by: number) => {
    setView((v) => zoomAt(v, by));
  };
  return (
    <div className="map">
      <Chart label={label} minWidth={260} live={onPick !== undefined}>
        {({ width, u }) => {
          // Al mòbil, més alt que ample: així les xifres tenen lloc.
          const height = Math.min(width * 1.2, (width > 560 * u ? 480 : 420) * u);
          return {
            height,
            content: (
              <Arranged
                {...{ nodes, edges, links, layout, moved, width, height, u, dragging }}
                {...(onPick && {
                  live: {
                    picked,
                    onPick,
                    view,
                    onView: setView,
                    onMove: (id: number, place: Place) => {
                      setMoved((m) => new Map(m).set(id, place));
                    },
                    dragging,
                    onDragging: setDragging,
                  },
                })}
              />
            ),
          };
        }}
      </Chart>
      {onPick && (
        <div className="map-tools" role="group" aria-label={t('map.tools')}>
          <IconButton
            icon="add"
            label={t('map.zoomIn')}
            disabled={view.zoom >= ZOOM_MAX}
            onClick={() => {
              zoom(1.25);
            }}
          />
          <IconButton
            icon="remove"
            label={t('map.zoomOut')}
            disabled={view.zoom <= ZOOM_MIN}
            onClick={() => {
              zoom(0.8);
            }}
          />
          <IconButton
            icon="undo"
            label={t('map.reset')}
            disabled={untouched}
            onClick={() => {
              setView(HOME);
              setMoved(new Map());
            }}
          />
        </div>
      )}
      {note && <p className="hint">{note}</p>}
    </div>
  );
}

/** Decideix on va cada node: la disposició triada, i a sobre, els que s'han mogut a mà. */
function Arranged({
  links,
  layout,
  moved,
  dragging,
  ...stage
}: Omit<StageProps, 'places'> & {
  links: Link[];
  layout: 'ring' | 'network';
  moved: Places;
  dragging: boolean;
}) {
  const ids = stage.nodes.map((node) => node.id).join(' ');
  // Arrodonit, perquè un canvi mínim d'amplada no ho remogui tot.
  const aspect = Math.round((stage.width / stage.height) * 10) / 10;
  const arranged = useMemo(() => {
    const list = ids === '' ? [] : ids.split(' ').map(Number);
    return layout === 'ring' ? ringLayout(list) : networkLayout(list, links, aspect);
  }, [ids, links, layout, aspect]);
  const places = useMemo(
    () => new Map([...arranged].map(([id, place]) => [id, moved.get(id) ?? place])),
    [arranged, moved],
  );
  return stage.live ? (
    <GlidingStage {...stage} places={places} still={dragging} />
  ) : (
    <Stage {...stage} places={places} />
  );
}
