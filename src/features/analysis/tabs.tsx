import { useMemo, useState, type ReactNode } from 'react';
import { overlapping, type AgreementOptions } from '../../analysis/agreement';
import { isAbcEpisode } from '../../analysis/abc';
import { describe, mainMetric, metricsFor, methodOf, type Dataset } from '../../analysis/dataset';
import type { Direction } from '../../analysis/singleCase';
import type { SessionBundle } from '../../domain/session';
import type { BehaviorCode, CaseReport, Id } from '../../domain/types';
import { t } from '../../i18n';
import { sessionLabel } from '../sessions/title';
import { BufferedText } from '../../ui/BufferedText';
import { Button, Chips, NumberField, Segmented, Slider, Switch } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { EmptyState, Section } from '../../ui/layout';
import { Select } from '../../ui/Select';
import { AgreementFigure, ConfusionFigure, DEFAULT_AGREEMENT } from './agreement';
import {
  barMetrics,
  BarsFigure,
  ContextFigure,
  contextOptions,
  SummaryFigure,
} from './descriptive';
import { BandsFigure, EffectsFigure, EvolutionFigure, expected, PhasesFigure } from './evolution';
import {
  abcData,
  behaviorKey,
  ContingencyFigure,
  FlowFigure,
  ProfileFigure,
  proposeHypothesis,
  SpaceFigure,
} from './functional';
import { share } from './format';
import {
  hasGroupShare,
  observedSubjects,
  RatioFigure,
  RelationFigure,
  ShareFigure,
  SubjectsFigure,
} from './group';
import {
  activeCodes,
  ChainsFigure,
  DEFAULT_SEQUENCE,
  MatrixFigure,
  runSequence,
  SHOWN,
  StationaryFigure,
  type Shown,
} from './sequence';
import { DEFAULT_MAP, MAP_KINDS, MAP_LAYOUTS } from './mapView';
import { targetCode } from './target';
import { DiagramFigure } from './transitions';

const codeOptions = (codes: BehaviorCode[]) =>
  codes.map((c) => ({ value: c.id, label: c.name, color: c.color }));

const Figures = ({ pair = false, children }: { pair?: boolean; children: ReactNode }) => (
  <div className={pair ? 'figures figures-pair' : 'figures'}>{children}</div>
);

export function SummaryTab({ data, expert }: { data: Dataset; expert: boolean }) {
  const options = contextOptions(data);
  const [chosen, setChosen] = useState<string | null>(null);
  const variable = options.find((o) => o.value === chosen) ?? options[0];
  const metrics = barMetrics(data);
  return (
    <>
      <Figures pair={metrics.length > 1}>
        {metrics.map((m) => (
          <BarsFigure key={m} data={data} metric={m} />
        ))}
      </Figures>
      <Figures>
        <SummaryFigure data={data} expert={expert} />
      </Figures>
      {variable && (
        <>
          {options.length > 1 && (
            <div className="figure-controls">
              <Select
                label={t('context.variable')}
                value={variable.value}
                options={options}
                onChange={setChosen}
              />
            </div>
          )}
          <Figures>
            <ContextFigure data={data} variableId={variable.value} />
          </Figures>
        </>
      )}
    </>
  );
}

export function EvolutionTab({ data, expert }: { data: Dataset; expert: boolean }) {
  const [chosen, setChosen] = useState<Id | null>(null);
  const [metric, setMetric] = useState<string | null>(null);
  const [wanted, setWanted] = useState<Direction>('decrease');
  const code = data.codes.find((c) => c.id === chosen) ?? targetCode(data);
  if (!code) return null;
  const metrics = metricsFor(methodOf(data), code);
  const measure = metrics.find((m) => m === metric) ?? metrics[0] ?? 'count';
  const direction = code.valence === 'neutral' ? wanted : expected(code);
  const props = { data, code, metric: measure, direction };
  return (
    <>
      <div className="figure-controls">
        <Select
          label={t('analysis.code')}
          value={code.id}
          options={codeOptions(data.codes)}
          onChange={setChosen}
        />
        {metrics.length > 1 && (
          <Select
            label={t('analysis.metric')}
            value={measure}
            options={metrics.map((m) => ({ value: m, label: t(`metric.${m}`) }))}
            onChange={setMetric}
          />
        )}
        {code.valence === 'neutral' && (
          <Segmented
            label={t('evolution.direction')}
            value={wanted}
            onChange={setWanted}
            options={[
              { value: 'decrease', label: t('evolution.decrease'), icon: 'arrow_downward' },
              { value: 'increase', label: t('evolution.increase'), icon: 'arrow_upward' },
            ]}
          />
        )}
      </div>
      <Figures>
        <EvolutionFigure {...props} />
        {expert && <EffectsFigure {...props} />}
        {expert && <PhasesFigure {...props} />}
        <BandsFigure data={data} code={code} />
      </Figures>
    </>
  );
}

