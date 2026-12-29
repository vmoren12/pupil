import { useContext, useId, useMemo, useState, type ReactNode } from 'react';
import type { Dataset } from '../../analysis/dataset';
import type { Cell, SequenceTable } from '../../analysis/sequential';
import { max } from '../../analysis/stats';
import type { BehaviorCode } from '../../domain/types';
import { formatNumber, t, tn, type Key } from '../../i18n';
import { IconButton } from '../../ui/controls';
import { Figure, FigureContext } from '../../ui/charts/Figure';
import { StateDiagram, type Picked, type StateEdge } from '../../ui/charts/StateDiagram';
import { Icon } from '../../ui/Icon';
import { orDash, share, signed } from './format';
import { mapKey, type MapView } from './mapView';
import { activeCodes, pText, sequenceKey, SIGNIFICANT, type Props } from './sequence';

const TONES: Record<StateEdge['tone'], Key> = {
  one: 'sequence.more',
  two: 'sequence.lessThan',
  muted: 'sequence.notSignificant',
};
const toneOf = (cell: Cell): StateEdge['tone'] =>
  (cell.p ?? 1) >= SIGNIFICANT ? 'muted' : (cell.z ?? 0) > 0 ? 'one' : 'two';

interface Active {
  code: BehaviorCode;
  i: number;
}
interface Step {
  a: Active;
  b: Active;
  cell: Cell;
  probability: number;
}

/** Les transicions que han passat almenys un cop entre les conductes que es veuen. */
const stepsAmong = (active: Active[], table: SequenceTable): Step[] =>
  active.flatMap((a) =>
    active.flatMap((b) => {
      const cell = table.cells[a.i]?.[b.i];
      return cell?.observed && cell.probability !== null
        ? [{ a, b, cell, probability: cell.probability }]
        : [];
    }),
  );

function passes({ cell, probability }: Step, { kind, min }: MapView): boolean {
  const tone = toneOf(cell);
  if (probability * 100 < min) return false;
  if (kind === 'all') return true;
  if (kind === 'significant') return tone !== 'muted';
  return tone === (kind === 'more' ? 'one' : 'two');
}

export function DiagramFigure({ data, options, table, view }: Props & { view: MapView }) {
  const { report } = useContext(FigureContext);
  const [chosen, setChosen] = useState<Picked | null>(null);
  const [folded, setFolded] = useState(false);
  const active = useMemo(
    () => activeCodes(data, table).filter(({ code }) => !view.hidden.includes(code.id)),
    [data, table, view.hidden],
  );
  const steps = useMemo(() => stepsAmong(active, table), [active, table]);
  const links = useMemo(
    () => steps.map((s) => ({ from: s.a.i, to: s.b.i, weight: s.probability })),
    [steps],
  );
  // Una tria deixa de valer si la conducta s'amaga o la transició ja no hi és.
  const picked =
    chosen &&
    active.some(({ i }) => i === chosen.from) &&
    (chosen.to === undefined || steps.some((s) => s.a.i === chosen.from && s.b.i === chosen.to))
      ? chosen
      : null;
  // La transició triada es dibuixa encara que els filtres l'amaguin.
  const drawn = steps.filter(
    (s) => passes(s, view) || (s.a.i === picked?.from && s.b.i === picked.to),
  );
  const edges = drawn.map(({ a, b, cell, probability }): StateEdge => {
    const text = share(probability);
    return {
      from: a.i,
      to: b.i,
      weight: probability,
      text,
      tip: t('sequence.diagram.tip', {
        from: a.code.name,
        to: b.code.name,
        percent: text,
        count: cell.observed,
      }),
      tone: toneOf(cell),
    };
  });
  const uses = (i: number) => (table.rows[i] ?? 0) + (table.columns[i] ?? 0);
  const peak = max(active.map(({ i }) => uses(i))) ?? 1;
  const filtered = view.kind !== 'significant' || view.min > 0 || view.hidden.length > 0;
  const title = t(
    edges.length > 0
      ? 'sequence.diagram.title'
      : filtered
        ? 'sequence.diagram.title.filtered'
        : 'sequence.diagram.title.none',
  );
  const tones = (['one', 'two', 'muted'] as const).filter((x) => edges.some((e) => e.tone === x));
  const diagram = {
    label: title,
    nodes: active.map(({ code, i }) => ({
      id: i,
      short: code.abbreviation,
      name: code.name,
      color: code.color,
      size: uses(i) / peak,
    })),
    edges,
    links,
    layout: view.layout,
  };
  return (
    <Figure
      id={`seq-diagram|${sequenceKey(options)}|${mapKey(view)}`}
      title={title}
      text={t('sequence.diagram.text')}
      help={t('sequence.diagram.help')}
      legend={tones.map((tone) => ({ name: t(TONES[tone]), tone: `tone-${tone}` }))}
      table={{
        columns: [
          `${t('sequence.from')} / ${t('sequence.to')}`,
          t('sequence.show.probability'),
          t('sequence.show.observed'),
        ],
        rows: drawn.map((s) => [
          `${s.a.code.name} / ${s.b.code.name}`,
          share(s.probability),
          String(s.cell.observed),
        ]),
      }}
    >
      {report ? (
        <StateDiagram {...diagram} />
      ) : (
        <div className="map-layout" data-folded={folded}>
          <StateDiagram {...diagram} picked={picked} onPick={setChosen} note={t('map.note')} />
          <MapCard
            data={data}
            table={table}
            steps={steps}
            drawn={drawn}
            picked={picked}
            onPick={setChosen}
            folded={folded}
            onFold={setFolded}
          />
        </div>
      )}
    </Figure>
  );
}

