import { Fragment, useId } from 'react';
import { CODE_COLORS } from '../../domain/palette';
import { MAX_ABBREVIATION } from '../../domain/protocol';
import type { BehaviorCode, CodeKind, Protocol, Valence } from '../../domain/types';
import { t } from '../../i18n';
import { Segmented, TextArea, TextField, WhatMeans } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { KIND_ICONS, VALENCE_ICONS } from '../../ui/names';
import { Select } from '../../ui/Select';

const KINDS: CodeKind[] = ['point', 'state'];
const VALENCES: Valence[] = ['problem', 'alternative', 'neutral'];
const DESCRIPTIONS = ['inclusion', 'exclusion', 'example', 'counterexample'] as const;
const NONE = '';

function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="field-label">{t('code.color')}</legend>
      <div className="swatches">
        {CODE_COLORS.map((c) => (
          <label key={c.hex} title={t(`color.${c.name}`)}>
            <input
              type="radio"
              name={name}
              aria-label={t(`color.${c.name}`)}
              checked={c.hex === value}
              onChange={() => {
                onChange(c.hex);
              }}
            />
            <span style={{ backgroundColor: c.hex }} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Què vol dir el valor triat, en una línia, i el detall de tots, plegat. */
function ValenceHelp({ valence }: { valence: Valence }) {
  return (
    <div className="valence-help">
      <p className="hint" aria-live="polite">
        <Icon name={VALENCE_ICONS[valence]} />
        <span>{t(`code.valence.${valence}.hint`)}</span>
      </p>
      <WhatMeans>
        <dl>
          {VALENCES.map((v) => (
            <Fragment key={v}>
              <dt>{t(`code.valence.${v}`)}</dt>
              <dd>{t(`code.valence.${v}.more`)}</dd>
            </Fragment>
          ))}
          <dt>{t('code.replacement')}</dt>
          <dd>{t('code.replacement.more')}</dd>
        </dl>
      </WhatMeans>
    </div>
  );
}

export function CodeFields({
  code,
  protocol,
  onChange,
}: {
  code: BehaviorCode;
  protocol: Protocol;
  onChange: (patch: Partial<BehaviorCode>) => void;
}) {
  const { groups, codes } = protocol;
  const alternatives = codes.filter((c) => c.id !== code.id && c.valence === 'alternative');
  const problem = code.valence === 'problem';
  return (
    <div className="code-fields">
      <div className="code-main">
        <TextField
          label={t('code.name')}
          value={code.name}
          onChange={(name) => {
            onChange({ name });
          }}
        />
        <TextField
          label={t('code.abbreviation')}
          value={code.abbreviation}
          maxLength={MAX_ABBREVIATION}
          onChange={(v) => {
            onChange({ abbreviation: v.toUpperCase() });
          }}
        />
        <TextField
          label={t('code.shortcut')}
          value={code.shortcut}
          onChange={(v) => {
            // Es queda l'última tecla escrita, per canviar-la sense haver d'esborrar abans.
            onChange({
              shortcut:
                v
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, '')
                  .at(-1) ?? '',
            });
          }}
        />
      </div>
      <div className="row">
        <Segmented
          label={t('code.kind')}
          value={code.kind}
          onChange={(kind) => {
            onChange({ kind });
          }}
          options={KINDS.map((k) => ({
            value: k,
            label: t(`code.kind.${k}`),
            icon: KIND_ICONS[k],
          }))}
        />
        <Segmented
          label={t('code.valence')}
          value={code.valence}
          onChange={(valence) => {
            onChange({ valence });
          }}
          options={VALENCES.map((v) => ({
            value: v,
            label: t(`code.valence.${v}`),
            icon: VALENCE_ICONS[v],
          }))}
        />
      </div>
      <ValenceHelp valence={code.valence} />
      <ColorPicker
        value={code.color}
        onChange={(color) => {
          onChange({ color });
        }}
      />
      {(groups.length > 0 || problem) && (
        <div className="row">
          {groups.length > 0 && (
            <Select
              label={t('code.group')}
              value={code.groupId ?? NONE}
              options={[
                { value: NONE, label: t('code.group.none'), icon: 'block' },
                ...groups.map((g) => ({
                  value: g.id,
                  label: g.name || t('groups.unnamed'),
                  icon: 'label' as const,
                })),
              ]}
              onChange={(id) => {
                onChange({ groupId: id || null });
              }}
            />
          )}
          {problem && (
            <Select
              label={t('code.replacement')}
              hint={t(alternatives.length > 0 ? 'code.replacement.hint' : 'code.replacement.empty')}
              value={code.replacementCodeId ?? NONE}
              options={[
                { value: NONE, label: t('code.replacement.none'), icon: 'block' },
                ...alternatives.map((c) => ({ value: c.id, label: c.name, color: c.color })),
              ]}
              onChange={(id) => {
                onChange({ replacementCodeId: id || null });
              }}
            />
          )}
        </div>
      )}
      <TextArea
        label={t('code.definition')}
        hint={t('code.definition.hint')}
        value={code.definition}
        onChange={(definition) => {
          onChange({ definition });
        }}
      />
      <div className="code-descriptions">
        {DESCRIPTIONS.map((field) => (
          <TextArea
            key={field}
            label={t(`code.${field}`)}
            value={code[field]}
            onChange={(v) => {
              onChange({ [field]: v });
            }}
          />
        ))}
      </div>
    </div>
  );
}
