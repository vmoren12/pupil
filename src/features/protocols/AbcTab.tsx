import { newId } from '../../domain/id';
import type { BehaviorFunction, Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { Button, IconButton, TextField } from '../../ui/controls';
import type { IconName } from '../../ui/Icon';
import { Section } from '../../ui/layout';
import { Select } from '../../ui/Select';
import type { UpdateProtocol } from './CodesSection';
import { replaceItem } from './DetailsTab';

const FUNCTIONS: [BehaviorFunction, IconName][] = [
  ['attention', 'visibility'],
  ['escape', 'arrow_forward'],
  ['tangible', 'touch_app'],
  ['automatic', 'cycle'],
];
const NONE = 'none';

/** Llistes d'antecedents i conseqüències, amb la funció que suggereix cada conseqüència. */
export function AbcTab({ protocol, onChange }: { protocol: Protocol; onChange: UpdateProtocol }) {
  const { antecedents, consequences } = protocol;
  return (
    <>
      <p className="lead">{t('abc.text')}</p>
      <Section
        title={t('abc.antecedents')}
        icon="arrow_back"
        actions={
          <Button
            icon="add"
            onClick={() => {
              onChange((p) => ({ antecedents: [...p.antecedents, { id: newId(), label: '' }] }));
            }}
          >
            {t('abc.antecedents.add')}
          </Button>
        }
      >
        <ul className="abc-list">
          {antecedents.map((a, i) => (
            <li key={a.id}>
              <TextField
                hideLabel
                label={t('abc.antecedent.n', { n: i + 1 })}
                value={a.label}
                onChange={(label) => {
                  onChange((p) => ({ antecedents: replaceItem(p.antecedents, a.id, { label }) }));
                }}
              />
              <IconButton
                icon="delete"
                label={t('common.remove', { name: a.label || String(i + 1) })}
                onClick={() => {
                  onChange((p) => ({ antecedents: p.antecedents.filter((x) => x.id !== a.id) }));
                }}
              />
            </li>
          ))}
        </ul>
      </Section>
      <Section
        title={t('abc.consequences')}
        icon="arrow_forward"
        actions={
          <Button
            icon="add"
            onClick={() => {
              onChange((p) => ({
                consequences: [...p.consequences, { id: newId(), label: '', fn: null }],
              }));
            }}
          >
            {t('abc.consequences.add')}
          </Button>
        }
      >
        <ul className="abc-list abc-list-fn">
          {consequences.map((c, i) => (
            <li key={c.id}>
              <TextField
                hideLabel
                label={t('abc.consequence.n', { n: i + 1 })}
                value={c.label}
                onChange={(label) => {
                  onChange((p) => ({ consequences: replaceItem(p.consequences, c.id, { label }) }));
                }}
              />
              <Select
                hideLabel
                label={t('abc.function', { name: c.label || String(i + 1) })}
                value={c.fn ?? NONE}
                options={[
                  { value: NONE, label: t('abc.fn.none'), icon: 'block' },
                  ...FUNCTIONS.map(([value, icon]) => ({
                    value,
                    icon,
                    label: t(`abc.fn.${value}`),
                    description: t(`abc.fn.${value}.text`),
                  })),
                ]}
                onChange={(fn) => {
                  onChange((p) => ({
                    consequences: replaceItem(p.consequences, c.id, {
                      fn: fn === NONE ? null : fn,
                    }),
                  }));
                }}
              />
              <IconButton
                icon="delete"
                label={t('common.remove', { name: c.label || String(i + 1) })}
                onClick={() => {
                  onChange((p) => ({
                    consequences: p.consequences.filter((x) => x.id !== c.id),
                  }));
                }}
              />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
