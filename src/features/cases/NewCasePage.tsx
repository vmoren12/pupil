import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestPersistence } from '../../app/browser';
import { useAllSubjects, useCases, useProtocols, useStore } from '../../data/context';
import {
  createCase,
  createSubject,
  nextCaseName,
  nextRole,
  nextSubjectCode,
} from '../../domain/case';
import { looksLikeRealName } from '../../domain/privacy';
import type { CaseUnit, Id, Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { trackSave } from '../../state/ui';
import { Button, Segmented, TextField } from '../../ui/controls';
import { Loading, Page } from '../../ui/layout';
import { UNIT_ICONS } from '../../ui/names';
import { ProtocolSelect } from './ProtocolSelect';
import { UNITS } from './units';

function NewCaseForm({
  suggestedName,
  subjectCode,
  protocols,
}: {
  suggestedName: string;
  subjectCode: string;
  protocols: Protocol[];
}) {
  const store = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState(suggestedName);
  const [unit, setUnit] = useState<CaseUnit>('student');
  const [protocolId, setProtocolId] = useState<Id | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const submit = async () => {
    setSubmitted(true);
    if (!name.trim()) return;
    const created = createCase(name, unit, protocolId);
    // Un cas d'un sol alumne ja comença amb el subjecte focal.
    const subjects =
      unit === 'student' ? [createSubject(created.id, subjectCode, nextRole(unit, []))] : [];
    if (await trackSave(created.id, () => store.createCase(created, subjects))) {
      void requestPersistence();
      void navigate(`/casos/${created.id}`, { replace: true });
    }
  };

  return (
    <form
      className="form panel"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Segmented
        label={t('unit.label')}
        value={unit}
        onChange={setUnit}
        options={UNITS.map((u) => ({ value: u, label: t(`unit.${u}`), icon: UNIT_ICONS[u] }))}
      />
      <TextField
        label={t('case.name')}
        hint={t('case.name.hint')}
        value={name}
        onChange={setName}
        warning={looksLikeRealName(name) ? t('privacy.realName') : undefined}
        error={submitted && !name.trim() ? t('case.name.required') : undefined}
      />
      <ProtocolSelect protocols={protocols} value={protocolId} onChange={setProtocolId} />
      <Button type="submit" variant="primary" icon="check">
        {t('case.create')}
      </Button>
    </form>
  );
}

export function NewCasePage() {
  const cases = useCases();
  const subjects = useAllSubjects();
  const protocols = useProtocols();
  return (
    <Page title={t('cases.new')} back={{ to: '/casos', page: t('cases.title') }}>
      {cases && subjects && protocols ? (
        <NewCaseForm
          suggestedName={nextCaseName(cases.map((c) => c.name))}
          subjectCode={nextSubjectCode(subjects.map((s) => s.code))}
          protocols={protocols}
        />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
