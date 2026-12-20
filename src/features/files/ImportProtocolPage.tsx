import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCases, useProtocols, useStore } from '../../data/context';
import { createCase, createSubject, nextCaseName } from '../../domain/case';
import { duplicateProtocol } from '../../domain/protocol';
import type { Protocol } from '../../domain/types';
import { t, tn } from '../../i18n';
import { parseProtocol, type ParsedProtocol } from '../../io/parseProtocol';
import { readProtocolJson } from '../../io/protocolFile';
import { templateSheets } from '../../io/protocolSheets';
import { ReadError, readTables, type ReadProblem } from '../../io/readTables';
import { showToast, trackSave } from '../../state/ui';
import { copyText } from '../../ui/clipboard';
import { Button, Switch, TextField } from '../../ui/controls';
import { CodeTile, ConfirmDialog, Loading, Page, Section } from '../../ui/layout';
import { downloadSheets } from './downloads';
import { Failure, FileDrop } from './FileDrop';
import { ProblemList } from './ProblemList';

const ACCEPT = '.xlsx,.xls,.ods,.csv,.tsv,.txt,.json';
type Problem = ReadProblem | 'json' | 'newer' | 'noCodes';

async function read(files: File[]): Promise<ParsedProtocol | Problem> {
  const [first] = files;
  if (!first) return 'empty';
  if (/\.json$/i.test(first.name)) {
    const protocol = readProtocolJson(await first.text());
    if (protocol === 'invalid') return 'json';
    if (protocol === 'newer') return 'newer';
    return { protocol, subjects: [], problems: [] };
  }
  try {
    return parseProtocol(await readTables(files), first.name.replace(/\.[^.]+$/, '')) ?? 'noCodes';
  } catch (e) {
    if (e instanceof ReadError) return e.problem;
    throw e;
  }
}

/** Treu els codis descartats i tot el que només hi feia referència. */
function withoutCodes(protocol: Protocol, skipped: string[]): Protocol {
  const kept = (id: string | null) => id !== null && !skipped.includes(id);
  return {
    ...protocol,
    codes: protocol.codes
      .filter((c) => kept(c.id))
      .map((c) => ({
        ...c,
        replacementCodeId: kept(c.replacementCodeId) ? c.replacementCodeId : null,
      })),
    modifiers: protocol.modifiers
      .filter((m) => m.codeIds.length === 0 || m.codeIds.some(kept))
      .map((m) => ({ ...m, codeIds: m.codeIds.filter(kept) })),
  };
}

const AI_STEPS = [
  'importProtocol.ai.step1',
  'importProtocol.ai.step2',
  'importProtocol.ai.step3',
  'importProtocol.ai.step4',
] as const;

