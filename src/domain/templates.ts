import { CODE_COLORS } from './palette';
import { defaultMethod } from './methods';
import type {
  AbcItem,
  BehaviorCode,
  CodeGroup,
  CodeKind,
  Consequence,
  ContextVariable,
  Method,
  Modifier,
  Protocol,
  Valence,
} from './types';

/**
 * Plantilles originals de PUPIL. Són punts de partida: les definicions s'han de revisar amb
 * l'equip d'orientació abans de fer-les servir. No reprodueixen ítems d'instruments publicats.
 */

const ANTECEDENTS = [
  'Demanda o instrucció',
  'Tasca difícil',
  'Tasca llarga o repetitiva',
  'Transició o canvi d’activitat',
  'Atenció retirada (adult ocupat)',
  'Denegació o retirada d’un objecte',
  'Interacció amb un company',
  'Soroll o estímul sensorial',
  'Temps d’espera',
  'Activitat no estructurada',
  'Sense antecedent identificable',
];

const CONSEQUENCES: [string, Consequence['fn']][] = [
  ['Atenció de l’adult', 'attention'],
  ['Atenció dels companys', 'attention'],
  ['Retirada de la demanda', 'escape'],
  ['Ajornament de la tasca', 'escape'],
  ['Sortida de l’aula', 'escape'],
  ['Accés a un objecte o activitat', 'tangible'],
  ['Conseqüència sensorial, sense resposta social', 'automatic'],
  ['Ignorar planificat', null],
  ['Redirecció', null],
  ['Sense conseqüència observable', null],
];

export const defaultAntecedents = (prefix: string): AbcItem[] =>
  ANTECEDENTS.map((label, i) => ({ id: `${prefix}:a${String(i)}`, label }));
export const defaultConsequences = (prefix: string): Consequence[] =>
  CONSEQUENCES.map(([label, fn], i) => ({ id: `${prefix}:c${String(i)}`, label, fn }));

interface CodeSpec {
  name: string;
  abbr: string;
  key: string;
  kind?: CodeKind;
  valence?: Valence;
  group?: string;
  /** Abreviatura de la conducta que el substitueix. */
  instead?: string;
  /** Definició, inclusió, exclusió, exemple i contraexemple. */
  text: [string, string, string, string, string];
}

interface TemplateSpec {
  slug: string;
  name: string;
  description: string;
  method: Method;
  codes: CodeSpec[];
  groups?: CodeGroup[];
  modifiers?: { name: string; values: string[]; codes?: string[] }[];
  variables?: Pick<ContextVariable, 'name' | 'type' | 'options'>[];
}

const ACTIVITY: Pick<ContextVariable, 'name' | 'type' | 'options'> = {
  name: 'Activitat',
  type: 'single',
  options: ['Explicació', 'Treball individual', 'Treball en grup', 'Transició', 'Esbarjo'],
};
const PLACE: Pick<ContextVariable, 'name' | 'type' | 'options'> = {
  name: 'Lloc',
  type: 'single',
  options: ['Aula', 'Pati', 'Menjador', 'Passadís', 'Gimnàs'],
};
const INTENSITY = { name: 'Intensitat', values: ['1', '2', '3', '4', '5'] };

const method = <M extends Method['id']>(
  id: M,
  params: Partial<Extract<Method, { id: M }>['params']> = {},
): Method => {
  const base = defaultMethod(id);
  return { ...base, params: { ...base.params, ...params } } as Method;
};

function build(spec: TemplateSpec): Protocol {
  const id = `builtin:${spec.slug}`;
  const codeId = (abbr: string) => `${id}:${abbr}`;
  const codes: BehaviorCode[] = spec.codes.map((c, i) => ({
    id: codeId(c.abbr),
    name: c.name,
    abbreviation: c.abbr,
    kind: c.kind ?? 'point',
    groupId: c.group ?? null,
    color: CODE_COLORS[i % CODE_COLORS.length]?.hex ?? CODE_COLORS[0].hex,
    shortcut: c.key,
    definition: c.text[0],
    inclusion: c.text[1],
    exclusion: c.text[2],
    example: c.text[3],
    counterexample: c.text[4],
    valence: c.valence ?? 'problem',
    replacementCodeId: c.instead ? codeId(c.instead) : null,
  }));
  return {
    id,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    name: spec.name,
    description: spec.description,
    author: 'PUPIL',
    version: 1,
    origin: 'builtin',
    method: spec.method,
    codes,
    groups: spec.groups ?? [],
    modifiers: (spec.modifiers ?? []).map((m, i): Modifier => ({
      id: `${id}:m${String(i)}`,
      name: m.name,
      values: m.values,
      codeIds: (m.codes ?? []).map(codeId),
    })),
    variables: (spec.variables ?? []).map((v, i) => ({
      ...v,
      id: `${id}:v${String(i)}`,
      scope: 'session' as const,
      required: false,
    })),
    antecedents: defaultAntecedents(id),
    consequences: defaultConsequences(id),
    alerts: { sound: true, vibration: true },
  };
}