export function AbcTab({
  data,
  report,
  onReport,
}: {
  data: Dataset;
  report: CaseReport;
  onReport: (patch: Partial<CaseReport>) => void;
}) {
  const abc = useMemo(() => abcData(data), [data]);
  const [chosen, setChosen] = useState<string | null>(null);
  const behavior = abc.behaviors.find((b) => behaviorKey(b.id) === chosen) ?? abc.behaviors[0];
  if (!behavior || !data.bundles.some((b) => b.events.some(isAbcEpisode)))
    return <EmptyState icon="account_tree" title={t('abc.empty')} text={t('abc.empty.text')} />;
  const key = behaviorKey(behavior.id);
  const proposal = proposeHypothesis({ abc, behavior });
  const written = report.hypotheses[key];
  const setHypothesis = (text: string | undefined) => {
    const hypotheses = { ...report.hypotheses };
    if (text === undefined) Reflect.deleteProperty(hypotheses, key);
    else hypotheses[key] = text;
    onReport({ hypotheses });
  };
  return (
    <>
      <p className="note">
        <Icon name="warning" />
        <span>{t('abc.warning')}</span>
      </p>
      {abc.behaviors.length > 1 && (
        <div className="figure-controls">
          <Select
            label={t('analysis.code')}
            value={key}
            options={abc.behaviors.map((b) => ({
              value: behaviorKey(b.id),
              label: `${b.name} (${String(b.count)})`,
              ...(b.color && { color: b.color }),
            }))}
            onChange={setChosen}
          />
        </div>
      )}
      {proposal.text && (
        <Section
          title={t('abc.hypothesis')}
          icon="edit_note"
          actions={<span className="tag">{proposal.label}</span>}
        >
          <div className="form hypothesis">
            <BufferedText
              key={`${key}${written === undefined ? '' : '-propi'}`}
              multiline
              hideLabel
              label={t('abc.hypothesis')}
              hint={t('abc.hypothesis.hint')}
              value={written ?? proposal.text}
              delay={800}
              onCommit={(text) => {
                setHypothesis(text === proposal.text ? undefined : text);
              }}
            />
            {written !== undefined && (
              <div className="actions">
                <Button
                  icon="undo"
                  onClick={() => {
                    setHypothesis(undefined);
                  }}
                >
                  {t('abc.hypothesis.reset')}
                </Button>
              </div>
            )}
          </div>
        </Section>
      )}
      <Figures>
        <FlowFigure abc={abc} />
      </Figures>
      <Figures pair>
        <ContingencyFigure abc={abc} behavior={behavior} term="antecedent" />
        <ContingencyFigure abc={abc} behavior={behavior} term="consequence" />
        <ProfileFigure abc={abc} behavior={behavior} />
        <SpaceFigure abc={abc} behavior={behavior} />
      </Figures>
    </>
  );
}

const GAPS = [5, 10, 30, 60];

