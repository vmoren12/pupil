import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { contextValues, NO_FILTER, observedProtocols } from '../../analysis/dataset';
import {
  useAllSessions,
  useCaseBundles,
  useCases,
  usePhases,
  useStore,
  useSubjects,
} from '../../data/context';
import { newId } from '../../domain/id';
import { emptyReport, includes, toggleFigure } from '../../domain/report';
import type { SessionBundle } from '../../domain/session';
import type { Case, CaseReport, SessionFilter } from '../../domain/types';
import { t } from '../../i18n';
import { usePreferences } from '../../state/preferences';
import { showToast, trackSave } from '../../state/ui';
import { sessionLabel } from '../sessions/title';
import { FigureContext } from '../../ui/charts/Figure';
import { Button, LinkButton, Switch, TabPanel, Tabs } from '../../ui/controls';
import { EmptyState, Loading, Page } from '../../ui/layout';
import type { IconName } from '../../ui/Icon';
import { Select } from '../../ui/Select';
import { ExportDialog } from '../files/ExportDialog';
import { defaultFigures } from '../report/content';
import { datasetOf, type CaseData } from './registry';
import { AbcTab, AgreementTab, EvolutionTab, GroupTab, SequenceTab, SummaryTab } from './tabs';

const TABS = {
  summary: 'bar_chart',
  evolution: 'show_chart',
  abc: 'account_tree',
  sequence: 'conversion_path',
  agreement: 'handshake',
  group: 'groups',
} as const satisfies Record<string, IconName>;
type Tab = keyof typeof TABS;

const ALL = '*';
const SEPARATOR = '\n';

/** Filtres en una sola fila. Només hi surten els que tenen alguna cosa per triar. */
function Filters({
  source,
  filter,
  onChange,
}: {
  source: CaseData;
  filter: SessionFilter;
  onChange: (patch: Partial<SessionFilter>) => void;
}) {
  const finished = source.bundles.filter((b) => b.session.status !== 'running');
  const protocols = observedProtocols(finished);
  const protocolId = filter.protocolId ?? protocols[0]?.protocol.id ?? null;
  const own = finished.filter((b) => b.session.protocol.id === protocolId);
  const subjects = source.subjects.filter((s) =>
    own.some((b) => b.session.subjectIds.includes(s.id)),
  );
  const phases = source.phases.filter((p) => own.some((b) => b.session.phaseId === p.id));
  const contexts = new Map<string, { value: string; label: string; group: string }>();
  for (const { session } of own)
    for (const v of session.protocol.variables)
      for (const text of contextValues(session.variables[v.id])) {
        const value = `${v.id}${SEPARATOR}${text}`;
        const label = v.type === 'boolean' ? t(text === 'true' ? 'common.yes' : 'common.no') : text;
        contexts.set(value, { value, label, group: v.name });
      }
  return (
    <>
      {protocols.length > 1 && (
        <Select
          label={t('analysis.protocol')}
          value={protocolId}
          options={protocols.map(({ protocol: p, n }) => ({
            value: p.id,
            label: `${p.name || t('protocol.untitled')} (${String(n)})`,
          }))}
          onChange={(id) => {
            onChange({ ...NO_FILTER, protocolId: id });
          }}
        />
      )}
      {subjects.length > 1 && (
        <Select
          label={t('analysis.subject')}
          value={filter.subjectId ?? ALL}
          options={[
            { value: ALL, label: t('analysis.subject.all') },
            ...subjects.map((s) => ({
              value: s.id,
              label: s.code,
              description: t(`subject.role.${s.role}`),
            })),
          ]}
          onChange={(id) => {
            onChange({ subjectId: id === ALL ? null : id });
          }}
        />
      )}
      {phases.length > 0 && (
        <Select
          label={t('analysis.phase')}
          value={filter.phaseId ?? ALL}
          options={[
            { value: ALL, label: t('analysis.phase.all') },
            ...phases.map((p) => ({
              value: p.id,
              label: [p.label, p.name].filter(Boolean).join(', '),
            })),
          ]}
          onChange={(id) => {
            onChange({ phaseId: id === ALL ? null : id });
          }}
        />
      )}
      {contexts.size > 1 && (
        <Select
          label={t('analysis.context')}
          value={
            filter.context ? `${filter.context.variableId}${SEPARATOR}${filter.context.value}` : ALL
          }
          options={[{ value: ALL, label: t('analysis.context.all') }, ...contexts.values()]}
          onChange={(key) => {
            const [variableId = '', value = ''] = key.split(SEPARATOR);
            onChange({ context: key === ALL ? null : { variableId, value } });
          }}
        />
      )}
    </>
  );
}

