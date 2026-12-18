import { usePhases, useStore } from '../../data/context';
import {
  createPhase,
  nextPhase,
  phaseIssues,
  phaseTimeline,
  todayLocal,
  type PhaseIssue,
} from '../../domain/case';
import type { Id, Phase } from '../../domain/types';
import { formatDay, t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { useDraft } from '../../state/useDraft';
import { Button, IconButton, TextArea, TextField } from '../../ui/controls';
import { Loading, Section } from '../../ui/layout';

const percent = (n: number) => `${String(n * 100)}%`;

function PhaseTimeline({ phases }: { phases: Phase[] }) {
  const spans = phaseTimeline(phases, todayLocal());
  if (spans.length === 0) return null;
  return (
    <ol className="timeline" aria-label={t('phase.timeline')}>
      {spans.map(({ phase, offset, width }) => {
        const start = formatDay(phase.start);
        const range = phase.end
          ? t('phase.range', { start, end: formatDay(phase.end) })
          : t('phase.rangeOpen', { start });
        return (
          <li
            key={phase.id}
            data-kind={phase.label.trim().toUpperCase().startsWith('A') ? 'a' : 'b'}
            style={{ left: percent(offset), width: percent(width) }}
            title={`${phase.label} ${phase.name}, ${range}`}
          >
            <strong>{phase.label}</strong>
            <span className="timeline-name">{phase.name}</span>
            <span className="timeline-range">{range}</span>
          </li>
        );
      })}
    </ol>
  );
}

function PhaseRow({ initial, issue }: { initial: Phase; issue: PhaseIssue | undefined }) {
  const store = useStore();
  const [draft, update] = useDraft('phase', initial);
  const { id, label } = draft;

  const remove = async () => {
    if (!(await trackSave(`${id}-trash`, () => store.phases.trash(id)))) return;
    showToast(t('phase.deleted', { label }), {
      label: t('common.undo'),
      run: () => void trackSave(`${id}-trash`, () => store.phases.restore(id)),
    });
  };

  return (
    <li className="edit-row" aria-label={t('phase.item', { label })}>
      <div className="edit-fields phase-fields">
        <TextField
          label={t('phase.label')}
          value={label}
          maxLength={4}
          onChange={(v) => {
            update({ label: v });
          }}
        />
        <TextField
          label={t('phase.name')}
          value={draft.name}
          onChange={(name) => {
            update({ name });
          }}
        />
        <TextField
          type="date"
          label={t('phase.start')}
          value={draft.start ?? ''}
          onChange={(start) => {
            update({ start: start || null });
          }}
          warning={issue === 'overlap' ? t('phase.issue.overlap') : undefined}
        />
        <TextField
          type="date"
          label={t('phase.end')}
          value={draft.end ?? ''}
          onChange={(end) => {
            update({ end: end || null });
          }}
          error={issue === 'endBeforeStart' ? t('phase.issue.endBeforeStart') : undefined}
        />
        <TextArea
          label={t('phase.intervention')}
          value={draft.intervention}
          rows={1}
          onChange={(intervention) => {
            update({ intervention });
          }}
        />
      </div>
      <IconButton
        icon="delete"
        label={t('phase.delete', { label })}
        onClick={() => void remove()}
      />
    </li>
  );
}

export function PhasesSection({ caseId }: { caseId: Id }) {
  const store = useStore();
  const phases = usePhases(caseId);
  if (!phases) return <Loading />;
  const issues = phaseIssues(phases);
  const add = () => {
    const { label, kind } = nextPhase(phases.length);
    const phase = createPhase(caseId, label, t(`phase.kind.${kind}`));
    void trackSave(phase.id, () => store.phases.save(phase));
  };
  return (
    <Section
      title={t('case.section.phases')}
      icon="flag"
      actions={
        <Button icon="add" onClick={add}>
          {t('phase.add')}
        </Button>
      }
    >
      {phases.length > 0 ? (
        <>
          <PhaseTimeline phases={phases} />
          <ul className="edit-list">
            {phases.map((p) => (
              <PhaseRow key={p.id} initial={p} issue={issues.get(p.id)} />
            ))}
          </ul>
        </>
      ) : (
        <p className="muted">{t('phase.empty')}</p>
      )}
    </Section>
  );
}