export function SequenceTab({ data }: { data: Dataset }) {
  const [options, setOptions] = useState(DEFAULT_SEQUENCE);
  const [shown, setShown] = useState<Shown>('z');
  const [map, setMap] = useState(DEFAULT_MAP);
  const table = useMemo(() => runSequence(data, options), [data, options]);
  const patch = (p: Partial<typeof options>) => {
    setOptions({ ...options, ...p });
  };
  const props = { data, options, table };
  const inMap = activeCodes(data, table).map(({ code }) => code);
  return (
    <>
      <div className="figure-controls">
        <Segmented
          label={t('sequence.lag')}
          value={options.lag}
          options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))}
          onChange={(lag) => {
            patch({ lag });
          }}
        />
        <Select
          label={t('sequence.gap')}
          value={String(options.maxGapMs ?? 0)}
          options={[
            { value: '0', label: t('sequence.gap.none') },
            ...GAPS.map((s) => ({ value: String(s * 1000), label: t('sequence.gap.s', { n: s }) })),
          ]}
          onChange={(v) => {
            patch({ maxGapMs: Number(v) || null });
          }}
        />
        <Select
          label={t('sequence.correction')}
          value={options.correction}
          options={[
            { value: 'bh', label: t('sequence.correction.bh') },
            { value: 'bonferroni', label: t('sequence.correction.bonferroni') },
          ]}
          onChange={(correction) => {
            patch({ correction });
          }}
        />
        <Select
          label={t('sequence.show')}
          value={shown}
          options={SHOWN.map((v) => ({ value: v, label: t(`sequence.show.${v}`) }))}
          onChange={setShown}
        />
        <Switch
          label={t('sequence.self')}
          checked={!options.excludeSelf}
          onChange={(on) => {
            patch({ excludeSelf: !on });
          }}
        />
      </div>
      {table.total === 0 ? (
        <EmptyState
          icon="conversion_path"
          title={t('sequence.empty')}
          text={t('sequence.empty.text')}
        />
      ) : (
        <>
          <Figures>
            <MatrixFigure {...props} shown={shown} />
          </Figures>
          <div className="figure-controls">
            <Segmented
              label={t('map.layout')}
              value={map.layout}
              options={MAP_LAYOUTS.map((v) => ({ value: v, label: t(`map.layout.${v}`) }))}
              onChange={(layout) => {
                setMap({ ...map, layout });
              }}
            />
            <Select
              label={t('map.kind')}
              value={map.kind}
              options={MAP_KINDS.map((v) => ({ value: v, label: t(`map.kind.${v}`) }))}
              onChange={(kind) => {
                setMap({ ...map, kind });
              }}
            />
            <Slider
              label={t('map.min')}
              value={map.min}
              max={60}
              step={5}
              text={share(map.min / 100)}
              onChange={(min) => {
                setMap({ ...map, min });
              }}
            />
            <Chips
              label={t('map.codes')}
              value={inMap.filter((c) => !map.hidden.includes(c.id)).map((c) => c.id)}
              options={codeOptions(inMap)}
              onChange={(visible) => {
                setMap({
                  ...map,
                  hidden: inMap.map((c) => c.id).filter((id) => !visible.includes(id)),
                });
              }}
            />
          </div>
          <Figures>
            <DiagramFigure {...props} view={map} />
          </Figures>
          <Figures pair>
            <ChainsFigure {...props} />
            <StationaryFigure {...props} />
          </Figures>
        </>
      )}
    </>
  );
}

export function AgreementTab({
  bundles,
  expert,
  onPair,
}: {
  /** Totes les sessions acabades del protocol, també les simultànies. */
  bundles: SessionBundle[];
  expert: boolean;
  onPair: (a: SessionBundle, b: SessionBundle, together: boolean) => void;
}) {
  const [options, setOptions] = useState<AgreementOptions>(DEFAULT_AGREEMENT);
  const [chosen, setChosen] = useState<[Id | null, Id | null]>([null, null]);
  const candidates = useMemo(() => {
    const marked = bundles.find((b) => b.session.simultaneousId !== null);
    const start = marked ?? bundles.find((b) => overlapping(b, bundles).length > 0);
    if (!start) return null;
    const partner = marked
      ? bundles.find(
          (b) => b !== marked && b.session.simultaneousId === marked.session.simultaneousId,
        )
      : overlapping(start, bundles)[0];
    return partner ? ([start, partner] as const) : null;
  }, [bundles]);
  if (bundles.length < 2)
    return (
      <EmptyState icon="handshake" title={t('agreement.empty')} text={t('agreement.empty.text')} />
    );
  const find = (id: Id | null) => bundles.find((b) => b.session.id === id);
  const a = find(chosen[0]) ?? candidates?.[0];
  const b = find(chosen[1]) ?? candidates?.[1];
  const together =
    a &&
    b &&
    a.session.simultaneousId !== null &&
    a.session.simultaneousId === b.session.simultaneousId;
  const names = bundles.map((x) => ({
    value: x.session.id,
    label: t('agreement.session', {
      date: sessionLabel(x.session),
      observer: x.session.observer || t('agreement.anonymous'),
    }),
  }));
  const seconds = (key: keyof AgreementOptions) => ({
    value: options[key] / 1000,
    unit: t('unit.s'),
    onChange: (v: number) => {
      setOptions({ ...options, [key]: v * 1000 });
    },
  });
  return (
    <>
      <div className="figure-controls pickers">
        <Select
          label={t('agreement.a')}
          value={a?.session.id ?? null}
          options={names.filter((n) => n.value !== b?.session.id)}
          onChange={(id) => {
            setChosen([id, b?.session.id ?? null]);
          }}
        />
        <Select
          label={t('agreement.b')}
          value={b?.session.id ?? null}
          options={names.filter((n) => n.value !== a?.session.id)}
          onChange={(id) => {
            setChosen([a?.session.id ?? null, id]);
          }}
        />
        {a && b && (
          <Button
            icon={together ? 'remove' : 'handshake'}
            onClick={() => {
              onPair(a, b, !together);
            }}
          >
            {t(together ? 'agreement.unmark' : 'agreement.mark')}
          </Button>
        )}
      </div>
      {together && (
        <p className="note">
          <Icon name="check_circle" />
          <span>{t('agreement.marked')}</span>
        </p>
      )}
      {!a || !b ? (
        <EmptyState
          icon="handshake"
          title={t('agreement.empty')}
          text={t('agreement.empty.text')}
        />
      ) : (
        <>
          {expert && a.events.length + b.events.length > 0 && (
            <div className="figure-controls">
              <NumberField
                label={t('agreement.tolerance')}
                min={0}
                max={30}
                {...seconds('toleranceMs')}
              />
              <NumberField label={t('agreement.bin')} min={1} max={300} {...seconds('binMs')} />
              <NumberField
                label={t('agreement.offset')}
                min={-600}
                max={600}
                {...seconds('offsetMs')}
              />
            </div>
          )}
          <Figures>
            <AgreementFigure a={a} b={b} options={options} expert={expert} />
            <ConfusionFigure a={a} b={b} options={options} />
          </Figures>
        </>
      )}
    </>
  );
}

