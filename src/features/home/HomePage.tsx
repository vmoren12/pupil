import { Link } from 'react-router-dom';
import {
  useAllSubjects,
  useCases,
  useOwnProtocols,
  useRecentBundles,
  useStore,
} from '../../data/context';
import { isExample } from '../../domain/example';
import type { EtogramRow } from '../../domain/marks';
import { TEMPLATES } from '../../domain/templates';
import type { Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { usePreferences } from '../../state/preferences';
import { Button, LinkButton } from '../../ui/controls';
import { Etogram } from '../../ui/Etogram';
import { Icon } from '../../ui/Icon';
import { Loading, Page, Section } from '../../ui/layout';
import { METHOD_ICONS } from '../../ui/names';
import { CaseList } from '../cases/CaseList';
import { RunningNote } from '../sessions/RunningNote';
import { SessionList } from '../sessions/SessionList';
import { loadExample, removeExample } from '../settings/example';
import { Onboarding } from './Onboarding';

const RECENT = 5;

/** Sessió inventada de cinc minuts: ensenya què en surt, d'una observació. */
const SAMPLE: [string, [number, number | null][]][] = [
  [
    'Treballar en la tasca',
    [
      [4, 52],
      [71, 118],
      [150, 171],
      [205, 292],
    ],
  ],
  [
    'Aixecar-se sense permís',
    [
      [54, null],
      [66, null],
      [121, null],
      [144, null],
      [176, null],
    ],
  ],
  [
    'Parlar sense torn',
    [
      [58, null],
      [62, null],
      [126, null],
      [139, null],
      [183, null],
      [196, null],
    ],
  ],
  [
    'Demanar torn',
    [
      [90, null],
      [222, null],
      [251, null],
      [280, null],
    ],
  ],
];

function sampleRows(): EtogramRow[] {
  const codes = TEMPLATES.flatMap((p) => p.codes);
  return SAMPLE.map(([name, marks]) => {
    const color = codes.find((c) => c.name === name)?.color ?? '';
    return {
      id: name,
      name,
      color,
      marks: marks.map(([start, end], i) => ({
        id: `${name}-${String(i)}`,
        name,
        color,
        start: start * 1000,
        end: end === null ? null : end * 1000,
      })),
    };
  });
}

const Sample = () => (
  <figure className="welcome-sample">
    <Etogram rows={sampleRows()} from={0} to={300_000} label={t('home.sample')} />
    <figcaption>{t('home.sample')}</figcaption>
  </figure>
);

function Welcome() {
  const store = useStore();
  return (
    <section className="welcome">
      <div className="welcome-text">
        <h2>{t('home.welcome')}</h2>
        <p>{t('home.welcome.text')}</p>
        <div className="actions">
          <LinkButton
            to="/observar?protocol=builtin:disruptives"
            variant="primary"
            icon="play_arrow"
          >
            {t('prepare.title')}
          </LinkButton>
          <LinkButton to="/provar/builtin:disruptives" icon="visibility">
            {t('home.try')}
          </LinkButton>
          <Button variant="quiet" icon="monitoring" onClick={() => void loadExample(store)}>
            {t('example.load')}
          </Button>
        </div>
      </div>
      <Sample />
    </section>
  );
}

function StartList({ protocols }: { protocols: Protocol[] }) {
  return (
    <ul className="starts">
      {protocols.map((p) => (
        <li key={p.id}>
          <Link to={`/observar?protocol=${p.id}`}>
            <span className="start-icon">
              <Icon name={METHOD_ICONS[p.method.id]} />
            </span>
            <span className="list-text">
              <span className="list-title">{p.name || t('protocol.untitled')}</span>
              <span className="list-meta">{t(`method.${p.method.id}`)}</span>
            </span>
            <Icon name="play_arrow" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  const store = useStore();
  const cases = useCases();
  const protocols = useOwnProtocols();
  const subjects = useAllSubjects();
  const bundles = useRecentBundles(RECENT);
  const welcomed = usePreferences((s) => s.welcomed);
  if (!cases || !protocols || !subjects || !bundles) return <Loading />;

  const recentCases = [...cases].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT);
  const own = [...protocols].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT);
  const running = bundles.find((b) => b.session.status === 'running');
  return (
    <Page title={t('home.title')}>
      {running && <RunningNote session={running.session} />}
      {!welcomed && cases.length === 0 && own.length === 0 && <Onboarding sample={<Sample />} />}
      {bundles.length === 0 && <Welcome />}
      {cases.some((c) => isExample(c.id)) && (
        <div className="note">
          <Icon name="library_books" />
          <span>{t('example.note')}</span>
          <button type="button" className="link" onClick={() => void removeExample(store)}>
            {t('example.remove')}
          </button>
        </div>
      )}
      {bundles.length > 0 && (
        <Section
          title={t('home.sessions')}
          icon="timeline"
          flush
          actions={<Link to="/sessions">{t('home.all')}</Link>}
        >
          <SessionList bundles={bundles} cases={cases} subjects={subjects} />
        </Section>
      )}
      {recentCases.length > 0 && (
        <Section
          title={t('home.recent')}
          icon="folder_open"
          flush
          actions={<Link to="/casos">{t('home.all')}</Link>}
        >
          <CaseList cases={recentCases} />
        </Section>
      )}
      {own.length > 0 && (
        <Section title={t('home.ownProtocols')} icon="checklist" flush>
          <StartList protocols={own} />
        </Section>
      )}
      <Section title={t('home.templates')} icon="library_books" flush>
        <StartList protocols={TEMPLATES} />
      </Section>
    </Page>
  );
}
