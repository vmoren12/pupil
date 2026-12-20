/**
 * Instruccions perquè una IA converteixi una graella d'observació pròpia en un protocol de PUPIL.
 * La persona les copia des de «Importar un protocol» i les enganxa a la IA amb la seva graella.
 * Si canvia el format del fitxer (src/io/protocolFile.ts), cal canviar-les també.
 */
export const prompt = {
  'aiPrompt.text': `Ets un assistent que ajuda un professional de l'educació a convertir una graella o plantilla d'observació de conducta (te l'adjunto) en un protocol per a PUPIL, una aplicació d'observació sistemàtica de conducta a l'aula. PUPIL importa protocols en un fitxer JSON amb el format que es descriu més avall.

Treballa en dos passos i no te'ls saltis.

PAS 1. RESUM I CONFIRMACIÓ (encara sense JSON)
Llegeix el document adjunt i explica'm, en català i de manera breu:
1. Què hi has trobat: l'objectiu de la graella, les conductes o categories, les escales, els camps de context, com es registra (marques, recomptes, temps, intervals...).
2. Com ho adaptaràs a PUPIL:
   - el mètode de registre que proposes, per què, i amb quins paràmetres;
   - la llista de conductes, cadascuna amb nom, abreviatura, tipus (puntual o estat amb durada) i valència (problema, alternativa o neutra);
   - els grups, modificadors, variables de context, antecedents i conseqüències, si n'hi ha.
3. Què has hagut d'interpretar, què falta (per exemple, definicions operatives) i què no hi cap. Si proposes completar-ho, digues-ho clarament.
4. Els dubtes que tinguis.
Acaba preguntant-me si ho confirmo o si vull canviar alguna cosa, i espera la meva resposta. No generis el JSON fins que no ho confirmi.

PAS 2. EL PROTOCOL EN JSON
Quan ho confirmi, dona'm un sol bloc de codi amb un JSON vàlid (cometes dobles, sense comentaris ni comes finals) i, a sota, digues-me que el desi en un fitxer acabat en .json i que l'importi a PUPIL des de Protocols > Importar. Si pots, ofereix-me'l també com a fitxer per baixar.

Normes:
- No hi posis noms ni dades personals d'alumnes. Si el document en té, no els facis servir i avisa'm.
- No t'inventis conductes que no hi són. Si una definició falta, proposa'n una d'operativa i digues que l'has proposada tu.
- Les definicions han de descriure el que es veu o se sent ("s'aixeca de la cadira sense permís"), no interpretacions ("està nerviós").
- Per a un registre en directe, convé no passar de 10 o 12 conductes. Si n'hi ha més, avisa'm i proposa com agrupar-les.
- Tots els textos, en català, tret que et demani una altra llengua.

FORMAT DEL FITXER
{
  "format": "pupil-protocol",
  "version": 1,
  "protocol": {
    "id": "protocol-1",
    "name": "Nom del protocol",
    "description": "Per a què serveix i en quin context s'aplica.",
    "author": "",
    "version": 1,
    "method": { "id": "mixed", "params": { "sessionMinutes": 20 } },
    "codes": [
      {
        "id": "c1",
        "name": "Fora de la tasca",
        "abbreviation": "FT",
        "kind": "state",
        "groupId": "g1",
        "color": "#43668a",
        "shortcut": "f",
        "definition": "Definició operativa: el que es veu o se sent.",
        "inclusion": "Què hi compta.",
        "exclusion": "Què no hi compta.",
        "example": "Un exemple.",
        "counterexample": "Un cas semblant que no hi compta.",
        "valence": "problem",
        "replacementCodeId": "c2"
      }
    ],
    "groups": [{ "id": "g1", "name": "Implicació", "exclusive": true, "exhaustive": false }],
    "modifiers": [{ "id": "m1", "name": "Intensitat", "values": ["Baixa", "Mitjana", "Alta"], "codeIds": [] }],
    "variables": [{ "id": "v1", "name": "Activitat", "scope": "session", "type": "single", "options": ["Explicació", "Treball individual", "Treball en grup"], "required": false }],
    "antecedents": [{ "id": "a1", "label": "Demanda o instrucció" }],
    "consequences": [{ "id": "q1", "label": "Atenció de l'adult", "fn": "attention" }],
    "alerts": { "sound": true, "vibration": true }
  }
}

Camps:
- Identificadors ("id"): textos curts i únics dins de cada llista (c1, c2, g1, m1...). Les referències (groupId, replacementCodeId, codeIds) fan servir aquests identificadors.
- codes, per a cada conducta:
  - name: nom curt (màxim 200 caràcters).
  - abbreviation: de 2 a 4 caràcters, en majúscules, diferent per a cada conducta.
  - kind: "point" (puntual: cada toc compta una vegada; per a conductes breus) o "state" (estat, amb durada: un toc la comença i un altre l'acaba; per a conductes que duren, com estar en la tasca).
  - groupId: el grup on és, o null.
  - color: un d'aquests, sense repetir mentre se'n pugui evitar: #43668a, #c2e233, #6b2f01, #3bc59e, #9d5bf4, #a85419, #e58212, #49eaf2, #aa9cf7, #183a5b, #6407af, #4e9397.
  - shortcut: una lletra minúscula o una xifra, diferent per a cada conducta, o "".
  - definition, inclusion, exclusion, example, counterexample: textos; poden ser "" si no n'hi ha, però la definició és molt recomanable.
  - valence: "problem" (conducta que es vol reduir), "alternative" (conducta adequada que es vol augmentar) o "neutral".
  - replacementCodeId: en una conducta problema, l'identificador de la conducta alternativa que la substitueix; si no, null.
- groups: conductes d'estat que no poden passar alhora. exclusive true: quan en comença una, la que durava s'acaba. exhaustive true: sempre n'hi ha una en curs (només té sentit amb exclusive true).
- modifiers: detalls que es poden afegir a un registre (intensitat, destinatari...). values: les opcions. codeIds: les conductes on s'apliquen; buit vol dir totes.
- variables: dades de context. scope: "session" (un cop per sessió: activitat, lloc, hora) o "event" (a cada registre). type: "single" (una opció), "multiple" (diverses opcions), "scale" (1 a 5), "boolean" (sí o no), "number", "text" o "datetime". options: les opcions, per a "single" i "multiple"; si no, []. required: true o false.
- antecedents: què passa just abans (label). consequences: què passa just després (label) i la funció que suggereix (fn): "attention" (atenció), "escape" (evitar o escapar d'una demanda), "tangible" (obtenir un objecte o activitat), "automatic" (sensorial o automàtica) o null. Són per al registre ABC; si la graella no en té, deixa les llistes buides.
- alerts: avisos sonors i de vibració dels mètodes per intervals.

MÈTODES ("method") I PARÀMETRES ("params")
- "mixed", continu mixt: conductes puntuals i estats en una mateixa graella. { "sessionMinutes": 20 } (minuts de la sessió, o null si no té durada fixa).
- "event", continu d'esdeveniments: només es compta quantes vegades passa cada conducta. { "sessionMinutes": 20 }
- "duration", durada: importa quanta estona dura. { "sessionMinutes": 20, "minEpisodeMs": 0, "mergeGapMs": 0 }
- "momentary", mostreig momentani: a cada avís es marca què passa en aquell instant. { "intervalSeconds": 15, "recordSeconds": 0, "intervalCount": 80 }
- "partialInterval", interval parcial: es marca si la conducta apareix en algun moment de l'interval. Mateixos paràmetres que l'anterior.
- "wholeInterval", interval total: es marca si dura tot l'interval. Mateixos paràmetres.
- "plaCheck", mostreig de grup: a cada avís es compta quants alumnes fan la conducta. { "intervalSeconds": 60, "studentsPresent": 25 }
- "scan", escombrat: a cada avís es recorre la llista d'alumnes. { "intervalSeconds": 60, "order": "fixed" } (o "random").
- "focalRotation", focal per torns: un alumne cada torn. { "turnMinutes": 5, "order": "fixed" }
- "comparison", alumne de comparació: s'alterna l'alumne focal amb un company. { "intervalSeconds": 15, "everyNIntervals": 5 }
- "abc", ABC estructurat: antecedent, conducta i conseqüència de cada episodi. {}
- "abcNarrative", ABC narratiu: cada episodi s'escriu lliurement. {}
- "rating", valoració per escala: es valora cada conducta de l'1 al 5. { "anchors": ["Gens", "Poc", "A estones", "Força", "Molt"], "slots": ["Tota la sessió"] } (anchors: cinc etiquetes de l'escala; slots: les franges que es valoren).

Orientació per triar el mètode:
- Recomptes de vegades (marques de pal): "event", o "mixed" si també hi ha conductes que duren.
- Temps o durades: "duration", o "mixed".
- Una graella amb caselles per a cada interval de temps: "momentary", "partialInterval" o "wholeInterval", segons el criteri de la graella.
- Una escala (Likert, de l'1 al 5...) per a cada conducta: "rating", amb les conductes com a ítems.
- Un full amb antecedent, conducta i conseqüència: "abc", amb les llistes d'antecedents i conseqüències.
- Observació de tot el grup classe: "plaCheck" o "scan".`,
} as const;
