/** Baixa un fitxer creat al dispositiu. */
export function download(content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Alguns navegadors llegeixen el fitxer una estona després del clic.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Nom de fitxer curt, sense accents ni signes: «Cas 01, AP» dona «cas-01-ap». */
export const fileName = (...parts: string[]) =>
  parts
    .join(' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'pupil';
