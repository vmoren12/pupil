import { useAllSubjects, useStore, useSubjects } from '../../data/context';
import { createSubject, nextRole, nextSubjectCode } from '../../domain/case';
import { looksLikeRealName } from '../../domain/privacy';
import type { CaseUnit, Id, Subject, SubjectRole } from '../../domain/types';
import { t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { useDraft } from '../../state/useDraft';
import { Button, IconButton, TextField } from '../../ui/controls';
import { Loading, Section } from '../../ui/layout';
import { ROLE_ICONS } from '../../ui/names';
import { Select } from '../../ui/Select';

const ROLES: SubjectRole[] = ['focal', 'comparison', 'group'];

function SubjectRow({ initial, siblings }: { initial: Subject; siblings: Subject[] }) {
  const store = useStore();
  const [draft, update] = useDraft('subject', initial);
  const { id, code } = draft;
  const same = (s: Subject) => s.code.trim().toLowerCase() === code.trim().toLowerCase();
  const duplicated = code.trim() !== '' && siblings.some((s) => s.id !== id && same(s));

  const remove = async () => {
    if (!(await trackSave(`${id}-trash`, () => store.subjects.trash(id)))) return;
    showToast(t('subject.deleted', { code }), {
      label: t('common.undo'),
      run: () => void trackSave(`${id}-trash`, () => store.subjects.restore(id)),
    });
  };

  return (
    <li className="edit-row" aria-label={t('subject.item', { code })}>
      <div className="edit-fields subject-fields">
        <TextField
          label={t('subject.code')}
          value={code}
          onChange={(v) => {
            update({ code: v });
          }}
          warning={
            duplicated
              ? t('subject.duplicate')
              : looksLikeRealName(code)
                ? t('privacy.realName')
                : undefined
          }
        />
        <Select
          label={t('subject.role')}
          value={draft.role}
          options={ROLES.map((r) => ({
            value: r,
            label: t(`subject.role.${r}`),
            description: t(`subject.role.${r}.text`),
            icon: ROLE_ICONS[r],
          }))}
          onChange={(role) => {
            update({ role });
          }}
        />
        <TextField
          label={t('subject.course')}
          value={draft.course}
          onChange={(course) => {
            update({ course });
          }}
        />
        <TextField
          label={t('subject.group')}
          value={draft.group}
          onChange={(group) => {
            update({ group });
          }}
        />
        <TextField
          label={t('subject.notes')}
          value={draft.notes}
          onChange={(notes) => {
            update({ notes });
          }}
        />
      </div>
      <IconButton
        icon="delete"
        label={t('subject.delete', { code })}
        onClick={() => void remove()}
      />
    </li>
  );
}

export function SubjectsSection({ caseId, unit }: { caseId: Id; unit: CaseUnit }) {
  const store = useStore();
  const subjects = useSubjects(caseId);
  const all = useAllSubjects();
  if (!subjects || !all) return <Loading />;
  const add = () => {
    const code = nextSubjectCode(all.map((s) => s.code));
    const subject = createSubject(caseId, code, nextRole(unit, subjects));
    void trackSave(subject.id, () => store.subjects.save(subject));
  };
  return (
    <Section
      title={t('case.section.subjects')}
      icon="group"
      actions={
        <Button icon="add" onClick={add}>
          {t('subject.add')}
        </Button>
      }
    >
      {subjects.length > 0 ? (
        <ul className="edit-list">
          {subjects.map((s) => (
            <SubjectRow key={s.id} initial={s} siblings={subjects} />
          ))}
        </ul>
      ) : (
        <p className="muted">{t('subject.empty')}</p>
      )}
    </Section>
  );
}
