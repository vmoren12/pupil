import { useEffect, useRef, useState } from 'react';
import { TextArea, TextField } from './controls';

/**
 * Text que s'escriu en local i es confirma en sortir del camp o, amb `delay`, també poc després
 * de deixar d'escriure. Evita desar a cada tecla.
 */
export function BufferedText({
  label,
  hideLabel = false,
  hint,
  value,
  error,
  multiline = false,
  delay,
  onCommit,
}: {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  value: string;
  error?: string | undefined;
  multiline?: boolean;
  delay?: number;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState<{ text: string; base: string } | null>(null);
  const commit = useRef(onCommit);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    commit.current = onCommit;
  }, [onCommit]);

  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current === null) return;
    const text = pending.current;
    pending.current = null;
    commit.current(text);
  };
  // En treure el camp de la pantalla no s'ha de perdre el que s'hi acabava d'escriure.
  const leave = useRef(flush);
  useEffect(() => leave.current, []);

  const props = {
    label,
    hideLabel,
    ...(hint === undefined ? {} : { hint }),
    error,
    value: draft && draft.base === value ? draft.text : value,
    onBlur: flush,
    onChange: (text: string) => {
      setDraft({ text, base: value });
      pending.current = text;
      clearTimeout(timer.current);
      if (delay !== undefined) timer.current = setTimeout(flush, delay);
    },
  };
  return multiline ? <TextArea {...props} /> : <TextField {...props} />;
}
