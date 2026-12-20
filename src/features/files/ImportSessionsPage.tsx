import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAllPhases, useAllSubjects, useCases, useProtocols, useStore } from '../../data/context';
import { createCase, createSubject, nextCaseName, nextRole } from '../../domain/case';
import { looksLikeRealName } from '../../domain/privacy';
import { createCode, createProtocol } from '../../domain/protocol';
import { modeOf } from '../../domain/session';
import type { Id, Protocol, Subject } from '../../domain/types';
import { t, tn } from '../../i18n';
import {
  buildSessions,
  FIELDS,
  fileCodes,
  groupSessions,
  guessMapping,
  matchCode,
  readRows,
  REQUIRED,
  type Field,
  type Mapping,
} from '../../io/importSessions';
import { ReadError, readTables, type ReadProblem } from '../../io/readTables';
import { key, type TextTable } from '../../io/table';
import { now } from '../../state/clock';
import { usePreferences } from '../../state/preferences';
import { showToast, trackSave } from '../../state/ui';
import { Button } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Loading, Page, Section } from '../../ui/layout';
import { METHOD_ICONS } from '../../ui/names';
import { Select } from '../../ui/Select';
import { Failure, FileDrop } from './FileDrop';
import { ProblemList } from './ProblemList';
import { RestoreButton } from './RestoreButton';

const NEW = '*';
const NONE = '-';

function protocolFromFile(rows: ReturnType<typeof fileCodes>, name: string): Protocol {
  const protocol = createProtocol(name, 'mixed');
  for (const { name: code, state } of rows)
    protocol.codes.push({
      ...createCode(code, protocol.codes, 'mixed'),
      kind: state ? 'state' : 'point',
      valence: 'neutral',
    });
  return protocol;
}