function SessionChoice({
  bundles,
  used,
  excluded,
  onChange,
}: {
  bundles: SessionBundle[];
  used: number;
  excluded: string[];
  onChange: (excluded: string[]) => void;
}) {
  const duplicates = bundles.some((b) => b.session.simultaneousId !== null);
  return (
    <details className="session-choice">
      <summary>
        {t('analysis.sessions')}
        <span className="badge">{used}</span>
      </summary>
      <div className="checks">
        {bundles.map(({ session: s }) => (
          <label key={s.id} className="check">
            <input
              type="checkbox"
              checked={!excluded.includes(s.id)}
              onChange={(e) => {
                onChange(
                  e.target.checked ? excluded.filter((id) => id !== s.id) : [...excluded, s.id],
                );
              }}
            />
            <span>{[sessionLabel(s), s.observer].filter(Boolean).join(', ')}</span>
          </label>
        ))}
      </div>
      {duplicates && <p className="hint">{t('analysis.sessions.duplicates')}</p>}
    </details>
  );
}

function CaseAnalysis({ source, cases }: { source: CaseData; cases: Case[] }) {
  const store = useStore();
  const [params, setParams] = useSearchParams();
  const expert = usePreferences((s) => s.expert);
  const [filter, setFilter] = useState<SessionFilter>(NO_FILTER);
  const [exporting, setExporting] = useState(false);
  const data = useMemo(() => datasetOf(source, filter), [source, filter]);
  // Mentre no s'ha triat res, l'informe porta una tria automàtica i s'hi afegeix a partir d'aquí.
  const report = useMemo(() => {
    const saved = source.case.report ?? emptyReport();
    return saved.chosen ? saved : { ...saved, figures: defaultFigures(source) };
  }, [source]);
  const tabs = (Object.keys(TABS) as Tab[]).filter((x) => expert || x !== 'sequence');
  const tab = tabs.find((x) => x === params.get('vista')) ?? 'summary';
  const patch = (p: Partial<SessionFilter>) => {
    setFilter({ ...filter, ...p });
  };
  const saveReport = (next: CaseReport) =>
    trackSave(`${source.case.id}-informe`, () =>
      store.cases.save({ ...source.case, report: next }),
    );
  const finished = source.bundles
    .filter((b) => b.session.status !== 'running')
    .sort((a, b) => a.session.startedAt - b.session.startedAt);
  const protocolId = filter.protocolId ?? observedProtocols(finished)[0]?.protocol.id ?? null;
  // El protocol es desa sempre: si més endavant se'n fa servir un altre, la figura no canvia.
  const kept = { ...filter, protocolId };
  const own = finished.filter((b) => b.session.protocol.id === protocolId);
  const go = (key: string, value: string) => {
    setParams(
      (p) => {
        p.set(key, value);
        return p;
      },
      { replace: true },
    );
  };

  const pair = (a: SessionBundle, b: SessionBundle, together: boolean) => {
    const simultaneousId = together ? newId() : null;
    void trackSave(`${source.case.id}-simultanies`, async () => {
      await store.sessions.save({ ...a.session, simultaneousId });
      await store.sessions.save({ ...b.session, simultaneousId });
    });
  };
  const include = (id: string) => {
    const added = !includes(report, id, kept);
    void saveReport(toggleFigure(report, id, kept)).then((ok) => {
      if (ok) showToast(t(added ? 'figure.added' : 'figure.removed'));
    });
  };
  const included = report.figures.map((f) => f.id).filter((id) => includes(report, id, kept));

  return (
    <Page
      title={t('analysis.title')}
      actions={
        finished.length > 0 && (
          <>
            <Switch
              icon="tune"
              label={t('analysis.expert')}
              checked={expert}
              onChange={(value) => {
                usePreferences.setState({ expert: value });
              }}
            />
            <LinkButton to={`/casos/${source.case.id}/informe`} icon="description">
              {t('report.title')}
            </LinkButton>
            <Button
              icon="download"
              onClick={() => {
                setExporting(true);
              }}
            >
              {t('export.title')}
            </Button>
          </>
        )
      }
    >
      {exporting && (
        <ExportDialog
          source={source}
          onClose={() => {
            setExporting(false);
          }}
        />
      )}
      <div className="filters">
        <Select
          label={t('analysis.case')}
          value={source.case.id}
          options={cases.map((c) => ({ value: c.id, label: c.name || t('case.untitled') }))}
          onChange={(id) => {
            go('cas', id);
          }}
        />
        <Filters source={source} filter={filter} onChange={patch} />
      </div>
      {finished.length === 0 ? (
        <EmptyState
          icon="monitoring"
          title={t('analysis.empty')}
          text={t('analysis.empty.text')}
          action={
            <LinkButton to={`/observar?cas=${source.case.id}`} variant="primary" icon="play_arrow">
              {t('protocol.observe')}
            </LinkButton>
          }
        />
      ) : (
        <>
          <SessionChoice
            bundles={own}
            used={data.bundles.length}
            excluded={filter.excluded}
            onChange={(excluded) => {
              patch({ excluded });
            }}
          />
          <Tabs
            label={t('analysis.tabs')}
            value={tab}
            onChange={(value) => {
              go('vista', value);
            }}
            tabs={tabs.map((x) => ({ value: x, label: t(`analysis.tab.${x}`), icon: TABS[x] }))}
          />
          <TabPanel tab={tab}>
            <FigureContext.Provider
              value={{ report: false, tables: false, included, onInclude: include }}
            >
              {tab === 'agreement' ? (
                <AgreementTab bundles={own} expert={expert} onPair={pair} />
              ) : data.bundles.length === 0 ? (
                <EmptyState
                  icon="filter_alt"
                  title={t('analysis.noMatch')}
                  text={t('analysis.noMatch.text')}
                  action={
                    <Button
                      onClick={() => {
                        setFilter(NO_FILTER);
                      }}
                    >
                      {t('analysis.clear')}
                    </Button>
                  }
                />
              ) : (
                <>
                  {tab === 'summary' && <SummaryTab data={data} expert={expert} />}
                  {tab === 'evolution' && <EvolutionTab data={data} expert={expert} />}
                  {tab === 'abc' && (
                    <AbcTab
                      data={data}
                      report={report}
                      onReport={(p) =>
                        void saveReport({ ...(source.case.report ?? emptyReport()), ...p })
                      }
                    />
                  )}
                  {tab === 'sequence' && <SequenceTab data={data} />}
                  {tab === 'group' && <GroupTab key={protocolId} data={data} expert={expert} />}
                </>
              )}
            </FigureContext.Provider>
          </TabPanel>
          <p className="after">
            <Link to="/ajuda/metode">{t('analysis.method')}</Link>
          </p>
        </>
      )}
    </Page>
  );
}

