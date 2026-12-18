import { useState } from 'react';
import { TextArea } from '../../ui/controls';

const split = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Llista de textos curts, un per línia. */
export function LinesField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string[];
  onChange: (lines: string[]) => void;
}) {
  // Es conserva el text tal com s'escriu: si no, no es podria començar una línia nova.
  const [text, setText] = useState(value.join('\n'));
  return (
    <TextArea
      label={label}
      hint={hint}
      value={text}
      onChange={(next) => {
        setText(next);
        onChange([...new Set(split(next))]);
      }}
    />
  );
}
