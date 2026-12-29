/** Posició dins del llenç: 0 i 1 són les vores, sigui quina sigui la mida real. */
export interface Place {
  x: number;
  y: number;
}
export type Places = Map<number, Place>;

export interface Link {
  from: number;
  to: number;
  /** De 0 a 1. */
  weight: number;
}

/** Tots en rodona, en l'ordre del protocol, començant per dalt. */
export function ringLayout(ids: number[]): Places {
  if (ids.length < 2) return new Map(ids.map((id) => [id, { x: 0.5, y: 0.5 }]));
  return new Map(
    ids.map((id, i) => {
      const angle = (i / ids.length) * 2 * Math.PI - Math.PI / 2;
      return [id, { x: 0.5 + Math.cos(angle) / 2, y: 0.5 + Math.sin(angle) / 2 }];
    }),
  );
}

/**
 * Xarxa de Fruchterman i Reingold: tots els nodes es repel·leixen i les transicions els acosten,
 * de manera que les conductes que s'encadenen queden juntes. Parteix de la rodona i no fa servir
 * l'atzar: amb les mateixes dades surt sempre el mateix dibuix, també a l'informe.
 */
export function networkLayout(ids: number[], links: Link[], aspect: number): Places {
  const n = ids.length;
  if (n < 3) return ringLayout(ids);
  const spots = [...ringLayout(ids).values()].map((p) => ({ x: p.x * aspect, y: p.y }));
  const index = new Map(ids.map((id, i) => [id, i]));
  const ideal = 0.8 * Math.sqrt(aspect / n);
  const rounds = 300;
  for (let round = 0; round < rounds; round++) {
    const moves = spots.map((p) => ({
      // Una mica de gravetat perquè els nodes solts no se'n vagin a les vores.
      x: (aspect / 2 - p.x) * 0.4,
      y: (0.5 - p.y) * 0.4,
    }));
    const push = (i: number, j: number, force: (far: number) => number) => {
      const [a, b, ma, mb] = [spots[i], spots[j], moves[i], moves[j]];
      if (!a || !b || !ma || !mb) return;
      const far = Math.max(Math.hypot(a.x - b.x, a.y - b.y), 0.001);
      const by = force(far) / far;
      ma.x += (a.x - b.x) * by;
      ma.y += (a.y - b.y) * by;
      mb.x -= (a.x - b.x) * by;
      mb.y -= (a.y - b.y) * by;
    };
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) push(i, j, (far) => (ideal * ideal) / far);
    for (const { from, to, weight } of links) {
      const [i, j] = [index.get(from), index.get(to)];
      if (i !== undefined && j !== undefined && i !== j)
        push(i, j, (far) => (-(far * far) / ideal) * weight);
    }
    const heat = 0.1 * (1 - round / rounds);
    spots.forEach((p, i) => {
      const move = moves[i] ?? { x: 0, y: 0 };
      const size = Math.hypot(move.x, move.y) || 1;
      p.x += (move.x / size) * Math.min(size, heat);
      p.y += (move.y / size) * Math.min(size, heat);
    });
  }
  // El resultat s'estira fins a les vores per aprofitar tot l'espai.
  const spread = (values: number[]) => {
    const low = Math.min(...values);
    const range = Math.max(...values) - low;
    return values.map((v) => (range < 0.01 ? 0.5 : (v - low) / range));
  };
  const [xs, ys] = [spread(spots.map((p) => p.x)), spread(spots.map((p) => p.y))];
  return new Map(ids.map((id, i) => [id, { x: xs[i] ?? 0.5, y: ys[i] ?? 0.5 }]));
}
