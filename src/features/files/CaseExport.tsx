import { useCase, useCaseBundles, usePhases, useSubjects } from '../../data/context';
import type { Id } from '../../domain/types';
import { ExportDialog } from './ExportDialog';

/** Exportar un cas des de fora de la seva fitxa: en carrega el que cal i obre el diàleg. */
export function CaseExport({
  caseId,
  initial,
  onClose,
}: {
  caseId: Id;
  initial?: Id[] | 'all';
  onClose: () => void;
}) {
  const entity = useCase(caseId);
  const bundles = useCaseBundles(caseId);
  const subjects = useSubjects(caseId);
  const phases = usePhases(caseId);
  if (!entity || !bundles || !subjects || !phases) return null;
  return (
    <ExportDialog
      source={{ case: entity, bundles, subjects, phases }}
      initial={initial}
      onClose={onClose}
    />
  );
}
