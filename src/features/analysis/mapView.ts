import type { Id } from '../../domain/types';

/** Quines transicions es dibuixen. «more» i «less» són significatives totes dues. */
export const MAP_KINDS = ['significant', 'more', 'less', 'all'] as const;
export type MapKind = (typeof MAP_KINDS)[number];
export const MAP_LAYOUTS = ['ring', 'network'] as const;
export type MapLayout = (typeof MAP_LAYOUTS)[number];

/** Què es veu al mapa de transicions. Són filtres del dibuix: no canvien cap càlcul. */
export interface MapView {
  kind: MapKind;
  /** Probabilitat mínima, en percentatge. */
  min: number;
  layout: MapLayout;
  hidden: Id[];
}
export const DEFAULT_MAP: MapView = { kind: 'significant', min: 0, layout: 'ring', hidden: [] };

// «0» i «1» són els valors d'abans de la 1.9.0: els informes ja desats continuen sortint igual.
const KIND_CODES: Record<MapKind, string> = { significant: '0', all: '1', more: '2', less: '3' };

/** Part de l'identificador de la figura; el que és per defecte no s'hi escriu. */
export function mapKey({ kind, min, layout, hidden }: MapView): string {
  const parts = [KIND_CODES[kind], min || '', layout === 'ring' ? '' : layout, hidden.join('~')];
  while (parts.length > 1 && !parts.at(-1)) parts.pop();
  return parts.join('|');
}

export function parseMapKey([kind, min, layout, hidden]: string[]): MapView {
  return {
    kind: MAP_KINDS.find((k) => KIND_CODES[k] === kind) ?? 'significant',
    min: Number(min) || 0,
    layout: MAP_LAYOUTS.find((l) => l === layout) ?? 'ring',
    hidden: hidden ? hidden.split('~') : [],
  };
}
