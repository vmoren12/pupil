import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useCases, useProtocol, useStore } from '../../data/context';
import { defaultMethod } from '../../domain/methods';
import { duplicateProtocol, validateProtocol } from '../../domain/protocol';
import { isTemplate } from '../../domain/templates';
import type { BehaviorCode, Id, Protocol } from '../../domain/types';
import { t, tn } from '../../i18n';
import { dismissToast, showToast, trackSave } from '../../state/ui';
import { useDraft } from '../../state/useDraft';
import { LinkButton, Switch, TabPanel, Tabs, TextArea, TextField } from '../../ui/controls';
import {
  ConfirmDialog,
  Loading,
  Meta,
  NotFound,
  Page,
  SaveIndicator,
  Section,
} from '../../ui/layout';
import { Menu } from '../../ui/Menu';
import { METHOD_ICONS } from '../../ui/names';
import { downloadProtocolJson, downloadProtocolSheets } from '../files/downloads';
import { AbcTab } from './AbcTab';
import { codeHeaderId, CodesSection } from './CodesSection';
import { DetailsTab } from './DetailsTab';
import { IssuesPanel } from './IssuesPanel';
import { MethodParamsFields } from './MethodParamsFields';
import { MethodSelect } from './MethodSelect';
import { TemplateView } from './TemplateView';

type Tab = 'codes' | 'method' | 'details' | 'abc';

