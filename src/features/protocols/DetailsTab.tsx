import { newId } from '../../domain/id';
import type { ContextVariable, Id, Modifier, Protocol, VariableType } from '../../domain/types';
import { t } from '../../i18n';
import { Button, Chips, IconButton, Segmented, Switch, TextField } from '../../ui/controls';
import type { IconName } from '../../ui/Icon';
import { Section } from '../../ui/layout';
import { Select } from '../../ui/Select';
import type { UpdateProtocol } from './CodesSection';
import { LinesField } from './LinesField';

const TYPES: [VariableType, IconName][] = [
  ['single', 'check_circle'],
  ['multiple', 'checklist'],
  ['scale', 'linear_scale'],
  ['boolean', 'rule'],
  ['number', 'tune'],
  ['text', 'edit'],
  ['datetime', 'calendar_month'],
];

export function replaceItem<T extends { id: Id }>(items: T[], id: Id, patch: Partial<T>): T[] {
  return items.map((x) => (x.id === id ? { ...x, ...patch } : x));
}

function Modifiers({ protocol, onChange }: { protocol: Protocol; onChange: UpdateProtocol }) {
  const { modifiers, codes } = protocol;
  const set = (id: Id, patch: Partial<Modifier>) => {
    onChange((p) => ({ modifiers: replaceItem(p.modifiers, id, patch) }));
  };
  const add = () => {
    const fresh: Modifier = { id: newId(), name: '', values: [], codeIds: [] };
    onChange((p) => ({ modifiers: [...p.modifiers, fresh] }));
  };
  return (
    <Section
      title={t('modifiers.title')}
      icon="tune"
      actions={
        <Button icon="add" onClick={add}>
          {t('modifiers.add')}
        </Button>
      }
    >
      <p className="muted">{t('modifiers.text')}</p>
      {modifiers.length > 0 && (
        <ul className="edit-list">
          {modifiers.map((m) => (
            <li key={m.id} className="edit-row">
              <div className="form">
                <TextField
                  label={t('modifiers.name')}
                  value={m.name}
                  onChange={(name) => {
                    set(m.id, { name });
                  }}
                />
                <LinesField
                  label={t('modifiers.values')}
                  hint={t('lines.hint')}
                  value={m.values}
                  onChange={(values) => {
                    set(m.id, { values });
                  }}
                />
                {codes.length > 0 && (
                  <Chips
                    label={t('modifiers.codes')}
                    value={m.codeIds}
                    options={codes.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
                    onChange={(codeIds) => {
                      set(m.id, { codeIds });
                    }}
                  />
                )}
              </div>
              <IconButton
                icon="delete"
                label={t('common.remove', { name: m.name || t('modifiers.unnamed') })}
                onClick={() => {
                  onChange((p) => ({ modifiers: p.modifiers.filter((x) => x.id !== m.id) }));
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Variables({ protocol, onChange }: { protocol: Protocol; onChange: UpdateProtocol }) {
  const set = (id: Id, patch: Partial<ContextVariable>) => {
    onChange((p) => ({ variables: replaceItem(p.variables, id, patch) }));
  };
  const add = () => {
    const fresh: ContextVariable = {
      id: newId(),
      name: '',
      scope: 'session',
      type: 'single',
      options: [],
      required: false,
    };
    onChange((p) => ({ variables: [...p.variables, fresh] }));
  };
  return (
    <Section
      title={t('variables.title')}
      icon="edit_note"
      actions={
        <Button icon="add" onClick={add}>
          {t('variables.add')}
        </Button>
      }
    >
      <p className="muted">{t('variables.text')}</p>
      {protocol.variables.length > 0 && (
        <ul className="edit-list">
          {protocol.variables.map((v) => (
            <li key={v.id} className="edit-row">
              <div className="form">
                <div className="row">
                  <TextField
                    label={t('variables.name')}
                    value={v.name}
                    onChange={(name) => {
                      set(v.id, { name });
                    }}
                  />
                  <Select
                    label={t('variables.type')}
                    value={v.type}
                    options={TYPES.map(([value, icon]) => ({
                      value,
                      icon,
                      label: t(`variables.type.${value}`),
                    }))}
                    onChange={(type) => {
                      set(v.id, { type });
                    }}
                  />
                </div>
                <div className="row">
                  <Segmented
                    label={t('variables.scope')}
                    value={v.scope}
                    options={[
                      { value: 'session', label: t('variables.scope.session') },
                      { value: 'event', label: t('variables.scope.event') },
                    ]}
                    onChange={(scope) => {
                      set(v.id, { scope, required: scope === 'session' && v.required });
                    }}
                  />
                  {v.scope === 'session' && (
                    <Switch
                      label={t('variables.required')}
                      checked={v.required}
                      onChange={(required) => {
                        set(v.id, { required });
                      }}
                    />
                  )}
                </div>
                {(v.type === 'single' || v.type === 'multiple') && (
                  <LinesField
                    label={t('variables.options')}
                    hint={t('lines.hint')}
                    value={v.options}
                    onChange={(options) => {
                      set(v.id, { options });
                    }}
                  />
                )}
              </div>
              <IconButton
                icon="delete"
                label={t('common.remove', { name: v.name || t('variables.unnamed') })}
                onClick={() => {
                  onChange((p) => ({ variables: p.variables.filter((x) => x.id !== v.id) }));
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Modificadors i variables: el que matisa cada registre. */
export function DetailsTab(props: { protocol: Protocol; onChange: UpdateProtocol }) {
  return (
    <>
      <Modifiers {...props} />
      <Variables {...props} />
    </>
  );
}
