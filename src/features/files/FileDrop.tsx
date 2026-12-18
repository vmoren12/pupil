import { useRef, useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui/controls';
import { Icon } from '../../ui/Icon';

/** Zona per deixar-hi fitxers. El botó fa el mateix, per al teclat i els mòbils. */
export function FileDrop({
  accept,
  multiple = false,
  onFiles,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className="drop"
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => {
        setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files];
        if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
      }}
    >
      <Icon name="upload" />
      <p>{t('io.drop')}</p>
      <input
        ref={input}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        aria-label={t('io.file')}
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          // Permet tornar a triar el mateix fitxer després de corregir-lo.
          e.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      <Button
        variant="primary"
        icon="folder_open"
        onClick={() => {
          input.current?.click();
        }}
      >
        {t('io.choose')}
      </Button>
    </div>
  );
}

export function Failure({ text }: { text: string | null }) {
  return (
    <div role="alert">
      {text && (
        <p className="message message-error">
          <Icon name="error" />
          <span>{text}</span>
        </p>
      )}
    </div>
  );
}
