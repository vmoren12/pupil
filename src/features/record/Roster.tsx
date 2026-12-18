import { useEffect, useRef, type ReactNode } from 'react';
import type { Id } from '../../domain/types';

/** A partir d'aquí, al mòbil la llista es fa d'una sola fila perquè les conductes hi càpiguen. */
const LONG = 12;

/** Llista d'alumnes. Cada botó porta `data-id`; el triat es manté sempre a la vista. */
export function Roster({
  label,
  size,
  current,
  children,
}: {
  label: string;
  size: number;
  current: Id | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ref.current;
    const item = [...(list?.children ?? [])].find(
      (e) => (e as HTMLElement).dataset.id === current,
    ) as HTMLElement | undefined;
    if (!list || !item) return;
    list.scrollTo({
      left: item.offsetLeft - list.offsetLeft - (list.clientWidth - item.clientWidth) / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [current]);
  return (
    <div
      ref={ref}
      className={size > LONG ? 'roster roster-long' : 'roster'}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
}