const SPECS: TemplateSpec[] = [
  {
    slug: 'disruptives',
    name: 'Conductes disruptives a l’aula',
    description: 'Conductes que interrompen la classe i les alternatives que es volen reforçar.',
    method: method('mixed'),
    variables: [ACTIVITY],
    modifiers: [
      { ...INTENSITY, codes: ['AV', 'AF', 'DM'] },
      { name: 'Destinatari', values: ['Docent', 'Company', 'Objecte'], codes: ['AV', 'AF', 'INT'] },
    ],
    codes: [
      {
        name: 'Aixecar-se sense permís',
        abbr: 'AP',
        key: 'a',
        instead: 'DT',
        text: [
          'Separa el cos del seient i es posa dret o es desplaça sense autorització de l’adult.',
          'Aixecar-se per anar a la paperera o a veure un company sense demanar-ho.',
          'Aixecar-se quan l’activitat ho permet o l’adult ho ha indicat.',
          'Durant el treball individual, va fins a la finestra.',
          'S’aixeca per recollir els fulls que la mestra li ha demanat.',
        ],
      },
      {
        name: 'Parlar sense torn',
        abbr: 'PT',
        key: 'p',
        instead: 'DT',
        text: [
          'Emet paraules en veu audible quan el torn és d’una altra persona o s’ha demanat silenci.',
          'Comentaris en veu alta i respostes sense haver estat preguntat.',
          'Xiuxiueig inaudible i respostes a una pregunta adreçada a tothom.',
          'Diu «això ja ho sé» mentre el docent explica.',
          'Respon quan el docent diu el seu nom.',
        ],
      },
      {
        name: 'Interrompre',
        abbr: 'INT',
        key: 'i',
        instead: 'DT',
        text: [
          'Comença a parlar mentre una altra persona té la paraula i aquesta deixa de parlar.',
          'Tallar un company que llegeix o el docent que dona una instrucció.',
          'Parlar alhora sense que l’altra persona s’aturi: es registra com a parlar sense torn.',
          'El company exposa i ha de callar perquè ell explica una altra cosa.',
          'Demana la paraula amb la mà alçada.',
        ],
      },
      {
        name: 'Fer sorolls',
        abbr: 'SOR',
        key: 's',
        text: [
          'Produeix sons no verbals, amb el cos o amb objectes, audibles a dos metres.',
          'Colpejar la taula, xiular, fer clic repetidament amb un bolígraf.',
          'Sorolls propis de la tasca, tos o esternuts.',
          'Pica la taula amb el regle quatre vegades seguides.',
          'Li cau l’estoig a terra.',
        ],
      },
      {
        name: 'No seguir una instrucció',
        abbr: 'NSI',
        key: 'n',
        text: [
          'No inicia l’acció demanada en els 10 segons següents a una instrucció directa.',
          'Dir que no, continuar amb una altra activitat o no respondre.',
          'Instruccions adreçades a tot el grup o que no ha pogut sentir.',
          'Se li demana que obri el llibre i al cap de 10 segons continua dibuixant.',
          'Obre el llibre al cap de 6 segons.',
        ],
      },
      {
        name: 'Agressió verbal',
        abbr: 'AV',
        key: 'v',
        text: [
          'Adreça a algú un insult, una amenaça o un crit a menys de dos metres.',
          'Insults, amenaces i burles sobre una persona present.',
          'Paraulotes que no s’adrecen a ningú.',
          'Diu a un company «et pegaré a l’hora del pati».',
          'Diu una paraulota quan es dona un cop a la taula.',
        ],
      },
      {
        name: 'Agressió física',
        abbr: 'AF',
        key: 'f',
        text: [
          'Contacta amb força amb el cos d’una altra persona, o ho intenta, amb el cos o un objecte.',
          'Cops, empentes, puntades, mossegades i llançar un objecte a algú.',
          'Contacte accidental o propi d’un joc acceptat per tots dos.',
          'Empeny el company de davant a la fila.',
          'Ensopega i cau damunt d’un company.',
        ],
      },
      {
        name: 'Destrossar material',
        abbr: 'DM',
        key: 'd',
        text: [
          'Trenca, esquinça, guixa o llança material de manera que queda malmès o ho podria quedar.',
          'Material propi, d’altres o del centre.',
          'Desgast per l’ús o trencament accidental.',
          'Esquinça la fitxa de matemàtiques.',
          'Se li trenca la punta del llapis en escriure.',
        ],
      },
      {
        name: 'Demanar torn',
        abbr: 'DT',
        key: 't',
        valence: 'alternative',
        text: [
          'Alça la mà o fa el senyal acordat i espera que se li doni la paraula.',
          'Qualsevol senyal pactat amb el docent.',
          'Alçar la mà mentre ja parla.',
          'Alça la mà i espera fins que la mestra el mira.',
          'Alça la mà i crida «jo, jo!».',
        ],
      },
      {
        name: 'Treballar en la tasca',
        abbr: 'TT',
        key: 'w',
        kind: 'state',
        valence: 'alternative',
        text: [
          'Mira o manipula el material de la tasca assignada, o fa l’acció que demana.',
          'Escriure, llegir, buscar informació i pauses de menys de 3 segons.',
          'Manipular el material amb una altra finalitat.',
          'Escriu les respostes de la fitxa.',
          'Té el llibre obert i mira per la finestra durant més de 3 segons.',
        ],
      },
    ],
  },
  {
    slug: 'implicacio',
    name: 'Implicació en la tasca',
    description:
      'Mostreig cada 15 segons. Un de cada cinc intervals s’observa un company de referència.',
    method: method('comparison', { intervalSeconds: 15, everyNIntervals: 5 }),
    variables: [ACTIVITY],
    groups: [{ id: 'tasca', name: 'Implicació', exclusive: true, exhaustive: true }],
    codes: [
      {
        name: 'En tasca activa',
        abbr: 'TA',
        key: 'a',
        valence: 'alternative',
        group: 'tasca',
        text: [
          'En el moment de l’avís, fa una resposta visible que la tasca demana.',
          'Escriure, llegir en veu alta, manipular el material, respondre al docent.',
          'Mirar el material sense actuar: és tasca passiva.',
          'Resol una operació a la llibreta.',
          'Mira com el docent escriu a la pissarra.',
        ],
      },
      {
        name: 'En tasca passiva',
        abbr: 'TP',
        key: 'p',
        valence: 'alternative',
        group: 'tasca',
        text: [
          'En el moment de l’avís, té la mirada orientada a la tasca o a qui parla, sense cap altra resposta.',
          'Escoltar l’explicació mirant el docent, llegir en silenci.',
          'Mirada orientada a un altre lloc.',
          'Mira la pissarra mentre s’explica l’exercici.',
          'Mira un company que juga amb la goma.',
        ],
      },
      {
        name: 'Fora de tasca motora',
        abbr: 'FM',
        key: 'm',
        group: 'tasca',
        text: [
          'Fa un moviment que no té relació amb la tasca assignada.',
          'Aixecar-se, jugar amb objectes, dibuixar quan no toca.',
          'Canvis de postura de menys de 3 segons.',
          'Fa girar el bolígraf damunt la taula.',
          'Es col·loca bé a la cadira i continua escrivint.',
        ],
      },
      {
        name: 'Fora de tasca verbal',
        abbr: 'FV',
        key: 'v',
        group: 'tasca',
        text: [
          'Emet vocalitzacions audibles sense relació amb la tasca.',
          'Parlar d’un altre tema, cantar, fer sorolls amb la boca.',
          'Preguntes sobre la tasca, encara que no tingui el torn.',
          'Explica a un company què va fer el cap de setmana.',
          'Pregunta a un company quina pàgina toca.',
        ],
      },
      {
        name: 'Fora de tasca passiva',
        abbr: 'FP',
        key: 'x',
        group: 'tasca',
        text: [
          'Té la mirada apartada de la tasca durant almenys 3 segons, sense moure’s ni parlar.',
          'Mirar per la finestra o tenir el cap recolzat amb els ulls tancats.',
          'Desviar la mirada menys de 3 segons.',
          'Mira el sostre mentre els altres llegeixen.',
          'Mira el rellotge un instant i torna al llibre.',
        ],
      },
    ],
  },
  {
    slug: 'tea-comunicacio',
    name: 'TEA: comunicació i interacció social',
    description: 'Intents de comunicació i resposta als altres en contextos diferents.',
    method: method('event'),
    variables: [PLACE],
    modifiers: [{ name: 'Amb qui', values: ['Adult', 'Company', 'Grup'] }],
    codes: [
      {
        name: 'Iniciar una interacció',
        abbr: 'INI',
        key: 'i',
        valence: 'alternative',
        text: [
          'S’adreça a una altra persona amb paraules, gestos o acostant-s’hi, sense que l’hagin cridat.',
          'Saludar, mostrar un objecte, tocar el braç per avisar.',
          'Respondre a algú altre i demanar un objecte, que té codi propi.',
          'S’acosta a un company i li ensenya un cotxe.',
          'Diu «hola» després que l’adult el saludi.',
        ],
      },
      {
        name: 'Respondre a una interacció',
        abbr: 'RES',
        key: 'r',
        valence: 'alternative',
        text: [
          'Fa una resposta verbal o gestual en els 5 segons següents a la iniciativa d’algú.',
          'Contestar, assentir, mirar la persona o agafar el que li ofereix.',
          'Repetir literalment el que ha sentit: és ecolàlia.',
          'Un company li diu «juguem?» i assenteix.',
          'Es gira al cap de 12 segons.',
        ],
      },
      {
        name: 'Atenció conjunta',
        abbr: 'AC',
        key: 'a',
        valence: 'alternative',
        text: [
          'Alterna la mirada entre una persona i un objecte o fet que comparteixen.',
          'Assenyalar i comprovar que l’altre mira; seguir el gest d’algú i tornar a mirar-lo.',
          'Mirar l’objecte sense referir-se a l’altra persona.',
          'Assenyala un avió i mira la mestra.',
          'Mira fixament el ventilador.',
        ],
      },
      {
        name: 'Demanda verbal',
        abbr: 'DV',
        key: 'v',
        valence: 'alternative',
        text: [
          'Demana un objecte, una acció o ajuda amb una paraula o més.',
          'Paraules aproximades que l’interlocutor habitual entén.',
          'Plor o crits sense paraules.',
          'Diu «aigua» davant de l’adult.',
          'Crida davant de l’armari.',
        ],
      },
      {
        name: 'Demanda gestual',
        abbr: 'DG',
        key: 'g',
        valence: 'alternative',
        text: [
          'Demana assenyalant, portant la mà de l’altre o amb un signe, sense paraules.',
          'Signes, assenyalar, allargar la mà cap a l’objecte mirant l’adult.',
          'Agafar l’objecte directament.',
          'Porta la mà de la vetlladora fins a la porta.',
          'Agafa la galeta de la taula.',
        ],
      },
      {
        name: 'Demanda amb suport visual',
        abbr: 'DS',
        key: 's',
        valence: 'alternative',
        text: [
          'Demana lliurant o assenyalant un pictograma, una imatge o un comunicador.',
          'Targetes, plafó de comunicació o tauleta.',
          'Manipular les targetes sense adreçar-se a ningú.',
          'Dona la targeta de «lavabo» a la mestra.',
          'Ordena les targetes per colors.',
        ],
      },
      {
        name: 'Ecolàlia',
        abbr: 'ECO',
        key: 'e',
        valence: 'neutral',
        text: [
          'Repeteix paraules o frases sentides, de seguida o més tard, amb la mateixa forma.',
          'Repetició immediata i fragments de vídeos o converses anteriors.',
          'Repetir perquè ho demana l’activitat.',
          'La mestra diu «seiem» i repeteix «seiem» sense seure.',
          'Repeteix la paraula en un joc d’imitació.',
        ],
      },
      {
        name: 'Evitar la interacció',
        abbr: 'EV',
        key: 'x',
        text: [
          'S’allunya, es gira o es tapa en els 5 segons següents a una iniciativa d’algú.',
          'Marxar, apartar la mà de l’altre, tapar-se les orelles quan li parlen.',
          'No respondre sense moure’s.',
          'Un company s’asseu al costat i ell canvia de lloc.',
          'Canvia de lloc perquè ha sonat el timbre.',
        ],
      },
    ],
  },
  {
    slug: 'tea-regulacio',
    name: 'TEA: conductes repetitives i regulació sensorial',
    description: 'Durada i intensitat. Serveix per descriure, no per decidir què cal eliminar.',
    method: method('duration', { mergeGapMs: 3000 }),
    variables: [PLACE, { name: 'Nivell de soroll', type: 'scale', options: [] }],
    modifiers: [INTENSITY],
    codes: [
      {
        name: 'Estereotípia motora',
        abbr: 'EM',
        key: 'm',
        kind: 'state',
        valence: 'neutral',
        text: [
          'Repeteix el mateix moviment del cos tres vegades o més, sense funció dins la tasca.',
          'Aleteig de mans, balanceig, girar sobre un mateix.',
          'Moviments propis d’un joc o d’una activitat física.',
          'Es balanceja a la cadira mentre espera.',
          'Salta a corda al pati.',
        ],
      },
      {
        name: 'Estereotípia vocal',
        abbr: 'EV',
        key: 'v',
        kind: 'state',
        valence: 'neutral',
        text: [
          'Repeteix sons, paraules o frases sense adreçar-se a ningú.',
          'Sons repetits, frases fora de context.',
          'Cantar quan l’activitat ho demana.',
          'Repeteix la mateixa síl·laba mentre camina.',
          'Canta amb el grup.',
        ],
      },
      {
        name: 'Conducta autoestimulatòria amb objectes',
        abbr: 'AE',
        key: 'o',
        kind: 'state',
        valence: 'neutral',
        text: [
          'Manipula o mira un objecte de manera repetida per l’efecte que fa.',
          'Fer girar rodes, mirar llums, fregar textures.',
          'Fer servir l’objecte per a la seva funció.',
          'Fa girar la roda d’un cotxe a prop dels ulls.',
          'Fa rodar el cotxe per una rampa.',
        ],
      },
      {
        name: 'Resposta a un estímul sensorial',
        abbr: 'RS',
        key: 's',
        kind: 'state',
        valence: 'neutral',
        text: [
          'Es protegeix d’un estímul del qual es pot identificar l’origen, o se n’allunya.',
          'Tapar-se les orelles, tancar els ulls davant la llum, apartar-se d’una textura.',
          'Apartar-se d’una persona que li parla.',
          'Es tapa les orelles quan sona el timbre.',
          'Es tapa les orelles quan li donen una instrucció.',
        ],
      },
      {
        name: 'Resistència al canvi',
        abbr: 'RC',
        key: 'c',
        kind: 'state',
        text: [
          'Davant d’un canvi anunciat o sobtat, verbalitza un no, s’atura o torna a l’activitat anterior.',
          'Negar-se a canviar d’espai, refer l’ordre habitual.',
          'Trigar menys de 10 segons a començar.',
          'Torna a la taula quan el grup surt cap al gimnàs.',
          'Pregunta què es farà després.',
        ],
      },
      {
        name: 'Desregulació',
        abbr: 'DES',
        key: 'd',
        kind: 'state',
        text: [
          'Plora, crida o es llança a terra, i no respon a les instruccions habituals.',
          'S’inicia amb el primer senyal i s’acaba quan passen 30 segons sense cap.',
          'Plor breu després d’un cop.',
          'S’estira a terra cridant i no respon al seu nom.',
          'Plora un moment i accepta consol.',
        ],
      },
    ],
  },
  {
    slug: 'escalada',
    name: 'Cicle d’escalada emocional',
    description: 'Temps que passa a cada fase i en quin ordre. Sempre n’hi ha una d’activa.',
    method: method('mixed', { sessionMinutes: null }),
    variables: [PLACE, ACTIVITY],
    groups: [{ id: 'cicle', name: 'Fases del cicle', exclusive: true, exhaustive: true }],
    codes: [
      {
        name: 'Calma',
        abbr: 'CAL',
        key: '1',
        kind: 'state',
        valence: 'alternative',
        group: 'cicle',
        text: [
          'Segueix l’activitat o la rutina i respon a les instruccions en menys de 10 segons.',
          'Treballar, jugar o esperar amb to de veu habitual.',
          'Silenci amb tensió muscular visible o punys tancats.',
          'Pinta i contesta quan li parlen.',
          'Pinta prement tan fort que trenca el llapis.',
        ],
      },
      {
        name: 'Desencadenant',
        abbr: 'DES',
        key: '2',
        kind: 'state',
        valence: 'neutral',
        group: 'cicle',
        text: [
          'Ha passat un fet identificable i hi ha un primer canvi en la conducta habitual.',
          'Deixar la tasca, mirar fixament, canviar el to de veu després del fet.',
          'Canvis sense cap fet previ: passa directament a agitació.',
          'Li diuen que no pot sortir i deixa el llapis.',
          'Li diuen que no pot sortir i continua treballant.',
        ],
      },
      {
        name: 'Agitació',
        abbr: 'AGI',
        key: '3',
        kind: 'state',
        group: 'cicle',
        text: [
          'Augmenta el moviment o deixa de participar, sense adreçar-se contra ningú.',
          'Moure’s pel seient, anar i venir, tapar-se la cara, murmurar.',
          'Provocacions o negatives adreçades a algú.',
          'Es mou a la cadira i tanca i obre l’estoig.',
          'Diu al docent «no em pots obligar».',
        ],
      },
      {
        name: 'Acceleració',
        abbr: 'ACC',
        key: '4',
        kind: 'state',
        group: 'cicle',
        text: [
          'Adreça a algú negatives, provocacions, crits o amenaces, sense contacte físic.',
          'Discutir, desafiar, tirar material a terra.',
          'Cops a persones, autolesions o destrosses.',
          'Crida «deixa’m!» i llança la llibreta a terra.',
          'Colpeja un company.',
        ],
      },
      {
        name: 'Punt màxim',
        abbr: 'MAX',
        key: '5',
        kind: 'state',
        group: 'cicle',
        text: [
          'Fa conductes que posen en risc la seva seguretat, la dels altres o l’entorn.',
          'Agredir, autolesionar-se, fugir del recinte, llançar mobiliari.',
          'Crits i amenaces sense cap d’aquestes conductes.',
          'Llança una cadira.',
          'Crida sense moure’s del lloc.',
        ],
      },
      {
        name: 'Desescalada',
        abbr: 'DSC',
        key: '6',
        kind: 'state',
        valence: 'neutral',
        group: 'cicle',
        text: [
          'Cessen les conductes de risc; hi ha confusió, aïllament o plor.',
          'Buscar un racó, plorar en silenci, respondre amb monosíl·labs.',
          'Participar de nou en una activitat.',
          'S’asseu al racó i no parla.',
          'Torna a la taula i agafa el llapis.',
        ],
      },
      {
        name: 'Recuperació',
        abbr: 'REC',
        key: '7',
        kind: 'state',
        valence: 'alternative',
        group: 'cicle',
        text: [
          'Accepta una activitat senzilla i respon a l’adult, encara amb poca participació.',
          'Fer una tasca fàcil, beure aigua, respondre preguntes curtes.',
          'Seguir l’activitat ordinària amb el grup: ja és calma.',
          'Ajuda a recollir el material caigut.',
          'Fa l’exercici amb el grup.',
        ],
      },
    ],
  },
  {
    slug: 'tdah',
    name: 'TDAH: atenció, impulsivitat i activitat motora',
    description: 'Interval parcial de 10 segons amb 5 segons per anotar.',
    method: method('partialInterval', {
      intervalSeconds: 10,
      recordSeconds: 5,
      intervalCount: 60,
    }),
    variables: [ACTIVITY],
    codes: [
      {
        name: 'Fora de tasca',
        abbr: 'FT',
        key: 'f',
        instead: 'CI',
        text: [
          'Aparta la mirada de la tasca 3 segons o més, o fa una activitat diferent.',
          'Mirar per la finestra, jugar amb objectes, parlar d’un altre tema.',
          'Mirar el docent o la pissarra quan s’explica.',
          'Juga amb la cremallera de la jaqueta.',
          'Mira la pissarra per copiar l’enunciat.',
        ],
      },
      {
        name: 'Respondre abans d’hora',
        abbr: 'RA',
        key: 'r',
        text: [
          'Contesta o comença la tasca abans que s’acabi la pregunta o la instrucció.',
          'Respostes verbals i accions iniciades abans d’hora.',
          'Respondre de seguida, quan la pregunta ja s’ha acabat.',
          'Diu «dotze!» mentre encara es llegeix el problema.',
          'Contesta just quan el docent calla.',
        ],
      },
      {
        name: 'Interrompre',
        abbr: 'INT',
        key: 'i',
        text: [
          'Parla mentre una altra persona té la paraula i aquesta s’atura.',
          'Interrompre el docent, un company o un joc.',
          'Parlar baix sense que ningú s’aturi.',
          'Talla la lectura d’un company per fer un comentari.',
          'Xiuxiueja durant la lectura.',
        ],
      },
      {
        name: 'Moviment excessiu a la cadira',
        abbr: 'MC',
        key: 'm',
        text: [
          'Mou el tronc o les cames tres vegades o més dins l’interval, sense aixecar-se.',
          'Balancejar la cadira, asseure’s damunt les cames, girar-se.',
          'Un canvi de postura aïllat.',
          'Balanceja la cadira endavant i endarrere.',
          'Creua les cames una vegada.',
        ],
      },
      {
        name: 'Aixecar-se',
        abbr: 'AIX',
        key: 'a',
        text: [
          'Separa el cos del seient sense que l’activitat ho requereixi.',
          'Posar-se dret al costat de la taula.',
          'Aixecar-se amb permís.',
          'Es posa dret per mirar què fa un company.',
          'S’aixeca per repartir els fulls.',
        ],
      },
      {
        name: 'Perdre material',
        abbr: 'PM',
        key: 'p',
        text: [
          'No troba el material necessari quan l’ha de fer servir i atura la tasca.',
          'Buscar-lo, demanar-lo o quedar-se sense fer la tasca.',
          'Material que el centre no ha repartit.',
          'Busca el llapis a la motxilla mentre els altres escriuen.',
          'Demana un full perquè se li ha acabat la llibreta.',
        ],
      },
      {
        name: 'Complir la instrucció',
        abbr: 'CI',
        key: 'c',
        valence: 'alternative',
        text: [
          'Inicia l’acció demanada en els 10 segons següents a la instrucció.',
          'Instruccions individuals i de grup.',
          'Iniciar-la després d’un segon avís.',
          'Guarda els colors quan ho demana la mestra.',
          'Els guarda quan se li demana per tercera vegada.',
        ],
      },
    ],
  },
  {
    slug: 'pati',
    name: 'Interacció entre iguals al pati',
    description: 'Escombrat cada 60 segons: què fa cada alumne en aquell moment.',
    method: method('scan', { intervalSeconds: 60 }),
    variables: [{ name: 'Espai', type: 'single', options: ['Pista', 'Sorral', 'Porxo', 'Jardí'] }],
    codes: [
      {
        name: 'Joc solitari',
        abbr: 'SOL',
        key: 's',
        valence: 'neutral',
        text: [
          'Juga sense cap company a menys de dos metres o sense cap relació amb els qui hi ha.',
          'Jugar sol amb un objecte o amb el cos.',
          'Caminar o estar dret sense jugar.',
          'Fa munts de sorra en un racó.',
          'Camina al voltant de la pista.',
        ],
      },
      {
        name: 'Joc paral·lel',
        abbr: 'PAR',
        key: 'p',
        valence: 'neutral',
        text: [
          'Fa la mateixa activitat que un company proper, sense intercanvis.',
          'Compartir espai i tipus de material.',
          'Passar-se material o parlar-se.',
          'Dos alumnes fan castells, cadascun el seu.',
          'Un deixa la pala a l’altre.',
        ],
      },
      {
        name: 'Joc associatiu',
        abbr: 'ASS',
        key: 'a',
        valence: 'alternative',
        text: [
          'Intercanvia material, paraules o mirades en un joc semblant, sense un objectiu comú.',
          'Compartir joguines, comentar el que fan.',
          'Jocs amb rols o regles compartides.',
          'Es deixen els cotxes, però cadascú fa el seu recorregut.',
          'Juguen a fet i amagar.',
        ],
      },
      {
        name: 'Joc cooperatiu',
        abbr: 'COO',
        key: 'c',
        valence: 'alternative',
        text: [
          'Juga amb un o més companys amb regles, rols o un objectiu comú.',
          'Futbol, fet i amagar, joc simbòlic amb papers.',
          'Jugar a prop sense coordinar-se.',
          'Fan de porter i de davanter.',
          'Corren tots dos, però en direccions diferents.',
        ],
      },
      {
        name: 'Observador',
        abbr: 'OBS',
        key: 'o',
        valence: 'neutral',
        text: [
          'Mira el joc d’altres durant 3 segons o més sense participar-hi.',
          'Estar dret a la vora de la pista seguint el joc.',
          'Esperar el torn dins del joc.',
          'Segueix el partit des de la línia.',
          'Espera el torn per saltar a corda.',
        ],
      },
      {
        name: 'Conflicte',
        abbr: 'CON',
        key: 'x',
        text: [
          'Discuteix, forceja o s’agredeix amb un company.',
          'Crits adreçats a algú, estirades per un objecte, cops.',
          'Contacte propi del joc acceptat per tothom.',
          'Dos alumnes estiren la mateixa pilota.',
          'Es fan un placatge jugant i riuen.',
        ],
      },
      {
        name: 'Exclusió per part d’altres',
        abbr: 'EXC',
        key: 'e',
        text: [
          'Intenta entrar en un joc o grup i els altres li ho impedeixen o s’allunyen.',
          'Negatives verbals, girar-se d’esquena, marxar.',
          'Que el grup li demani que esperi el torn i després l’hi deixi entrar.',
          'Demana per jugar i li diuen «tu no».',
          'Li diuen «a la propera partida hi entres».',
        ],
      },
    ],
  },
  {
    slug: 'docent',
    name: 'Clima d’aula i conducta docent',
    description:
      'Elogis, correccions i oportunitats de resposta. Pensat per a l’observació entre iguals.',
    method: method('event'),
    variables: [ACTIVITY],
    codes: [
      {
        name: 'Elogi específic',
        abbr: 'EE',
        key: 'e',
        valence: 'alternative',
        text: [
          'Expressa aprovació i anomena la conducta que aprova.',
          'Adreçat a un alumne o al grup.',
          'Aprovació sense dir què s’ha fet bé.',
          '«Heu recollit de pressa i en silenci, gràcies.»',
          '«Molt bé!»',
        ],
      },
      {
        name: 'Elogi general',
        abbr: 'EG',
        key: 'g',
        valence: 'alternative',
        text: [
          'Expressa aprovació sense anomenar la conducta.',
          'Paraules o gestos: «perfecte», polze amunt.',
          'Confirmar que una resposta és correcta amb to neutre.',
          '«Fantàstic, nois!»',
          '«Sí, són dotze.»',
        ],
      },
      {
        name: 'Correcció',
        abbr: 'COR',
        key: 'c',
        valence: 'neutral',
        text: [
          'Indica que una conducta no és adequada o demana que s’aturi.',
          'Renys, advertiments i recordatoris d’una norma després d’incomplir-la.',
          'Corregir una resposta acadèmica.',
          '«Deixa de picar la taula.»',
          '«Revisa la suma, hi ha un error.»',
        ],
      },
      {
        name: 'Instrucció',
        abbr: 'INS',
        key: 'i',
        valence: 'neutral',
        text: [
          'Demana una acció observable a un alumne o al grup.',
          'Ordres i peticions en forma de pregunta.',
          'Explicacions de contingut.',
          '«Obriu el llibre per la pàgina 20.»',
          '«Els mamífers tenen pèl.»',
        ],
      },
      {
        name: 'Oportunitat de resposta',
        abbr: 'OR',
        key: 'o',
        valence: 'alternative',
        text: [
          'Fa una pregunta o proposta que demana una resposta acadèmica i deixa temps per fer-la.',
          'Preguntes individuals, a cor, amb pissarretes o targetes.',
          'Preguntes retòriques o que respon el mateix docent.',
          '«Escriviu a la pissarreta quant fan 7 per 8.»',
          '«Oi que és fàcil?»',
        ],
      },
    ],
  },
  {
    slug: 'grup-tasca',
    name: 'Implicació del grup (PLA-check)',
    description: 'Cada minut es compta quants alumnes treballen. Complementa el clima d’aula.',
    method: method('plaCheck', { intervalSeconds: 60, studentsPresent: 25 }),
    variables: [ACTIVITY],
    codes: [
      {
        name: 'Alumnes en tasca',
        abbr: 'ET',
        key: 't',
        valence: 'alternative',
        text: [
          'En el moment de l’avís, miren o manipulen el material de la tasca, o fan el que es demana.',
          'Escoltar qui té la paraula quan és el que toca.',
          'Alumnes que són fora de l’aula.',
          'Escriuen, llegeixen o miren la pissarra.',
          'Tenen el llibre obert i parlen d’un altre tema.',
        ],
      },
    ],
  },
  {
    slug: 'funcional',
    name: 'Avaluació funcional ABC',
    description:
      'Episodis amb antecedent i conseqüència. Duplica-la i defineix la conducta que t’interessa.',
    method: method('abc'),
    variables: [PLACE],
    modifiers: [INTENSITY],
    codes: [
      {
        name: 'Conducta objectiu',
        abbr: 'CO',
        key: 'c',
        text: [
          'Cal definir-la: descriu l’acció que es veu o se sent, quan comença i quan acaba.',
          'Escriu quines variants hi compten.',
          'Escriu què s’hi assembla però no hi compta.',
          'Llança el material a terra quan se li dona una fitxa.',
          'Li cau el material.',
        ],
      },
    ],
  },
];

export const TEMPLATES: Protocol[] = SPECS.map(build);
export const isTemplate = (id: string) => id.startsWith('builtin:');
