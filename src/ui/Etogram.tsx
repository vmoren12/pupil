import { useRef, useState, type PointerEvent } from 'react';
import { formatClock } from '../domain/session';
import type { EtogramRow, Mark } from '../domain/marks';

const STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].map((s) => s * 1000);

/** Entre 3 i 7 marques de temps en valors rodons, per cada tros `visible` de l'eix. */
function ticks(from: number, to: number, visible = to - from): number[] {
  const step = STEPS.find((s) => visible / s <= 7) ?? 7_200_000;
  const result: number[] = [];
  // No hi ha temps abans del començament.
  for (let at = Math.max(0, Math.ceil(from / step) * step); at <= to; at += step) result.push(at);
  return result;
}

const percent = (n: number) => `${String(n * 100)}%`;
const EDGE = 8;

interface Drag {
  mark: Mark;
  mode: 'move' | 'start' | 'end';
  x: number;
  start: number;
  end: number;
}

/**
 * Etograma: una fila per codi o subjecte, amb els esdeveniments com a marques i els estats com a
 * barres. És una representació visual; qui no la pot veure té les mateixes dades en una taula.
 */
export function Etogram({
  rows,
  from,
  to,
  label,
  mini = false,
  axis = !mini,
  tickSpan,
  selectedId,
  onSelect,
  onMove,
}: {
  rows: EtogramRow[];
  from: number;
  to: number;
  label: string;
  /** Versió petita, sense etiquetes ni eix. */
  mini?: boolean;
  /** Eix de temps, també en la versió petita. */
  axis?: boolean;
  /** Temps que es veu d'un cop quan l'etograma és més ample que la pantalla. */
  tickSpan?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onMove?: (id: string, start: number, end: number | null) => void;
}) {
  const span = Math.max(1, to - from);
  // En la versió petita, una marca triada fa perdre el color a la resta.
  const focused = selectedId != null && rows.some((r) => r.marks.some((m) => m.id === selectedId));
  const times = ticks(from, to, tickSpan);
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const begin = (mark: Mark) => (e: PointerEvent<HTMLDivElement>) => {
    onSelect?.(mark.id);
    if (!onMove || mark.fixed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const resizable = mark.end !== null && r.width > 3 * EDGE;
    const mode =
      resizable && e.clientX - r.left < EDGE
        ? 'start'
        : resizable && r.right - e.clientX < EDGE
          ? 'end'
          : 'move';
    setDrag({ mark, mode, x: e.clientX, start: mark.start, end: mark.end ?? mark.start });
  };
  const follow = (e: PointerEvent) => {
    if (!drag || !track.current) return;
    const delta = ((e.clientX - drag.x) / track.current.offsetWidth) * span;
    const { start } = drag.mark;
    const end = drag.mark.end ?? start;
    const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
    if (drag.mode === 'start') setDrag({ ...drag, start: clamp(start + delta, from, end) });
    else if (drag.mode === 'end') setDrag({ ...drag, end: clamp(end + delta, start, to) });
    else {
      const shift = clamp(delta, from - start, to - end);
      setDrag({ ...drag, start: start + shift, end: end + shift });
    }
  };
  const drop = () => {
    if (!drag) return;
    const { mark } = drag;
    setDrag(null);
    if (Math.abs(drag.start - mark.start) + Math.abs(drag.end - (mark.end ?? mark.start)) > 1)
      onMove?.(mark.id, Math.round(drag.start), mark.end === null ? null : Math.round(drag.end));
  };

  return (
    <div
      className={mini ? 'etogram etogram-mini' : 'etogram'}
      role="img"
      aria-label={label}
      data-focus={(mini && focused) || undefined}
    >
      {rows.map((row, i) => (
        <div
          className="etogram-row"
          key={row.id}
          data-active={(focused && row.marks.some((m) => m.id === selectedId)) || undefined}
        >
          {!mini && (
            <span className="etogram-label" title={row.name}>
              {row.color && <span className="dot" style={{ backgroundColor: row.color }} />}
              {row.name}
            </span>
          )}
          <div className="etogram-track" ref={i === 0 ? track : undefined}>
            {row.marks.map((original) => {
              const held = drag?.mark.id === original.id ? drag : null;
              const start = held?.start ?? original.start;
              const end = original.end === null ? null : (held?.end ?? original.end);
              if ((end ?? start) < from || start > to) return null;
              const left = (Math.max(start, from) - from) / span;
              const width = end === null ? 0 : (Math.min(end, to) - Math.max(start, from)) / span;
              return (
                <div
                  key={original.id}
                  className={end === null ? 'mark mark-point' : 'mark'}
                  data-selected={original.id === selectedId}
                  data-editable={onMove && !original.fixed ? true : undefined}
                  title={`${original.name}, ${formatClock(start)}${end === null ? '' : `–${formatClock(end)}`}`}
                  style={{
                    left: percent(left),
                    width: end === null ? undefined : percent(width),
                    height: original.level === undefined ? undefined : percent(original.level),
                    backgroundColor: original.color,
                  }}
                  onPointerDown={onSelect ? begin(original) : undefined}
                  onPointerMove={held ? follow : undefined}
                  onPointerUp={held ? drop : undefined}
                  onPointerCancel={
                    held
                      ? () => {
                          setDrag(null);
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
        </div>
      ))}
      {axis && (
        <div className="etogram-axis" data-dense={times.length > 4 || undefined}>
          {times.map((at) => (
            <span key={at} style={{ left: percent((at - from) / span) }}>
              {formatClock(at)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