const Dot = ({ color }: { color: string }) => (
  <span className="dot" style={{ backgroundColor: color }} />
);

/** Una fila que porta a una transició, amb la barra de la seva proporció. */
function StepRow({
  step,
  value,
  children,
  onPick,
}: {
  step: Step;
  value: number;
  children: ReactNode;
  onPick: (picked: Picked) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="map-row"
        onClick={() => {
          onPick({ from: step.a.i, to: step.b.i });
        }}
      >
        <span className="map-row-name">{children}</span>
        <span className="map-row-value">{share(value)}</span>
        <span className="map-bar" aria-hidden="true">
          <span
            className={`tone-${toneOf(step.cell)}`}
            style={{ width: `${String(value * 100)}%` }}
          />
        </span>
      </button>
    </li>
  );
}

interface DetailProps {
  data: Dataset;
  table: SequenceTable;
  steps: Step[];
  drawn: Step[];
  picked: Picked | null;
  onPick: (picked: Picked | null) => void;
}

/**
 * Fitxa del costat del mapa. La capçalera és sempre a la vista i el detall es desplaça a dins.
 * Plegada, continua dient què hi ha triat.
 */
function MapCard({
  folded,
  onFold,
  ...props
}: DetailProps & { folded: boolean; onFold: (folded: boolean) => void }) {
  const { data, picked, onPick } = props;
  const code = picked ? data.codes[picked.from] : undefined;
  const id = useId();
  return (
    <section className="map-card" aria-label={t('map.card')}>
      <header>
        <h3>
          {code && picked?.to === undefined && <Dot color={code.color} />}
          {code ? (picked?.to === undefined ? code.name : t('map.step')) : t('map.detail')}
        </h3>
        {picked && !folded && (
          <IconButton
            icon="close"
            label={t('map.clear')}
            onClick={() => {
              onPick(null);
            }}
          />
        )}
        <IconButton
          icon="expand_more"
          label={t(folded ? 'map.unfold' : 'map.fold')}
          aria-expanded={!folded}
          aria-controls={id}
          onClick={() => {
            onFold(!folded);
          }}
        />
      </header>
      {/* Amb la clau, cada tria nova comença per dalt. */}
      <div
        key={`${String(picked?.from)}-${String(picked?.to)}`}
        id={id}
        className="map-body"
        hidden={folded}
      >
        <MapDetail {...props} />
      </div>
    </section>
  );
}

