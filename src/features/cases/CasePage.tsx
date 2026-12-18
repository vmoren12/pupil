import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  useCase,
  useCaseBundles,
  usePhases,
  useProtocols,
  useStore,
  useSubjects,
} from '../../data/context';
import { looksLikeRealName } from '../../domain/privacy';
import type { Case, Protocol } from '../../domain/types';
import { t, tn } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { useDraft } from '../../state/useDraft';
import { LinkButton, Segmented, TabPanel, Tabs, TextArea, TextField } from '../../ui/controls';
import {
  ConfirmDialog,
  EmptyState,
  Loading,
  Meta,
  NotFound,
  Page,
  SaveIndicator,
  Section,
} from '../../ui/layout';
import { Menu } from '../../ui/Menu';
import { UNIT_ICONS } from '../../ui/names';
import { ExportDialog } from '../files/ExportDialog';
import { SessionList } from '../sessions/SessionList';
import { PhasesSection } from './PhasesSection';
import { ProtocolSelect } from './ProtocolSelect';
import { SubjectsSection } from './SubjectsSection';
import { UNITS } from './units';

type Tab = 'sessions' | 'subjects' | 'phases' | 'general';

function CaseEditor({ initial, protocols }: { initial: Case; protocols: Protocol[] }) {
  const store = useStore();
  const navigate = useNavigate();
  const bundles = useCaseBundles(initial.id);
  const subjects = useSubjects(initial.id);
  const phases = usePhases(initial.id);
  const [draft, update] = useDraft('case', initial);
  const [tab, setTab] = useState<Tab>('sessions');
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = draft.name || t('case.untitled');
  const { protocolId } = draft;
  const protocol = protocols.find((p) => p.id === protocolId);

  const remove = async () => {
    setDeleting(false);
    if (!(await trackSave(`${draft.id}-trash`, () => store.cases.trash(draft.id)))) return;
    showToast(t('case.deleted'), {
      label: t('common.undo'),
      run: () => void trackSave(`${draft.id}-trash`, () => store.cases.restore(draft.id)),
    });
    void navigate('/casos', { replace: true });
  };
  const tools = bundles && bundles.length > 0 && (
    <>
      <LinkButton to={`/analisi?cas=${draft.id}`} icon="monitoring">
        {t('analysis.title')}
      </LinkButton>
      <LinkButton to={`/casos/${draft.id}/informe`} icon="description">
        {t('report.title')}
      </LinkButton>
    </>
  );
  const observe = (
    <LinkButton to={`/observar?cas=${draft.id}`} variant="primary" icon="play_arrow">
      {t('protocol.observe')}
    </LinkButton>
  );

  return (
    <Page
      title={name}
      back={{ to: '/casos', page: t('cases.title') }}
      meta={
        <>
          <Meta icon={UNIT_ICONS[draft.unit]}>{t(`unit.${draft.unit}`)}</Meta>
          {protocol && (
            <Meta icon="checklist">
              <Link to={`/protocols/${protocol.id}`}>
                {protocol.name || t('protocol.untitled')}
              </Link>
            </Meta>
          )}
          <SaveIndicator />
        </>
      }
      actions={
        <>
          {tools}
          {observe}
          <Menu
            items={[
              {
                icon: 'download',
                label: t('export.title'),
                run: () => {
                  setExporting(true);
                },
              },
              {
                icon: 'upload',
                label: t('importSessions.title'),
                run: () => void navigate(`/sessions/importar?cas=${draft.id}`),
              },
              {
                icon: 'delete',
                danger: true,
                label: t('case.delete'),
                run: () => {
                  setDeleting(true);
                },
              },
            ]}
          />
        </>
      }
    >
      <Tabs
        label={t('case.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          {
            value: 'sessions',
            label: t('sessions.title'),
            icon: 'timeline',
            badge: bundles?.length ?? 0,
          },
          {
            value: 'subjects',
            label: t('case.section.subjects'),
            icon: 'group',
            badge: subjects?.length ?? 0,
          },
          { value: 'phases', label: t('case.section.phases'), icon: 'flag' },
          { value: 'general', label: t('case.section.general'), icon: 'tune' },
        ]}
      />
      <TabPanel tab={tab}>
        {tab === 'sessions' &&
          (!bundles || !subjects ? (
            <Loading />
          ) : bundles.length === 0 ? (
            <EmptyState
              icon="timeline"
              title={t('case.sessions.empty')}
              text={t('case.sessions.empty.text')}
              action={observe}
            />
          ) : (
            <Section title={tn('cases.sessions', bundles.length)} flush>
              <SessionList bundles={bundles} subjects={subjects} />
            </Section>
          ))}
        {tab === 'subjects' && <SubjectsSection caseId={draft.id} unit={draft.unit} />}
        {tab === 'phases' && <PhasesSection caseId={draft.id} />}
        {tab === 'general' && (
          <Section title={t('case.section.general')} icon="tune">
            <div className="form">
              <TextField
                label={t('case.name')}
                value={draft.name}
                onChange={(v) => {
                  update({ name: v });
                }}
                warning={looksLikeRealName(draft.name) ? t('privacy.realName') : undefined}
              />
              <Segmented
                label={t('unit.label')}
                value={draft.unit}
                onChange={(unit) => {
                  update({ unit });
                }}
                options={UNITS.map((u) => ({
                  value: u,
                  label: t(`unit.${u}`),
                  icon: UNIT_ICONS[u],
                }))}
              />
              <TextArea
                label={t('case.objective')}
                hint={t('case.objective.hint')}
                value={draft.objective}
                onChange={(objective) => {
                  update({ objective });
                }}
              />
              <ProtocolSelect
                protocols={protocols}
                value={protocolId}
                onChange={(id) => {
                  update({ protocolId: id });
                }}
              />
              <TextArea
                label={t('case.notes')}
                value={draft.notes}
                onChange={(notes) => {
                  update({ notes });
                }}
              />
            </div>
          </Section>
        )}
      </TabPanel>
      {exporting && bundles && subjects && phases && (
        <ExportDialog
          source={{ case: draft, bundles, subjects, phases }}
          onClose={() => {
            setExporting(false);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t('case.delete.title', { name })}
          confirm={t('case.delete')}
          onConfirm={() => void remove()}
          onClose={() => {
            setDeleting(false);
          }}
        >
          <p>{t('case.delete.text')}</p>
        </ConfirmDialog>
      )}
    </Page>
  );
}

export function CasePage() {
  const { id = '' } = useParams();
  const entity = useCase(id);
  const protocols = useProtocols();
  if (entity === undefined || !protocols) return <Loading />;
  if (entity === null) return <NotFound />;
  return <CaseEditor key={id} initial={entity} protocols={protocols} />;
}
