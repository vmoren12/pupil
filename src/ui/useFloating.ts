import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const GAP = 4;
const MARGIN = 8;
/** Per sota d'aquesta amplada, el panell surt des de baix i ocupa tota la pantalla. */
const SHEET_WIDTH = 640;

/** Situa un panell flotant al costat del seu botó, sempre dins de la pantalla. */
export function useFloating(
  open: boolean,
  anchorRef: RefObject<HTMLElement>,
  panelRef: RefObject<HTMLElement>,
  onClose: () => void,
  align: 'start' | 'end' = 'start',
): void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const el = panelRef.current;
    const from = anchorRef.current;
    if (!open || !el || !from) return;
    // La capa superior del navegador evita que el tallin els contenidors i els diàlegs.
    if ('showPopover' in el) el.showPopover();

    const place = () => {
      const sheet = window.innerWidth < SHEET_WIDTH;
      el.toggleAttribute('data-sheet', sheet);
      el.removeAttribute('style');
      if (sheet) return;
      const r = from.getBoundingClientRect();
      el.style.minWidth = `${String(r.width)}px`;
      const below = window.innerHeight - r.bottom - GAP - MARGIN;
      const above = r.top - GAP - MARGIN;
      const up = below < Math.min(el.scrollHeight, 280) && above > below;
      el.style.maxHeight = `${String(Math.min(up ? above : below, 420))}px`;
      const width = el.offsetWidth;
      const left = align === 'end' ? r.right - width : r.left;
      const max = window.innerWidth - width - MARGIN;
      el.style.left = `${String(Math.max(MARGIN, Math.min(left, max)))}px`;
      if (up) el.style.bottom = `${String(window.innerHeight - r.top + GAP)}px`;
      else el.style.top = `${String(r.bottom + GAP)}px`;
    };
    place();

    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!el.contains(target) && !from.contains(target)) close.current();
    };
    const onScroll = (e: Event) => {
      if (!el.contains(e.target as Node)) place();
    };
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
      if (el.isConnected && 'hidePopover' in el) el.hidePopover();
    };
  }, [open, anchorRef, panelRef, align]);
}

/** React 18 no coneix `popover`, però el passa tal qual al DOM. */
export const POPOVER = { popover: 'manual' } as Record<string, string>;