/** Cas, sessions, subjectes i fases alhora; undefined mentre es carreguen. */
export function useCaseData(theCase: Case): CaseData | undefined {
  const bundles = useCaseBundles(theCase.id);
  const subjects = useSubjects(theCase.id);
  const phases = usePhases(theCase.id);
  return useMemo(
    () =>
      bundles && subjects && phases ? { case: theCase, bundles, subjects, phases } : undefined,
    [theCase, bundles, subjects, phases],
  );
}

function Loader({ chosen, cases }: { chosen: Case; cases: Case[] }) {
  const source = useCaseData(chosen);
  return source ? <CaseAnalysis source={source} cases={cases} /> : <Loading />;
}

export function AnalysisPage() {
  const cases = useCases();
  const sessions = useAllSessions();
  const [params] = useSearchParams();
  if (!cases || !sessions) return <Loading />;
  const last = (c: Case) =>
    Math.max(0, ...sessions.filter((s) => s.caseId === c.id).map((s) => s.startedAt));
  const ranked = [...cases].sort((a, b) => last(b) - last(a));
  const chosen = cases.find((c) => c.id === params.get('cas')) ?? ranked[0];
  if (!chosen)
    return (
      <Page title={t('analysis.title')}>
        <EmptyState
          icon="monitoring"
          title={t('analysis.empty')}
          text={t('analysis.empty.text')}
          action={
            <LinkButton to="/observar" variant="primary" icon="play_arrow">
              {t('prepare.title')}
            </LinkButton>
          }
        />
      </Page>
    );
  return <Loader key={chosen.id} chosen={chosen} cases={ranked} />;
}