export function ImportSessionsPage() {
  const store = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const cases = useCases();
  const protocols = useProtocols();
  const allSubjects = useAllSubjects();
  const allPhases = useAllPhases();
  const observer = usePreferences((s) => s.observer);
  const [file, setFile] = useState('');
  const [tables, setTables] = useState<TextTable[]>([]);
  const [sheet, setSheet] = useState(0);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [failure, setFailure] = useState<ReadProblem | null>(null);
  const [caseId, setCaseId] = useState(params.get('cas') ?? NEW);
  const [protocolId, setProtocolId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});

  const table = tables[sheet];
  const ready = mapping !== null && REQUIRED.every((f) => mapping[f] !== null);
  const { rows, problems } = useMemo(
    () => (table && mapping && ready ? readRows(table, mapping) : { rows: [], problems: [] }),
    [table, mapping, ready],
  );
  const codes = useMemo(() => fileCodes(rows), [rows]);
  if (!cases || !protocols || !allSubjects || !allPhases) return <Loading />;

  const usable = protocols.filter((p) => modeOf(p.method.id) === 'continuous');
  const theCase = cases.find((c) => c.id === caseId);
  const wanted = protocolId ?? theCase?.protocolId ?? NEW;
  const protocol = usable.find((p) => p.id === wanted);
  const codeOf = (name: string): Id | null => {
    if (!protocol) return null;
    const own = chosen[name];
    if (own !== undefined) return own === NONE ? null : own;
    return matchCode(name, protocol.codes)?.id ?? null;
  };
  const counted = protocol ? rows.filter((r) => codeOf(r.code) !== null) : rows;
  const names = [...new Set(rows.map((r) => r.subject).filter(Boolean))];

  const pickSheet = (list: TextTable[], at: number) => {
    setSheet(at);
    setMapping(guessMapping(list[at]?.rows[0] ?? []));
  };
  const open = async (files: File[]) => {
    setFailure(null);
    try {
      const list = (await readTables(files)).filter((x) => x.rows.length > 1);
      if (list.length === 0) throw new ReadError('empty');
      setTables(list);
      setFile((files[0]?.name ?? '').replace(/\.[^.]+$/, ''));
      // El full que s'assembla més a una taula de registres.
      const score = (x: TextTable) =>
        Object.values(guessMapping(x.rows[0] ?? [])).filter((v) => v !== null).length;
      const best = list.reduce((a, b) => (score(b) > score(a) ? b : a));
      pickSheet(list, list.indexOf(best));
    } catch (e) {
      if (!(e instanceof ReadError)) throw e;
      setFailure(e.problem);
    }
  };

  const save = async () => {
    const used = protocol ?? protocolFromFile(codes, file);
    const target =
      theCase ??
      createCase(
        nextCaseName(cases.map((c) => c.name)),
        names.length > 1 ? 'group' : 'student',
        used.id,
      );
    const subjects: Subject[] = allSubjects.filter((s) => s.caseId === target.id);
    const added: Subject[] = [];
    for (const code of names.length > 0 ? names : subjects.length > 0 ? [] : ['A01']) {
      if ([...subjects, ...added].some((s) => key(s.code) === key(code))) continue;
      added.push(createSubject(target.id, code, nextRole(target.unit, [...subjects, ...added])));
    }
    const bundles = buildSessions(rows, {
      caseId: target.id,
      protocol: used,
      subjects: [...subjects, ...added],
      phases: allPhases.filter((p) => p.caseId === target.id),
      codes: new Map(
        codes.map(({ name }) => [
          name,
          protocol ? codeOf(name) : (matchCode(name, used.codes)?.id ?? null),
        ]),
      ),
      observer,
      now: now(),
    });
    const ok = await trackSave('importar-sessions', () =>
      store.backup.write(
        {
          cases: theCase ? [] : [target],
          protocols: protocol ? [] : [used],
          subjects: added,
          sessions: bundles.map((b) => b.session),
          events: bundles.flatMap((b) => b.events),
        },
        'merge',
      ),
    );
    if (!ok) return;
    showToast(t('importSessions.saved'));
    void navigate(`/casos/${target.id}`, { replace: true });
  };

  return (
    <Page title={t('importSessions.title')} back={{ to: '/sessions', page: t('sessions.title') }}>
      {!table || !mapping ? (
        <>
          <p className="lead">{t('importSessions.text')}</p>
          <FileDrop accept=".xlsx,.xls,.ods,.csv,.tsv,.txt" onFiles={(f) => void open(f)} />
          <Failure text={failure && t(`io.problem.file.${failure}`)} />
          <Section
            title={t('importCase.pupil')}
            icon="compare_arrows"
            actions={
              <RestoreButton
                label={t('importCase.pupil.open')}
                target={params.get('cas') ?? undefined}
              />
            }
          >
            <p className="muted">{t('importCase.pupil.text')}</p>
          </Section>
        </>
      ) : (
        <>
          <Section title={t('importSessions.columns')} icon="table">
            <div className="mapping">
              {tables.length > 1 && (
                <Select
                  label={t('importSessions.sheet')}
                  value={String(sheet)}
                  options={tables.map((x, i) => ({ value: String(i), label: x.name }))}
                  onChange={(v) => {
                    pickSheet(tables, Number(v));
                  }}
                />
              )}
              {FIELDS.map((field: Field) => (
                <Select
                  key={field}
                  label={t(`importSessions.column.${field}`)}
                  value={mapping[field] === null ? NONE : String(mapping[field])}
                  options={[
                    ...(REQUIRED.includes(field) && mapping[field] !== null
                      ? []
                      : [{ value: NONE, label: t('importSessions.column.none') }]),
                    ...(table.rows[0] ?? []).flatMap((h, i) =>
                      h
                        ? [{ value: String(i), label: h, description: table.rows[1]?.[i] ?? '' }]
                        : [],
                    ),
                  ]}
                  onChange={(v) => {
                    setMapping({ ...mapping, [field]: v === NONE ? null : Number(v) });
                  }}
                />
              ))}
            </div>
            {!ready && (
              <p className="message">
                <Icon name="warning" />
                <span>{t('importSessions.column.missing')}</span>
              </p>
            )}
            <p className="hint">{t('importSessions.units')}</p>
          </Section>
          {ready && (
            <>
              <ProblemList problems={problems} />
              <Section title={t('importSessions.target')} icon="folder_open">
                <div className="mapping">
                  <Select
                    label={t('importSessions.case')}
                    value={theCase ? theCase.id : NEW}
                    options={[
                      { value: NEW, label: t('importSessions.case.new') },
                      ...cases.map((c) => ({ value: c.id, label: c.name || t('case.untitled') })),
                    ]}
                    onChange={setCaseId}
                  />
                  <Select
                    label={t('importSessions.protocol')}
                    value={protocol ? protocol.id : NEW}
                    options={[
                      { value: NEW, label: t('importSessions.protocol.new') },
                      ...usable.map((p) => ({
                        value: p.id,
                        label: p.name || t('protocol.untitled'),
                        icon: METHOD_ICONS[p.method.id],
                      })),
                    ]}
                    onChange={(id) => {
                      setProtocolId(id);
                      setChosen({});
                    }}
                  />
                </div>
                {names.some(looksLikeRealName) && (
                  <p className="message">
                    <Icon name="warning" />
                    <span>{t('privacy.realName')}</span>
                  </p>
                )}
              </Section>
              {protocol && (
                <Section title={t('importSessions.codes')} icon="checklist">
                  <p className="muted">{t('importSessions.codes.text')}</p>
                  <div className="mapping">
                    {codes.map(({ name }) => (
                      <Select
                        key={name}
                        label={name}
                        value={codeOf(name) ?? NONE}
                        options={[
                          { value: NONE, label: t('importSessions.codes.skip') },
                          ...protocol.codes.map((c) => ({
                            value: c.id,
                            label: c.name,
                            color: c.color,
                          })),
                        ]}
                        onChange={(id) => {
                          setChosen({ ...chosen, [name]: id });
                        }}
                      />
                    ))}
                  </div>
                </Section>
              )}
              <p className="after">
                {t('importSessions.found', {
                  sessions: tn('cases.sessions', groupSessions(counted).length),
                  events: tn('importSessions.events', counted.length),
                })}{' '}
                <span className="muted">{t('importSessions.length')}</span>
              </p>
            </>
          )}
          <div className="actions">
            <Button
              variant="primary"
              icon="check"
              disabled={!ready || counted.length === 0}
              onClick={() => void save()}
            >
              {t('importSessions.save')}
            </Button>
            <Button
              icon="undo"
              onClick={() => {
                setTables([]);
                setMapping(null);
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
