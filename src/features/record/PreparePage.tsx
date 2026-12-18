import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { requestPersistence } from '../../app/browser';
import {
  useAllPhases,
  useAllSessions,
  useAllSubjects,
  useCases,
  useProtocols,
  useStore,
} from '../../data/context';
import {
  createCase,
  createSubject,
  currentPhase,
  nextCaseName,
  nextRole,
  nextSubjectCode,
  todayLocal,
} from '../../domain/case';
import { looksLikeRealName } from '../../domain/privacy';
import { validateProtocol } from '../../domain/protocol';
import { createSession } from '../../domain/session';
import type {
  Case,
  CaseUnit,
  Id,
  Phase,
  Protocol,
  Session,
  Subject,
  VariableValue,
} from '../../domain/types';
import { t, tn } from '../../i18n';
import { unlockAudio } from '../../state/alerts';
import { now } from '../../state/clock';
import { usePreferences } from '../../state/preferences';
import { trackSave } from '../../state/ui';
import { Button, Chips, NumberField, Segmented, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { RunningNote } from '../sessions/RunningNote';
import { CodeTile, Loading, Meta, Page, Section } from '../../ui/layout';
import { METHOD_ICONS, UNIT_ICONS } from '../../ui/names';
import { Select } from '../../ui/Select';
import { ProtocolSelect } from '../cases/ProtocolSelect';
import { usualSubjects } from './finish';
import { VariableField } from './VariableField';

const NEW = '';
const NO_PHASE = '';
const MAX_SUBJECTS = 35;

interface Data {
  protocols: Protocol[];
  cases: Case[];
  subjects: Subject[];
  phases: Phase[];
  sessions: Session[];
}

const unitFor = (count: number): CaseUnit =>
  count === 0 ? 'class' : count === 1 ? 'student' : 'group';

const pad = (n: number) => String(n).padStart(2, '0');
const timeOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function PrepareForm({ data }: { data: Data }) {
  const store = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const savedObserver = usePreferences((s) => s.observer);
  const { protocols, cases, sessions } = data;

  const newest = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const [caseId, setCaseId] = useState<Id>(() => {
    const asked = params.get('cas');
    return cases.some((c) => c.id === asked) ? (asked ?? NEW) : NEW;
  });
  const protocolOf = (id: Id) => cases.find((c) => c.id === id)?.protocolId ?? null;
  const [protocolId, setProtocolId] = useState<Id | null>(
    () => params.get('protocol') ?? protocolOf(caseId),
  );
  const protocol = protocols.find((p) => p.id === protocolId);

  const [name, setName] = useState(() => nextCaseName(cases.map((c) => c.name)));
  /** null mentre no es toca: se segueix el nombre habitual del mètode. */
  const [count, setCount] = useState<number | null>(null);
  const needed = protocol ? usualSubjects(protocol.method.id) : 1;
  const fewest = needed > 1 ? 2 : 1;
  const size = needed === 0 ? 0 : Math.max(count ?? needed, fewest);

  const members = data.subjects.filter((s) => s.caseId === caseId);
  /** null mentre no es toca: si el mètode segueix un sol alumne, es proposa el focal. */
  const [chosen, setChosen] = useState<Id[] | null>(null);
  const focal = members.find((s) => s.role === 'focal');
  const present = members.filter((s) =>
    chosen ? chosen.includes(s.id) : needed !== 1 || !focal || s === focal,
  );

  const phases = data.phases.filter((p) => p.caseId === caseId);
  const [phaseChoice, setPhaseChoice] = useState<Id | null>(null);
  const phaseId = phaseChoice ?? currentPhase(phases, todayLocal())?.id ?? NO_PHASE;

  const [observer, setObserver] = useState(savedObserver);
  const [answers, setAnswers] = useState<Record<Id, VariableValue>>({});
  // Les variables s'omplen amb els valors de l'última sessió del cas, comparant-les pel nom.
  const previous = newest.find((s) => s.caseId === caseId);
  const remembered = (variableName: string): VariableValue => {
    const old = previous?.protocol.variables.find((v) => v.name === variableName);
    return (old && previous?.variables[old.id]) ?? null;
  };
  const variables = protocol?.variables.filter((v) => v.scope === 'session') ?? [];
  const valueOf = (id: Id, variableName: string) =>
    id in answers ? (answers[id] ?? null) : remembered(variableName);

  const [when, setWhen] = useState<'now' | 'past'>('now');
  const [day, setDay] = useState(todayLocal);
  const [hour, setHour] = useState(() => timeOf(new Date()));
  const [minutes, setMinutes] = useState(20);
  const [submitted, setSubmitted] = useState(false);

  const errors = protocol ? validateProtocol(protocol).filter((i) => i.level === 'error') : [];
  const missing = (id: Id, variableName: string) => {
    const value = valueOf(id, variableName);
    return value === null || value === '' || (Array.isArray(value) && value.length === 0);
  };
  const incomplete = variables.some((v) => v.required && missing(v.id, v.name));
  const observed = caseId === NEW ? size : present.length;
  const fewSubjects = needed > 1 ? observed < 2 : members.length > 0 && observed === 0;
  const startedAt = Date.parse(`${day}T${hour}`);
  const badDate = when === 'past' && !(startedAt < now());

  const start = async () => {
    setSubmitted(true);
    if (!protocol || errors.length > 0 || incomplete || fewSubjects || badDate) return;
    if (caseId === NEW && !name.trim()) return;
    unlockAudio();

    let target = caseId;
    let subjectIds = present.map((s) => s.id);
    let fresh: { entity: Case; subjects: Subject[] } | null = null;
    if (caseId === NEW) {
      const entity = createCase(name, unitFor(size), protocol.id);
      const codes = data.subjects.map((s) => s.code);
      const subjects: Subject[] = [];
      for (let i = 0; i < size; i++) {
        const code = nextSubjectCode([...codes, ...subjects.map((s) => s.code)]);
        const role =
          protocol.method.id === 'comparison' && i > 0
            ? 'comparison'
            : protocol.method.id === 'comparison'
              ? 'focal'
              : nextRole(entity.unit, subjects);
        subjects.push(createSubject(entity.id, code, role));
      }
      fresh = { entity, subjects };
      target = entity.id;
      subjectIds = subjects.map((s) => s.id);
    }
    const at = now();
    const past = when === 'past';
    const session = createSession(
      protocol,
      {
        caseId: target,
        phaseId: caseId === NEW ? null : phaseId || null,
        observer: observer.trim(),
        subjectIds,
        variables: Object.fromEntries(variables.map((v) => [v.id, valueOf(v.id, v.name)])),
        ...(past
          ? {
              origin: 'retrospective' as const,
              startedAt,
              endedAt: startedAt + minutes * 60_000,
              effectiveMs: minutes * 60_000,
              status: 'closed' as const,
            }
          : {}),
      },
      at,
    );
    if (!(await trackSave(session.id, () => store.sessions.start(session, fresh)))) return;
    usePreferences.setState({ observer: observer.trim() });
    void requestPersistence();
    void navigate(past ? `/sessions/${session.id}` : `/registre/${session.id}`);
  };

  const running = newest.find((s) => s.status === 'running');
  return (
    <form
      className="prepare"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      {running && <RunningNote session={running} />}
      <div>
        <Section title={t('prepare.what')} icon="checklist">
          <div className="form">
            <ProtocolSelect
              optional={false}
              protocols={protocols}
              value={protocolId}
              onChange={(id) => {
                setProtocolId(id);
                setAnswers({});
              }}
            />
            {submitted && !protocol && (
              <p className="message message-error" role="alert">
                <Icon name="error" />
                {t('prepare.protocol.required')}
              </p>
            )}
            {protocol && (
              <div className="protocol-peek">
                <p className="muted">
                  <Icon name={METHOD_ICONS[protocol.method.id]} />
                  {t(`method.${protocol.method.id}.what`)}
                </p>
                <div className="code-strip">
                  {protocol.codes.map((c) => (
                    <span key={c.id} title={c.name}>
                      <CodeTile code={c} />
                    </span>
                  ))}
                </div>
              </div>
            )}
            {errors.length > 0 && protocol && (
              <p className="message message-error" role="alert">
                <Icon name="error" />
                <span>
                  {t('prepare.protocol.broken')}{' '}
                  <Link to={`/protocols/${protocol.id}`}>{t('case.protocol.open')}</Link>
                </span>
              </p>
            )}
          </div>
        </Section>

        <Section title={t('prepare.who')} icon="group">
          <div className="form">
            <Select
              label={t('prepare.case')}
              value={caseId}
              options={[
                { value: NEW, label: t('prepare.case.new'), icon: 'add' },
                ...cases.map((c) => ({
                  value: c.id,
                  label: c.name || t('case.untitled'),
                  icon: UNIT_ICONS[c.unit],
                  description: tn(
                    'cases.sessions',
                    sessions.filter((s) => s.caseId === c.id).length,
                  ),
                  group: t('cases.title'),
                })),
              ]}
              onChange={(id) => {
                setCaseId(id);
                setChosen(null);
                setPhaseChoice(null);
                setProtocolId((current) => current ?? protocolOf(id));
              }}
            />
            {caseId === NEW ? (
              <div className="row">
                <TextField
                  label={t('case.name')}
                  value={name}
                  onChange={setName}
                  warning={looksLikeRealName(name) ? t('privacy.realName') : undefined}
                  error={submitted && !name.trim() ? t('case.name.required') : undefined}
                />
                {needed > 0 && (
                  <NumberField
                    label={t('prepare.count')}
                    min={fewest}
                    max={MAX_SUBJECTS}
                    value={size}
                    onChange={setCount}
                  />
                )}
              </div>
            ) : (
              <>
                {members.length > 1 && (
                  <Chips
                    label={t('prepare.present')}
                    value={present.map((s) => s.id)}
                    options={members.map((s) => ({ value: s.id, label: s.code }))}
                    onChange={setChosen}
                  />
                )}
                {phases.length > 0 && (
                  <Select
                    label={t('prepare.phase')}
                    value={phaseId}
                    options={[
                      { value: NO_PHASE, label: t('prepare.phase.none'), icon: 'block' },
                      ...phases.map((p) => ({
                        value: p.id,
                        label: `${p.label} ${p.name}`.trim(),
                        icon: 'flag' as const,
                      })),
                    ]}
                    onChange={setPhaseChoice}
                  />
                )}
              </>
            )}
            {submitted && fewSubjects && (
              <p className="message message-error" role="alert">
                <Icon name="error" />
                {t(needed > 1 ? 'prepare.needTwo' : 'prepare.needOne')}
              </p>
            )}
          </div>
        </Section>
      </div>
      <Section title={t('prepare.context')} icon="edit_note">
        <div className="form">
          <div className="row">
            <TextField
              label={t('prepare.observer')}
              value={observer}
              onChange={setObserver}
              placeholder={t('prepare.observer.example')}
            />
            <Segmented
              label={t('prepare.when')}
              value={when}
              onChange={setWhen}
              options={[
                { value: 'now', label: t('prepare.when.now'), icon: 'play_arrow' },
                { value: 'past', label: t('prepare.when.past'), icon: 'history' },
              ]}
            />
          </div>
          {when === 'past' && (
            <div className="row">
              <TextField
                type="date"
                label={t('prepare.date')}
                value={day}
                onChange={setDay}
                error={badDate ? t('prepare.date.future') : undefined}
              />
              <TextField type="time" label={t('prepare.time')} value={hour} onChange={setHour} />
              <NumberField
                label={t('prepare.duration')}
                unit={t('unit.min')}
                min={1}
                max={480}
                step={5}
                value={minutes}
                onChange={setMinutes}
              />
            </div>
          )}
          {variables.map((v) => (
            <VariableField
              key={v.id}
              variable={v}
              value={valueOf(v.id, v.name)}
              error={
                submitted && v.required && missing(v.id, v.name)
                  ? t('prepare.variable.required')
                  : undefined
              }
              onChange={(value) => {
                setAnswers((a) => ({ ...a, [v.id]: value }));
              }}
            />
          ))}
        </div>
      </Section>
      <div className="prepare-start">
        <Button
          type="submit"
          variant="primary"
          icon={when === 'now' ? 'play_arrow' : 'arrow_forward'}
        >
          {t(when === 'now' ? 'prepare.start' : 'prepare.create')}
        </Button>
        {when === 'now' && protocol && <Meta icon="lock">{t('prepare.saved')}</Meta>}
      </div>
    </form>
  );
}

export function PreparePage() {
  const protocols = useProtocols();
  const cases = useCases();
  const subjects = useAllSubjects();
  const phases = useAllPhases();
  const sessions = useAllSessions();
  const ready = protocols && cases && subjects && phases && sessions;
  return (
    <Page title={t('prepare.title')}>
      {ready ? (
        <PrepareForm data={{ protocols, cases, subjects, phases, sessions }} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
