import {
  contingencies,
  flows,
  functionProfile,
  hypothesize,
  isAbcEpisode,
  toEpisode,
  type Episode3,
} from '../../analysis/abc';
import type { Dataset } from '../../analysis/dataset';
import type { AbcItem, Consequence, Id } from '../../domain/types';
import { t, tn } from '../../i18n';
import { BarChart } from '../../ui/charts/BarChart';
import { Figure } from '../../ui/charts/Figure';
import { Sankey } from '../../ui/charts/Sankey';
import { Scatter } from '../../ui/charts/Scatter';
import { orDash, share, signed } from './format';

export interface AbcData {
  episodes: Episode3[];
  antecedents: Map<Id, AbcItem>;
  consequences: Map<Id, Consequence>;
  /** Conductes que tenen algun episodi, de la que en té més a la que en té menys. */
  behaviors: { id: Id | null; name: string; color?: string; count: number }[];
}

export function abcData(data: Dataset): AbcData {
  const antecedents = new Map<Id, AbcItem>();
  const consequences = new Map<Id, Consequence>();
  const episodes: Episode3[] = [];
  for (const { session, events } of data.bundles) {
    for (const a of session.protocol.antecedents) antecedents.set(a.id, a);
    for (const c of session.protocol.consequences) consequences.set(c.id, c);
    for (const e of events)
      if (isAbcEpisode(e) && (data.subjectId === null || e.subjectId === data.subjectId))
        episodes.push(toEpisode(e));
  }
  const behaviors = [...new Set(episodes.map((e) => e.behavior))]
    .map((id) => {
      const code = data.codes.find((c) => c.id === id);
      return {
        id,
        name: code?.name ?? t('abc.narrative'),
        ...(code && { color: code.color }),
        count: episodes.filter((e) => e.behavior === id).length,
      };
    })
    .sort((a, b) => b.count - a.count);
  return { episodes, antecedents, consequences, behaviors };
}

interface Props {
  abc: AbcData;
  behavior: AbcData['behaviors'][number];
}
const NARRATIVE = 'narratiu';
export const behaviorKey = (id: Id | null) => id ?? NARRATIVE;

/** Frase proposada a partir de les dades; null si no hi ha prou informació per escriure-la. */
export function proposeHypothesis({ abc, behavior }: Props) {
  const h = hypothesize(abc.episodes, behavior.id, [...abc.consequences.values()]);
  const antecedent = abc.antecedents.get(h.antecedent?.id ?? '')?.label;
  const consequence = abc.consequences.get(h.consequence?.id ?? '')?.label;
  const text =
    antecedent && consequence
      ? t(h.fn?.fn ? 'abc.hypothesis.auto' : 'abc.hypothesis.noFn', {
          antecedent,
          consequence,
          behavior: behavior.name,
          fn: h.fn?.fn ? t(`abc.purpose.${h.fn.fn}`) : '',
        })
      : null;
  return {
    text,
    evidence: h.evidence,
    label: t(`abc.evidence.${h.evidence}`, { episodes: tn('abc.episodes', h.episodes) }),
  };
}

export function ContingencyFigure({
  abc,
  behavior,
  term,
}: Props & { term: 'antecedent' | 'consequence' }) {
  const items = term === 'antecedent' ? abc.antecedents : abc.consequences;
  const rows = contingencies(abc.episodes, behavior.id, term).map((c) => ({
    ...c,
    label: items.get(c.id)?.label ?? '',
  }));
  const [first] = rows;
  if (!first?.count) return null;
  const compared = first.otherwise !== null;
  const title = t(term === 'antecedent' ? 'abc.before.title' : 'abc.after.title', {
    name: behavior.name,
    item: first.label,
  });
  return (
    <Figure
      id={`abc-${term}|${behaviorKey(behavior.id)}`}
      title={title}
      text={t(compared ? 'abc.contingency.text' : 'abc.contingency.only', {
        given: share(first.given),
        otherwise: share(first.otherwise ?? 0),
      })}
      help={t('abc.contingency.help')}
      {...(compared && {
        legend: [
          { name: t('abc.given'), tone: 'tone-one' },
          { name: t('abc.otherwise'), tone: 'tone-muted' },
        ],
      })}
      table={{
        columns: [
          t(`abc.${term}`),
          t('abc.count'),
          t('abc.given'),
          t('abc.otherwise'),
          t('abc.overall'),
        ],
        rows: rows.map((r) => [
          r.label,
          String(r.count),
          share(r.given),
          orDash(r.otherwise, share),
          share(r.overall),
        ]),
      }}
    >
      <BarChart
        label={title}
        max={1}
        rows={rows.map((r) => ({
          id: r.id,
          label: r.label,
          bars: [
            {
              value: r.given,
              text: share(r.given),
              tone: compared ? 'tone-one' : 'tone-accent',
              tip: `${r.label}\n${t('abc.given')}: ${share(r.given)} (${String(r.count)})`,
            },
            ...(r.otherwise === null
              ? []
              : [
                  {
                    value: r.otherwise,
                    text: share(r.otherwise),
                    tone: 'tone-muted',
                    tip: `${r.label}\n${t('abc.otherwise')}: ${share(r.otherwise)}`,
                  },
                ]),
          ],
        }))}
      />
    </Figure>
  );
}