/** El detall del que s'ha triat o, si no hi ha res, per on començar. */
function MapDetail({ data, table, steps, drawn, picked, onPick }: DetailProps) {
  const code = picked ? data.codes[picked.from] : undefined;

  if (!picked || !code) {
    const strongest = [...drawn].sort((x, y) => y.probability - x.probability).slice(0, 5);
    return (
      <>
        <p className="map-hint">
          <Icon name="touch_app" />
          <span>{t('map.hint')}</span>
        </p>
        {strongest.length > 0 && (
          <>
            <h4>{t('map.strongest')}</h4>
            <ul>
              {strongest.map((s) => (
                <StepRow
                  key={`${String(s.a.i)}-${String(s.b.i)}`}
                  step={s}
                  value={s.probability}
                  onPick={onPick}
                >
                  <span className="map-row-end">
                    <Dot color={s.a.code.color} />
                    {s.a.code.name}
                  </span>
                  <span className="map-row-end">
                    <Icon name="arrow_forward" />
                    <Dot color={s.b.code.color} />
                    {s.b.code.name}
                  </span>
                </StepRow>
              ))}
            </ul>
          </>
        )}
      </>
    );
  }

  const step = steps.find((s) => s.a.i === picked.from && s.b.i === picked.to);
  if (step) {
    const { a, b, cell, probability } = step;
    const facts: [string, string][] = [
      [t('sequence.show.observed'), String(cell.observed)],
      [t('sequence.show.expected'), formatNumber(cell.expected, 1)],
      [t('sequence.show.z'), orDash(cell.z, (v) => signed(v, 2))],
      ['p', pText(cell.p)],
      [t('sequence.show.q'), orDash(cell.q, (v) => signed(v, 2))],
    ];
    return (
      <>
        <div className="map-ends">
          {[a, b].map(({ code: end, i }, k) => (
            <button
              key={k}
              type="button"
              className="chip"
              onClick={() => {
                onPick({ from: i });
              }}
            >
              {k === 1 && <Icon name="arrow_forward" />}
              <Dot color={end.color} />
              {end.name}
            </button>
          ))}
        </div>
        <p>
          {t('map.step.text', {
            from: a.code.name,
            to: b.code.name,
            percent: share(probability),
            count: cell.observed,
            total: table.rows[a.i] ?? 0,
          })}
        </p>
        <p className="map-verdict">
          <span className={`legend-mark tone-${toneOf(cell)}`} />
          {t(TONES[toneOf(cell)])}
        </p>
        <dl className="map-facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {cell.expected < 5 && (
          <p className="message">
            <Icon name="warning" />
            <span>{t('map.step.sparse')}</span>
          </p>
        )}
      </>
    );
  }

  const [out, into] = [table.rows[picked.from] ?? 0, table.columns[picked.from] ?? 0];
  const after = steps
    .filter((s) => s.a.i === picked.from)
    .map((s) => ({ s, other: s.b, value: s.probability }));
  const before = steps
    .filter((s) => s.b.i === picked.from)
    .map((s) => ({ s, other: s.a, value: into ? s.cell.observed / into : 0 }));
  return (
    <>
      <p className="map-tags">
        <span className="tag">{t(`code.valence.${code.valence}`)}</span>
      </p>
      {code.definition && <p className="muted">{code.definition}</p>}
      {(
        [
          ['map.after', after, tn('map.after.count', out)],
          ['map.before', before, tn('map.before.count', into)],
        ] as const
      ).map(([heading, list, count]) => (
        <div key={heading}>
          <h4>{t(heading)}</h4>
          <p className="muted">{count}</p>
          <ul>
            {[...list]
              .sort((x, y) => y.value - x.value)
              .map(({ s, other, value }) => (
                <StepRow key={other.i} step={s} value={value} onPick={onPick}>
                  <Dot color={other.code.color} />
                  {other.code.name}
                </StepRow>
              ))}
          </ul>
        </div>
      ))}
    </>
  );
}
