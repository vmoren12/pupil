/**
 * Model de dades de PUPIL. Separa què s'observa (protocol) de a qui i quan (cas i sessions).
 * Els temps dins d'una sessió són mil·lisegons relatius a l'inici; les hores absolutes, ms Unix.
 */
export type Id = string;
/** Data de calendari local, AAAA-MM-DD. */
export type CalendarDate = string;

export interface Entity {
  id: Id;
  createdAt: number;
  updatedAt: number;
  /** Moment en què ha anat a la paperera, o null si és activa. */
  deletedAt: number | null;
}

// ---------- Protocol ----------

export type CodeKind = 'point' | 'state';
export type Valence = 'problem' | 'alternative' | 'neutral';
export type BehaviorFunction = 'attention' | 'escape' | 'tangible' | 'automatic';

export interface BehaviorCode {
  id: Id;
  name: string;
  /** Fins a 4 caràcters. */
  abbreviation: string;
  kind: CodeKind;
  groupId: Id | null;
  color: string;
  /** Tecla de drecera, en minúscula, o buit. */
  shortcut: string;
  definition: string;
  inclusion: string;
  exclusion: string;
  example: string;
  counterexample: string;
  valence: Valence;
  replacementCodeId: Id | null;
}

export interface CodeGroup {
  id: Id;
  name: string;
  exclusive: boolean;
  exhaustive: boolean;
}

export interface Modifier {
  id: Id;
  name: string;
  values: string[];
  /** Codis als quals s'aplica; buit vol dir tots. */
  codeIds: Id[];
}

export type VariableType =
  'text' | 'number' | 'single' | 'multiple' | 'scale' | 'boolean' | 'datetime';
export type VariableValue = string | number | boolean | string[] | null;

export interface ContextVariable {
  id: Id;
  name: string;
  scope: 'session' | 'event';
  type: VariableType;
  options: string[];
  required: boolean;
}

export interface AbcItem {
  id: Id;
  label: string;
}
export interface Consequence extends AbcItem {
  fn: BehaviorFunction | null;
}

export interface AlertSettings {
  sound: boolean;
  vibration: boolean;
}

interface IntervalParams {
  intervalSeconds: number;
  recordSeconds: number;
  intervalCount: number;
}
type Order = 'fixed' | 'random';

/** Cada mètode de registre i els seus paràmetres configurables. */
export interface MethodParams {
  event: { sessionMinutes: number | null };
  duration: { sessionMinutes: number | null; minEpisodeMs: number; mergeGapMs: number };
  mixed: { sessionMinutes: number | null };
  partialInterval: IntervalParams;
  wholeInterval: IntervalParams;
  momentary: IntervalParams;
  plaCheck: { intervalSeconds: number; studentsPresent: number };
  scan: { intervalSeconds: number; order: Order };
  focalRotation: { turnMinutes: number; order: Order };
  comparison: { intervalSeconds: number; everyNIntervals: number };
  abc: Record<string, never>;
  abcNarrative: Record<string, never>;
  /** Els ítems que es valoren són els codis del protocol. */
  rating: { anchors: string[]; slots: string[] };
}
export type MethodId = keyof MethodParams;
export type Method = { [M in MethodId]: { id: M; params: MethodParams[M] } }[MethodId];

export interface Protocol extends Entity {
  name: string;
  description: string;
  author: string;
  /** La governa el repositori: puja quan s'edita una versió ja feta servir en una sessió. */
  version: number;
  origin: 'builtin' | 'own';
  method: Method;
  codes: BehaviorCode[];
  groups: CodeGroup[];
  modifiers: Modifier[];
  variables: ContextVariable[];
  antecedents: AbcItem[];
  consequences: Consequence[];
  alerts: AlertSettings;
}

// ---------- Cas ----------

export type CaseUnit = 'student' | 'group' | 'class';

/** Quines sessions d'un cas entren en una anàlisi. */
export interface SessionFilter {
  subjectId: Id | null;
  phaseId: Id | null;
  /** Protocol observat; null, el que té més sessions. */
  protocolId: Id | null;
  context: { variableId: Id; value: string } | null;
  excluded: Id[];
}

/** El que la persona hi afegeix a l'informe d'un cas; els resultats es tornen a calcular. */
export interface CaseReport {
  /** Figures triades, amb el filtre que tenien quan es van afegir. */
  figures: { id: string; filter: SessionFilter }[];
  /** La tria és de la persona: encara que quedi buida, no es torna a fer l'automàtica. */
  chosen?: boolean;
  /** Apartats que no s'han d'imprimir. */
  hidden: string[];
  /** Hipòtesi redactada per a cada conducta. */
  hypotheses: Record<string, string>;
  interpretation: string;
  recommendations: string;
  author: string;
  tables: boolean;
}

export interface Case extends Entity {
  name: string;
  unit: CaseUnit;
  objective: string;
  protocolId: Id | null;
  notes: string;
  /** No hi és fins que es prepara el primer informe. */
  report?: CaseReport;
}

export type SubjectRole = 'focal' | 'comparison' | 'group';

export interface Subject extends Entity {
  caseId: Id;
  /** Codi pseudònim, per exemple A01. */
  code: string;
  course: string;
  group: string;
  role: SubjectRole;
  notes: string;
}

export interface Phase extends Entity {
  caseId: Id;
  label: string;
  name: string;
  start: CalendarDate | null;
  end: CalendarDate | null;
  intervention: string;
}

// ---------- Registre ----------

export interface Session extends Entity {
  caseId: Id;
  phaseId: Id | null;
  /** Còpia íntegra del protocol tal com era en començar. */
  protocol: Protocol;
  observer: string;
  /** Registrada en directe o introduïda després. */
  origin: 'live' | 'retrospective';
  subjectIds: Id[];
  variables: Record<Id, VariableValue>;
  startedAt: number;
  endedAt: number | null;
  /** Temps efectiu, sense pauses. */
  effectiveMs: number;
  /** `atMs` és el temps efectiu en què comença; la resta, hores absolutes. */
  pauses: { atMs: number; startedAt: number; endedAt: number | null }[];
  status: 'running' | 'closed' | 'reviewed';
  /** Les sessions simultànies d'observadors diferents comparteixen aquest identificador. */
  simultaneousId: Id | null;
  notes: string;
  /** Nom que hi posa la persona. Sense nom (o en sessions antigues), se'n mostra la data. */
  name?: string;
}

export interface BehaviorEvent extends Entity {
  sessionId: Id;
  subjectId: Id | null;
  codeId: Id | null;
  /** Temps efectiu, sense pauses. */
  startMs: number;
  /** Només en codis d'estat; null mentre és obert. */
  endMs: number | null;
  /** Hora absoluta de l'inici. */
  at: number;
  modifiers: Record<Id, string>;
  variables: Record<Id, VariableValue>;
  antecedentId: Id | null;
  consequenceId: Id | null;
  comment: string;
}

export interface IntervalRecord extends Entity {
  sessionId: Id;
  subjectId: Id | null;
  index: number;
  codeIds: Id[];
  /** Per codi: alumnes que fan la conducta (mostreig de grup) o valoració d'1 a 5 (escala). */
  counts: Record<Id, number>;
  discarded: boolean;
}

export interface Comment extends Entity {
  sessionId: Id;
  /** Esdeveniment o interval comentat; null si és de la sessió. */
  targetId: Id | null;
  atMs: number;
  text: string;
  tags: string[];
}