/** Explica com adaptar una graella pròpia amb una IA i en copia el prompt, sense mostrar-lo. */
function AiDialog({ onClose }: { onClose: () => void }) {
  const copy = async () => {
    if (await copyText(t('aiPrompt.text'))) {
      showToast(t('importProtocol.ai.copied'));
      onClose();
    } else showToast(t('importProtocol.ai.failed'));
  };
  return (
    <ConfirmDialog
      title={t('importProtocol.ai.title')}
      confirm={t('importProtocol.ai.copy')}
      cancel={t('common.close')}
      danger={false}
      onConfirm={() => void copy()}
      onClose={onClose}
    >
      <ol className="steps">
        {AI_STEPS.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ol>
      <p className="muted">{t('importProtocol.ai.note')}</p>
    </ConfirmDialog>
  );
}

function AiSection() {
  const [open, setOpen] = useState(false);
  return (
    <Section
      title={t('importProtocol.ai')}
      icon="description"
      actions={
        <Button
          icon="help"
          onClick={() => {
            setOpen(true);
          }}
        >
          {t('importProtocol.ai.open')}
        </Button>
      }
    >
      <p className="muted">{t('importProtocol.ai.text')}</p>
      {open && (
        <AiDialog
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </Section>
  );
}

export function ImportProtocolPage() {
  const store = useStore();
  const navigate = useNavigate();
  const protocols = useProtocols();
  const cases = useCases();
  const [parsed, setParsed] = useState<ParsedProtocol | null>(null);
  const [failure, setFailure] = useState<Problem | null>(null);
  const [name, setName] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [withCase, setWithCase] = useState(true);
  if (!protocols || !cases) return <Loading />;

  const open = async (files: File[]) => {
    setFailure(null);
    const result = await read(files);
    if (typeof result === 'string') {
      setFailure(result);
      return;
    }
    setSkipped([]);
    setParsed(result);
    setName(result.protocol.name || t('importProtocol.untitled'));
  };

  const save = async () => {
    if (!parsed) return;
    let protocol: Protocol = {
      ...withoutCodes(parsed.protocol, skipped),
      name: name.trim() || t('importProtocol.untitled'),
    };
    const { subjects } = parsed;
    const ok = await trackSave(protocol.id, async () => {
      // Els identificadors es conserven perquè dos dispositius parlin dels mateixos codis; si el
      // protocol ja hi és, encara que sigui a la paperera, se'n fa una còpia per no trepitjar-lo.
      const trashed = await store.trash.list();
      if ([...protocols, ...trashed].some((x) => x.id === protocol.id))
        protocol = duplicateProtocol(protocol, protocol.name);
      await store.protocols.save(protocol);
      if (subjects.length === 0 || !withCase) return;
      const theCase = createCase(
        nextCaseName(cases.map((c) => c.name)),
        subjects.length === 1 ? 'student' : 'group',
        protocol.id,
      );
      await store.createCase(
        theCase,
        subjects.map((s) => ({
          ...createSubject(theCase.id, s.code, s.role),
          course: s.course,
          group: s.group,
        })),
      );
    });
    if (!ok) return;
    showToast(t('importProtocol.saved'));
    void navigate(`/protocols/${protocol.id}`, { replace: true });
  };

  return (
    <Page title={t('importProtocol.title')} back={{ to: '/protocols', page: t('protocols.title') }}>
      {!parsed ? (
        <>
          <p className="lead">{t('importProtocol.text')}</p>
          <FileDrop accept={ACCEPT} multiple onFiles={(files) => void open(files)} />
          <Failure
            text={
              failure &&
              t(failure === 'noCodes' ? 'io.problem.noCodes' : `io.problem.file.${failure}`)
            }
          />
          <Section
            title={t('importProtocol.template')}
            icon="table"
            actions={
              <Button
                icon="download"
                onClick={() => {
                  downloadSheets(templateSheets(), 'pupil-plantilla-protocol');
                }}
              >
                {t('importProtocol.template.get')}
              </Button>
            }
          >
            <p className="muted">{t('importProtocol.template.text')}</p>
          </Section>
          <AiSection />
        </>
      ) : (
        <>
          <ProblemList problems={parsed.problems} />
          <div className="form panel">
            <TextField label={t('protocol.name')} value={name} onChange={setName} />
            {parsed.subjects.length > 0 && (
              <Switch
                icon="group"
                label={tn('importProtocol.subjects', parsed.subjects.length)}
                checked={withCase}
                onChange={setWithCase}
              />
            )}
          </div>
          <Section title={t('importProtocol.preview')} icon="checklist" flush>
            <ul className="definitions">
              {parsed.protocol.codes.map((c) => (
                <li key={c.id}>
                  <CodeTile code={c} />
                  <div>
                    <h3>{c.name}</h3>
                    <p>{c.definition || t('importProtocol.noDefinition')}</p>
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      aria-label={t('importProtocol.include', { name: c.name })}
                      checked={!skipped.includes(c.id)}
                      onChange={(e) => {
                        setSkipped(
                          e.target.checked
                            ? skipped.filter((id) => id !== c.id)
                            : [...skipped, c.id],
                        );
                      }}
                    />
                  </label>
                </li>
              ))}
            </ul>
          </Section>
          <div className="actions">
            <Button
              variant="primary"
              icon="check"
              disabled={skipped.length > 0 && skipped.length === parsed.protocol.codes.length}
              onClick={() => void save()}
            >
              {t('importProtocol.save')}
            </Button>
            <Button
              icon="undo"
              onClick={() => {
                setParsed(null);
              }}
            >
              {t('io.change')}
            </Button>
          </div>
        </>
      )}
    </Page>
  );
}
