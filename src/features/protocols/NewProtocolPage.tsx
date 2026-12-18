import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestPersistence } from '../../app/browser';
import { useStore } from '../../data/context';
import { createProtocol } from '../../domain/protocol';
import type { MethodId } from '../../domain/types';
import { t } from '../../i18n';
import { trackSave } from '../../state/ui';
import { Button, TextField } from '../../ui/controls';
import { Page } from '../../ui/layout';
import { MethodSelect } from './MethodSelect';

export function NewProtocolPage() {
  const store = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [method, setMethod] = useState<MethodId>('mixed');
  const [submitted, setSubmitted] = useState(false);

  const submit = async () => {
    setSubmitted(true);
    if (!name.trim()) return;
    const protocol = createProtocol(name, method);
    if (await trackSave(protocol.id, () => store.protocols.save(protocol))) {
      void requestPersistence();
      void navigate(`/protocols/${protocol.id}`, { replace: true });
    }
  };

  return (
    <Page title={t('protocols.new')} back={{ to: '/protocols', page: t('protocols.title') }}>
      <form
        className="form panel"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t('protocol.name')}
          hint={t('protocol.name.hint')}
          value={name}
          onChange={setName}
          error={submitted && !name.trim() ? t('protocol.name.required') : undefined}
        />
        <MethodSelect value={method} onChange={setMethod} />
        <Button type="submit" variant="primary" icon="check">
          {t('protocol.create')}
        </Button>
      </form>
    </Page>
  );
}