function ProtocolEditor({
  initial,
  version,
  usedBy,
}: {
  initial: Protocol;
  version: number;
  usedBy: number;
}) {
  const store = useStore();
  const navigate = useNavigate();
  const [draft, update] = useDraft('protocol', initial);
  const [tab, setTab] = useState<Tab>('codes');
  const [openCode, setOpenCode] = useState<Id | null>(null);
  const [deleting, setDeleting] = useState(false);
  const undoToast = useRef(0);
  const name = draft.name || t('protocol.untitled');
  const issues = validateProtocol(draft);

  // «Desfer» actua sobre aquest esborrany: fora de la pantalla ja no tindria efecte segur.
  useEffect(
    () => () => {
      dismissToast(undoToast.current);
    },
    [],
  );

  const removeCode = (code: BehaviorCode) => {
    const index = draft.codes.findIndex((c) => c.id === code.id);
    update((p) => ({ codes: p.codes.filter((c) => c.id !== code.id) }));
    setOpenCode(null);
    undoToast.current = showToast(t('code.deleted', { name: code.name || t('code.unnamed') }), {
      label: t('common.undo'),
      run: () => {
        update((p) => ({ codes: p.codes.toSpliced(index, 0, code) }));
      },
    });
  };

  const goToCode = (id: Id) => {
    flushSync(() => {
      setTab('codes');
      setOpenCode(id);
    });
    const header = document.getElementById(codeHeaderId(id));
    header?.scrollIntoView({ block: 'center' });
    header?.focus({ preventScroll: true });
  };

  const duplicate = async () => {
    const copy = duplicateProtocol(draft, t('protocol.duplicate.name', { name }));
    if (!(await trackSave(copy.id, () => store.protocols.save(copy)))) return;
    showToast(t('protocol.duplicated'));
    void navigate(`/protocols/${copy.id}`);
  };

  const remove = async () => {
    setDeleting(false);
    if (!(await trackSave(`${draft.id}-trash`, () => store.protocols.trash(draft.id)))) return;
    showToast(t('protocol.deleted'), {
      label: t('common.undo'),
      run: () => void trackSave(`${draft.id}-trash`, () => store.protocols.restore(draft.id)),
    });
    void navigate('/protocols', { replace: true });
  };

  return (
    <Page
      title={name}
      back={{ to: '/protocols', page: t('protocols.title') }}
      meta={
        <>
          <Meta icon={METHOD_ICONS[draft.method.id]}>{t(`method.${draft.method.id}`)}</Meta>
          <Meta icon="history">{t('protocol.version', { n: version })}</Meta>
          <SaveIndicator />
        </>
      }
      actions={
        <>
          <LinkButton to={`/provar/${draft.id}`} icon="visibility">
            {t('protocol.try')}
          </LinkButton>
          <LinkButton to={`/observar?protocol=${draft.id}`} variant="primary" icon="play_arrow">
            {t('protocol.observe')}
          </LinkButton>
          <Menu
            items={[
              { icon: 'content_copy', label: t('protocol.duplicate'), run: () => void duplicate() },
              {
                icon: 'table',
                label: t('export.protocol.xlsx'),
                run: () => {
                  downloadProtocolSheets(draft);
                },
              },
              {
                icon: 'download',
                label: t('export.protocol.json'),
                run: () => {
                  downloadProtocolJson(draft);
                },
              },
              {
                icon: 'delete',
                danger: true,
                label: t('protocol.delete'),
                run: () => {
                  setDeleting(true);
                },
              },
            ]}
          />
        </>
      }
    >
      <div className="with-aside">
        <div>
          <Tabs
            label={t('protocol.tabs')}
            value={tab}
            onChange={setTab}
            tabs={[
              {
                value: 'codes',
                label: t('protocol.tab.codes'),
                icon: 'checklist',
                badge: draft.codes.length,
              },
              { value: 'method', label: t('protocol.tab.method'), icon: 'timer' },
              { value: 'details', label: t('protocol.tab.details'), icon: 'tune' },
              { value: 'abc', label: t('protocol.tab.abc'), icon: 'account_tree' },
            ]}
          />
          <TabPanel tab={tab}>
            {tab === 'codes' && (
              <CodesSection
                protocol={draft}
                openId={openCode}
                onOpen={setOpenCode}
                onChange={update}
                onRemove={removeCode}
              />
            )}
            {tab === 'method' && (
              <>
                <Section title={t('protocol.section.general')} icon="edit_note">
                  <div className="form">
                    <TextField
                      label={t('protocol.name')}
                      value={draft.name}
                      onChange={(v) => {
                        update({ name: v });
                      }}
                    />
                    <TextArea
                      label={t('protocol.description')}
                      value={draft.description}
                      onChange={(description) => {
                        update({ description });
                      }}
                    />
                  </div>
                </Section>
                <Section title={t('protocol.method')} icon={METHOD_ICONS[draft.method.id]}>
                  <div className="form">
                    <MethodSelect
                      hideLabel
                      value={draft.method.id}
                      onChange={(id) => {
                        update({ method: defaultMethod(id) });
                      }}
                    />
                    <MethodParamsFields
                      key={draft.method.id}
                      method={draft.method}
                      onChange={(method) => {
                        update({ method });
                      }}
                    />
                  </div>
                </Section>
                <Section title={t('alerts.title')} icon="notifications_active">
                  <div className="row">
                    <Switch
                      icon="volume_up"
                      label={t('alerts.sound')}
                      checked={draft.alerts.sound}
                      onChange={(sound) => {
                        update((p) => ({ alerts: { ...p.alerts, sound } }));
                      }}
                    />
                    <Switch
                      icon="vibration"
                      label={t('alerts.vibration')}
                      checked={draft.alerts.vibration}
                      onChange={(vibration) => {
                        update((p) => ({ alerts: { ...p.alerts, vibration } }));
                      }}
                    />
                  </div>
                </Section>
              </>
            )}
            {tab === 'details' && <DetailsTab protocol={draft} onChange={update} />}
            {tab === 'abc' && <AbcTab protocol={draft} onChange={update} />}
          </TabPanel>
        </div>
        <IssuesPanel issues={issues} onSelect={goToCode} />
      </div>
      {deleting && (
        <ConfirmDialog
          title={t('protocol.delete.title', { name })}
          confirm={t('protocol.delete')}
          onConfirm={() => void remove()}
          onClose={() => {
            setDeleting(false);
          }}
        >
          <p>{t('protocol.delete.text')}</p>
          {usedBy > 0 && <p>{tn('protocol.delete.used', usedBy)}</p>}
        </ConfirmDialog>
      )}
    </Page>
  );
}

export function ProtocolPage() {
  const { id = '' } = useParams();
  const protocol = useProtocol(id);
  const cases = useCases();
  if (protocol === undefined || !cases) return <Loading />;
  if (protocol === null) return <NotFound />;
  if (isTemplate(id)) return <TemplateView key={id} protocol={protocol} />;
  return (
    <ProtocolEditor
      key={id}
      initial={protocol}
      version={protocol.version}
      usedBy={cases.filter((c) => c.protocolId === id).length}
    />
  );
}
