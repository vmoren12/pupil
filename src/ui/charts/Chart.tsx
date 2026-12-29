import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

/** Mides del llenç. `u` és la mida del text respecte de la normal: 2 quan és al 200 %. */
export interface Canvas {
  width: number;
  u: number;
}

let context: CanvasRenderingContext2D | null = null;
const FONT = '"IBM Plex Sans", system-ui, sans-serif';

/** Amplada d'un text de gràfic, en píxels. */
export function textWidth(text: string, u: number, size = 12): number {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.55 * u;
  context.font = `400 ${String(size * u)}px ${FONT}`;
  return context.measureText(text).width;
}

/** Escurça el text amb punts suspensius perquè hi càpiga. */
export function fit(text: string, room: number, u: number): string {
  if (textWidth(text, u) <= room) return text;
  let end = text.length;
  while (end > 1 && textWidth(`${text.slice(0, end).trimEnd()}…`, u) > room) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

/** Parteix el text en línies; l'última s'escurça si encara no hi cap. */
export function wrap(text: string, room: number, u: number, lines = 2): string[] {
  const result: string[] = [];
  let line = '';
  const words = text.split(/\s+/);
  for (const [i, word] of words.entries()) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, u) <= room || line === '') {
      line = next;
      continue;
    }
    if (result.length === lines - 1) {
      line = [line, ...words.slice(i)].join(' ');
      break;
    }
    result.push(line);
    line = word;
  }
  return [...result, line].map((l) => fit(l, room, u));
}

/** Marques rodones entre 0 i un màxim una mica superior al valor més alt. */
export function niceTicks(top: number, count = 4): number[] {
  if (top <= 0) return [0, 1];
  const raw = top / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw - 1e-9) ?? 10) * power;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) =>
    Number((i * step).toPrecision(12)),
  );
}

/**
 * Marc comú dels gràfics: mesura l'espai, dibuixa a mida real (el text no s'escala) i mostra
 * l'etiqueta de la marca que hi ha sota el punter (atribut `data-tip`). Qui no veu el gràfic té
 * les mateixes dades a la taula de la figura.
 */
export function Chart({
  label,
  minWidth = 0,
  live = false,
  children,
}: {
  label: string;
  /** Per sota d'aquesta amplada, el gràfic es desplaça dins del seu marc. */
  minWidth?: number;
  /** El gràfic té elements que es poden triar: no és una imatge, sinó un grup de controls. */
  live?: boolean;
  children: (canvas: Canvas) => { height: number; content: ReactNode };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string; left: boolean } | null>(
    null,
  );

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      const u = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
      const width = Math.max(element.clientWidth, minWidth * u);
      setCanvas((c) => (c?.width === width && c.u === u ? c : { width, u }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [minWidth]);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const text = (e.target as Element).closest('[data-tip]')?.getAttribute('data-tip');
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    setTip(text ? { x, y: e.clientY - r.top, text, left: x > r.width / 2 } : null);
  };
  const drawn = canvas && canvas.width > 0 ? children(canvas) : null;
  return (
    <div className="chart-box">
      <div
        className="chart-scroll"
        ref={box}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={() => {
          setTip(null);
        }}
      >
        {canvas && drawn && (
          <svg
            className="chart"
            role={live ? 'group' : 'img'}
            aria-label={label}
            width={canvas.width}
            height={drawn.height}
            viewBox={`0 0 ${String(canvas.width)} ${String(drawn.height)}`}
          >
            {drawn.content}
          </svg>
        )}
      </div>
      {tip && (
        <div
          className="chart-tip"
          aria-hidden="true"
          data-side={tip.left ? 'left' : 'right'}
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}

export interface LegendItem {
  name: string;
  /** Classe de color del gràfic. */
  tone: string;
  shape?: 'square' | 'line' | 'dash';
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="legend">
      {items.map((i) => (
        <li key={i.name}>
          <span className={`legend-mark legend-${i.shape ?? 'square'} ${i.tone}`} />
          {i.name}
        </li>
      ))}
    </ul>
  );
}