export function GroupTab({ data, expert }: { data: Dataset; expert: boolean }) {
  const [chosen, setChosen] = useState<Id | null>(null);
  const [engaged, setEngaged] = useState<Id[]>(() =>
    data.codes.filter((c) => c.valence === 'alternative').map((c) => c.id),
  );
  const [pair, setPair] = useState<[Id | null, Id | null]>([null, null]);
  const code = data.codes.find((c) => c.id === chosen) ?? targetCode(data);
  const several = observedSubjects(data).length > 1;
  const shared = hasGroupShare(data);
  const counted = data.codes.filter((c) => describe(data, c).count !== null);
  const pick = (id: Id | null, fallback: BehaviorCode | undefined) =>
    counted.find((c) => c.id === id) ?? fallback;
  const a = pick(pair[0], counted.find((c) => c.valence === 'alternative') ?? counted[0]);
  const b = pick(
    pair[1],
    counted.find((c) => c.valence === 'problem' && c !== a) ?? counted.find((c) => c !== a),
  );
  if (!several && !shared && (!a || !b))
    return <EmptyState icon="groups" title={t('group.empty')} text={t('group.empty.text')} />;
  const measure = code && mainMetric(data, code);
  return (
    <>
      {shared && (
        <>
          <div className="figure-controls">
            <Chips
              label={t('group.share.codes')}
              value={engaged}
              options={codeOptions(data.codes)}
              onChange={setEngaged}
            />
          </div>
          <Figures>
            <ShareFigure data={data} codeIds={engaged} />
          </Figures>
        </>
      )}
      {several && code && measure && (
        <>
          <div className="figure-controls">
            <Select
              label={t('analysis.code')}
              value={code.id}
              options={codeOptions(data.codes)}
              onChange={setChosen}
            />
          </div>
          <Figures>
            <SubjectsFigure data={data} code={code} />
          </Figures>
        </>
      )}
      {a && b && (
        <Section title={t('ratio.heading')} icon="compare_arrows">
          <div className="figure-controls">
            <Select
              label={t('ratio.a')}
              value={a.id}
              options={codeOptions(counted.filter((c) => c !== b))}
              onChange={(id) => {
                setPair([id, b.id]);
              }}
            />
            <Select
              label={t('ratio.b')}
              value={b.id}
              options={codeOptions(counted.filter((c) => c !== a))}
              onChange={(id) => {
                setPair([a.id, id]);
              }}
            />
          </div>
          <div className="figures figures-inner">
            <RatioFigure data={data} a={a} b={b} />
            {expert && <RelationFigure data={data} a={a} b={b} />}
          </div>
        </Section>
      )}
    </>
  );
}