export function SpaceFigure({ abc, behavior }: Props) {
  const rows = contingencies(abc.episodes, behavior.id, 'consequence').flatMap((c) =>
    c.otherwise === null
      ? []
      : [
          {
            id: c.id,
            label: abc.consequences.get(c.id)?.label ?? '',
            x: c.otherwise,
            y: c.given,
            diff: c.given - c.otherwise,
          },
        ],
  );
  if (rows.length === 0) return null;
  const byDiff = [...rows].sort((a, b) => b.diff - a.diff);
  const best = byDiff[0];
  const title =
    best && best.diff >= 0.1
      ? t('abc.space.title', { item: best.label, name: behavior.name })
      : t('abc.space.title.none', { name: behavior.name });
  const named = new Set(
    [...rows]
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 4)
      .map((r) => r.id),
  );
  const points = (diff: number) => signed(diff * 100, 0);
  return (
    <Figure
      id={`abc-space|${behaviorKey(behavior.id)}`}
      title={title}
      text={best && best.diff > 0 ? t('abc.space.text', { diff: points(best.diff) }) : undefined}
      help={t('abc.space.help')}
      table={{
        columns: [
          t('abc.consequence'),
          t('abc.given'),
          t('abc.otherwise'),
          t('abc.space.difference'),
        ],
        rows: byDiff.map((r) => [r.label, share(r.y), share(r.x), points(r.diff)]),
      }}
    >
      <Scatter
        label={title}
        xAxis={t('abc.space.x')}
        yAxis={t('abc.space.y')}
        above={t('abc.space.above')}
        below={t('abc.space.below')}
        format={share}
        points={rows.map((r) => ({
          ...r,
          named: named.has(r.id),
          tip: `${r.label}\n${t('abc.given')}: ${share(r.y)}\n${t('abc.otherwise')}: ${share(r.x)}`,
        }))}
      />
    </Figure>
  );
}

export function FlowFigure({ abc }: { abc: AbcData }) {
  const complete = abc.episodes.filter((e) => e.antecedent && e.behavior && e.consequence);
  if (complete.length === 0) return null;
  const names = {
    antecedent: (id: Id) => abc.antecedents.get(id)?.label ?? '',
    behavior: (id: Id) => abc.behaviors.find((b) => b.id === id)?.name ?? '',
    consequence: (id: Id) => abc.consequences.get(id)?.label ?? '',
  };
  const counts = new Map<string, number>();
  for (const e of complete) {
    const key = [e.antecedent, e.behavior, e.consequence].join('\n');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const paths = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => {
      const [a = '', b = '', c = ''] = key.split('\n');
      return { a: names.antecedent(a), b: names.behavior(b), c: names.consequence(c), count };
    });
  const top = paths[0];
  const repeated = top && top.count > 1 ? top : null;
  const title = repeated ? t('abc.flow.title', { ...repeated }) : t('abc.flow.title.none');
  const nodes = (term: keyof Episode3) =>
    [...new Set(complete.map((e) => e[term] as Id))]
      .map((id) => ({
        id,
        label: names[term](id),
        count: complete.filter((e) => e[term] === id).length,
        color: term === 'behavior' ? abc.behaviors.find((x) => x.id === id)?.color : undefined,
      }))
      .sort((x, y) => y.count - x.count);
  const links = (from: keyof Episode3, to: keyof Episode3) =>
    flows(complete, from, to).map((f) => ({
      ...f,
      tip: t('abc.flow.tip', { from: names[from](f.from), to: names[to](f.to), count: f.count }),
    }));
  return (
    <Figure
      id="abc-flow"
      title={title}
      text={
        repeated
          ? t('abc.flow.text', { n: repeated.count, total: complete.length })
          : tn('abc.episodes', complete.length)
      }
      help={t('abc.flow.help')}
      table={{
        columns: [
          `${t('abc.antecedent')} / ${t('abc.behavior')} / ${t('abc.consequence')}`,
          t('abc.count'),
        ],
        rows: paths.map((p) => [`${p.a} / ${p.b} / ${p.c}`, String(p.count)]),
      }}
    >
      <Sankey
        label={title}
        heads={[t('abc.antecedent'), t('abc.behavior'), t('abc.consequence')]}
        columns={[nodes('antecedent'), nodes('behavior'), nodes('consequence')]}
        links={[links('antecedent', 'behavior'), links('behavior', 'consequence')]}
      />
    </Figure>
  );
}

export function ProfileFigure({ abc, behavior }: Props) {
  const own = abc.episodes.filter((e) => e.behavior === behavior.id);
  const profile = functionProfile(own, [...abc.consequences.values()]);
  const total = profile.reduce((n, p) => n + p.count, 0);
  if (total === 0) return null;
  const best = profile.filter((p) => p.fn).reduce((a, b) => (b.count > a.count ? b : a));
  const label = (fn: (typeof best)['fn']) => t(fn ? `abc.fn.${fn}` : 'abc.purpose.none');
  const title = best.count
    ? t('abc.profile.title', { name: behavior.name, fn: label(best.fn).toLowerCase() })
    : t('abc.profile.title.none', { name: behavior.name });
  return (
    <Figure
      id={`abc-profile|${behaviorKey(behavior.id)}`}
      title={title}
      text={t('abc.profile.text', { n: best.count, total })}
      help={t('abc.profile.help')}
      table={{
        columns: [t('abc.profile.function'), t('abc.count'), '%'],
        rows: profile.map((p) => [label(p.fn), String(p.count), share(p.share)]),
      }}
    >
      <BarChart
        label={title}
        max={1}
        rows={profile.map((p) => ({
          id: p.fn ?? 'none',
          label: label(p.fn),
          bars: [
            {
              value: p.share,
              text: share(p.share),
              tone: p.fn ? 'tone-accent' : 'tone-muted',
              tip: `${label(p.fn)}: ${String(p.count)}`,
            },
          ],
        }))}
      />
    </Figure>
  );
}
