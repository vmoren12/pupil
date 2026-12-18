import type { ContextVariable, VariableValue } from '../../domain/types';
import { t } from '../../i18n';
import { BufferedText } from '../../ui/BufferedText';
import { Chips, Segmented, TextField } from '../../ui/controls';

const SCALE = [1, 2, 3, 4, 5];

/** Control adequat al tipus de cada variable de context. */
export function VariableField({
  variable,
  value,
  error,
  onChange,
}: {
  variable: ContextVariable;
  value: VariableValue;
  error?: string | undefined;
  onChange: (value: VariableValue) => void;
}) {
  const { type, options } = variable;
  const label = variable.required ? t('variable.required', { name: variable.name }) : variable.name;
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';

  if (type === 'single' || type === 'multiple') {
    return (
      <div>
        <Chips
          single={type === 'single'}
          label={label}
          value={Array.isArray(value) ? value : text ? [text] : []}
          options={options.map((o) => ({ value: o, label: o }))}
          onChange={(chosen) => {
            onChange(type === 'multiple' ? chosen : (chosen[0] ?? null));
          }}
        />
        {error && <p className="message message-error">{error}</p>}
      </div>
    );
  }
  if (type === 'scale')
    return (
      <Segmented
        label={label}
        value={typeof value === 'number' ? value : null}
        options={SCALE.map((n) => ({ value: n, label: String(n) }))}
        onChange={onChange}
      />
    );
  if (type === 'boolean')
    return (
      <Segmented
        label={label}
        value={value === true ? 'yes' : value === false ? 'no' : null}
        options={[
          { value: 'yes', label: t('common.yes') },
          { value: 'no', label: t('common.no') },
        ]}
        onChange={(v) => {
          onChange(v === 'yes');
        }}
      />
    );
  if (type === 'number' || type === 'datetime')
    return (
      <TextField
        type={type === 'number' ? 'number' : 'datetime-local'}
        label={label}
        error={error}
        value={text}
        onChange={(v) => {
          onChange(v === '' ? null : type === 'number' ? Number(v) : v);
        }}
      />
    );
  return (
    <BufferedText
      label={label}
      error={error}
      delay={300}
      value={text}
      onCommit={(v) => {
        onChange(v || null);
      }}
    />
  );
}
