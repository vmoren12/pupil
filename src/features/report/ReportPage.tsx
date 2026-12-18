import { useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useCase, useStore } from '../../data/context';
import { emptyReport } from '../../domain/report';
import type { Case, CaseReport } from '../../domain/types';
import { t } from '../../i18n';
import { now } from '../../state/clock';
import { trackSave } from '../../state/ui';
import { BufferedText } from '../../ui/BufferedText';
import { Button, LinkButton, Switch } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { EmptyState, Loading, NotFound, Page } from '../../ui/layout';
import { useCaseData } from '../analysis/AnalysisPage';
import type { CaseData } from '../analysis/registry';
import { defaultFigures, finishedOf, hypothesesOf, SECTIONS } from './content';
import { Paper } from './Paper';
import { pageFooter, printReport } from './print';

function Editor({ source }: { source: CaseData }) {
  const store = useStore();
  const { case: theCase } = source;
  const report = theCase.report ?? emptyReport();
  const name = theCase.name || t('case.untitled');
  const automatic = !report.chosen;
  const figures = useMemo(
    () => (automatic ? defaultFigures(source) : report.figures),
    [automatic, report.figures, source],
  );
  const available = useMemo(
    () => SECTIONS.filter((id) => id !== 'hypothesis' || hypothesesOf(source).length > 0),
    [source],
  );
  useEffect(() => pageFooter(name), [name]);
  const patch = (p: Partial<CaseReport>) =>
    void trackSave(`${theCase.id}-informe`, () =>
      store.cases.save({ ...theCase, report: { ...report, ...p } }),
    );
  const written = {
    interpretation: report.interpretation,
    recommendations: report.recommendations,
  };
  // Un apartat que encara no té text no s'imprimeix buit.
  const sections = available.filter(
    (id) => !report.hidden.includes(id) && (!(id in written) || written[id as 'interpretation']),
  );
  const analysis = `/analisi?cas=${theCase.id}`;

  return (
    <div className="report">
      <div className="report-options">
        <BufferedText
          label={t('report.section.interpretation')}
          hint={t('report.interpretation.hint')}
          multiline
          delay={800}
          value={report.interpretation}
          onCommit={(interpretation) => {
            patch({ interpretation });
          }}
        />
        <BufferedText
          label={t('report.section.recommendations')}
          hint={t('report.recommendations.hint')}
          multiline
          delay={800}
          value={report.recommendations}
          onCommit={(recommendations) => {
            patch({ recommendations });
          }}
        />
        <BufferedText
          label={t('report.author')}
          hint={t('report.author.hint')}
          delay={800}
          value={report.author}
          onCommit={(author) => {
            patch({ author });
          }}
        />
        <fieldset className="field">
          <legend className="field-label">{t('report.sections')}</legend>
          {available.map((id) => (
            <label key={id} className="check">
              <input
                type="checkbox"
                checked={!report.hidden.includes(id)}
                onChange={(e) => {
                  patch({
                    hidden: e.target.checked
                      ? report.hidden.filter((x) => x !== id)
                      : [...report.hidden, id],
                  });
                }}
              />
              <span>{t(`report.section.${id}`)}</span>
            </label>
          ))}
        </fieldset>
        <Switch
          icon="table"
          label={t('report.tables')}
          checked={report.tables}
          onChange={(tables) => {
            patch({ tables });
          }}
        />
        {automatic && (
          <p className="hint">
            <Icon name="help" />
            <span>{t('report.figures.default')}</span>
          </p>
        )}
        <LinkButton icon="monitoring" to={analysis}>
          {t('report.figures.add')}
        </LinkButton>
      </div>
      <Paper
        source={source}
        report={report}
        figures={figures}
        sections={sections}
        today={now()}
        onFigures={(next) => {
          patch({ figures: next, chosen: true });
        }}
      />
    </div>
  );
}

function Report({ theCase }: { theCase: Case }) {
  const source = useCaseData(theCase);
  if (!source) return <Loading />;
  const name = theCase.name || t('case.untitled');
  const ready = finishedOf(source).length > 0;
  return (
    <Page
      title={t('report.title')}
      back={{ to: `/casos/${theCase.id}`, page: name }}
      actions={
        ready && (
          <Button variant="primary" icon="print" onClick={() => void printReport()}>
            {t('report.print')}
          </Button>
        )
      }
    >
      {ready ? (
        <Editor source={source} />
      ) : (
        <EmptyState
          icon="description"
          title={t('report.empty')}
          text={t('report.empty.text')}
          action={
            <LinkButton to={`/observar?cas=${theCase.id}`} variant="primary" icon="play_arrow">
              {t('protocol.observe')}
            </LinkButton>
          }
        />
      )}
    </Page>
  );
}

export function ReportPage() {
  const { id = '' } = useParams();
  const theCase = useCase(id);
  if (theCase === undefined) return <Loading />;
  if (theCase === null) return <NotFound />;
  return <Report theCase={theCase} />;
}
