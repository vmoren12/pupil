import { analysis } from './ca.analisi';
import { tools } from './ca.eines';
import { files } from './ca.fitxers';
import { report } from './ca.informe';
import { start } from './ca.inici';
import { prompt } from './ca.prompt';
import { recording } from './ca.registre';

export const ca = {
  ...recording,
  ...analysis,
  ...tools,
  ...report,
  ...files,
  ...start,
  ...prompt,

  // Navegació i estructura
  'nav.home': 'Inici',
  'nav.cases': 'Casos',
  'nav.protocols': 'Protocols',
  'nav.settings': 'Configuració',
  'nav.label': 'Navegació principal',
  'nav.skip': 'Anar al contingut',
  'common.loading': 'Carregant…',
  'common.close': 'Tancar',
  'common.cancel': 'Cancel·lar',
  'common.save': 'Desar',
  'common.undo': 'Desfer',
  'common.whatMeans': 'Què vol dir?',
  'common.noResults': 'Cap resultat per a «{query}».',
  'save.saving': 'Desant…',
  'save.saved': 'Desat',
  'save.failed': 'Hi ha canvis sense desar.',
  'save.retry': 'Tornar-ho a provar',
  'update.ready': 'Hi ha una versió nova de PUPIL.',
  'update.apply': 'Actualitzar',

  // Errors
  'error.quota':
    'El dispositiu s’ha quedat sense espai. Allibera’n esborrant fitxers o aplicacions i torna-ho a provar.',
  'error.newerVersion':
    'Les dades d’aquest dispositiu són d’una versió més nova de PUPIL. Actualitza l’app per obrir-les.',
  'error.unavailable':
    'No es pot accedir a l’emmagatzematge del navegador. Comprova que no siguis en una finestra privada, tanca les altres pestanyes de PUPIL i torna a carregar la pàgina.',
  'error.unknown':
    'Hi ha hagut un error inesperat. Torna a carregar la pàgina; les dades que ja estaven desades es conserven.',
  'error.title': 'Alguna cosa no ha funcionat',
  'error.reload': 'Tornar a carregar',
  'notFound.title': 'No s’ha trobat',
  'notFound.text': 'Aquest element no existeix o és a la paperera.',
  'notFound.home': 'Anar a Inici',

  // Inici
  'home.title': 'Inici',
  'home.recent': 'Casos recents',

  // Casos
  'cases.title': 'Casos',
  'cases.new': 'Nou cas',
  'cases.empty': 'Encara no hi ha cap cas',
  'cases.empty.text':
    'Un cas reuneix l’objectiu, els subjectes i les fases de l’observació d’un alumne o d’un grup.',
  'cases.search': 'Cercar casos',
  'cases.noProtocol': 'Sense protocol',
  'cases.phase': 'Fase {label}',
  'cases.subjects.one': '{n} subjecte',
  'cases.subjects.other': '{n} subjectes',
  'unit.label': 'A qui observes?',
  'unit.student': 'Un alumne',
  'unit.group': 'Un grup',
  'unit.class': 'Un grup classe',
  'case.create': 'Crear el cas',
  'case.name': 'Nom del cas',
  'case.name.hint': 'Fes servir un codi, no el nom de l’alumne.',
  'case.name.required': 'Escriu un nom per al cas.',
  'case.untitled': 'Cas sense nom',
  'case.objective': 'Objectiu de l’observació',
  'case.objective.hint': 'Per exemple: saber en quins moments deixa la tasca i què passa després.',
  'case.protocol': 'Protocol',
  'case.protocol.trashed': 'Protocol a la paperera',
  'case.protocol.open': 'Obrir el protocol',
  'case.notes': 'Notes',
  'case.section.general': 'Dades',
  'case.section.subjects': 'Subjectes',
  'case.section.phases': 'Fases',
  'case.delete': 'Esborrar el cas',
  'case.delete.title': 'Vols esborrar «{name}»?',
  'case.delete.text':
    'Anirà a la paperera amb els subjectes, les fases i les sessions. El pots recuperar durant 30 dies.',
  'case.deleted': 'Cas esborrat',
  'privacy.realName':
    'Sembla un nom real. Per protegir l’alumne, et recomanem un codi, com ara A01.',

  // Subjectes
  'subject.add': 'Afegir un subjecte',
  'subject.empty': 'Afegeix els alumnes que observaràs, amb un codi per a cadascun.',
  'subject.item': 'Subjecte {code}',
  'subject.code': 'Codi',
  'subject.course': 'Curs',
  'subject.group': 'Grup',
  'subject.role': 'Rol',
  'subject.role.focal': 'Focal',
  'subject.role.comparison': 'Comparació',
  'subject.role.group': 'Grup',
  'subject.notes': 'Notes',
  'subject.delete': 'Esborrar el subjecte {code}',
  'subject.deleted': 'Subjecte {code} esborrat',
  'subject.duplicate': 'Hi ha un altre subjecte amb aquest codi.',

  // Fases
  'phase.add': 'Afegir una fase',
  'phase.empty':
    'Les fases separen l’abans i el després d’una intervenció. Comença per la línia de base, sense canviar res a l’aula.',
  'phase.item': 'Fase {label}',
  'phase.label': 'Etiqueta',
  'phase.name': 'Nom',
  'phase.start': 'Inici',
  'phase.end': 'Fi',
  'phase.intervention': 'Descripció de la intervenció',
  'phase.kind.baseline': 'Línia de base',
  'phase.kind.intervention': 'Intervenció',
  'phase.kind.withdrawal': 'Retirada',
  'phase.delete': 'Esborrar la fase {label}',
  'phase.deleted': 'Fase {label} esborrada',
  'phase.issue.endBeforeStart': 'La data de fi és anterior a la d’inici.',
  'phase.issue.overlap': 'Aquesta fase comença abans que acabi una altra.',
  'phase.timeline': 'Línia de temps de les fases',
  'phase.range': '{start} a {end}',
  'phase.rangeOpen': 'des del {start}',

  // Protocols
  'protocols.title': 'Protocols',
  'protocols.new': 'Nou protocol',
  'protocols.empty.text':
    'Un protocol defineix les conductes que observes i com les registres. El pots fer servir en tants casos com vulguis.',
  'protocols.search': 'Cercar protocols',
  'protocol.create': 'Crear el protocol',
  'protocol.name': 'Nom del protocol',
  'protocol.name.hint': 'Per exemple: Conductes disruptives a l’aula.',
  'protocol.name.required': 'Escriu un nom per al protocol.',
  'protocol.untitled': 'Protocol sense nom',
  'protocol.description': 'Descripció',
  'protocol.method': 'Mètode de registre',
  'protocol.version': 'Versió {n}',
  'protocol.section.general': 'Informació general',
  'protocol.section.codes': 'Codis de conducta',
  'protocol.duplicate': 'Duplicar',
  'protocol.duplicate.name': '{name} (còpia)',
  'protocol.duplicated': 'Protocol duplicat',
  'protocol.delete': 'Esborrar el protocol',
  'protocol.delete.title': 'Vols esborrar «{name}»?',
  'protocol.delete.text': 'Anirà a la paperera. El pots recuperar durant 30 dies.',
  'protocol.delete.used.one': 'El fa servir {n} cas, que es quedarà sense protocol.',
  'protocol.delete.used.other': 'El fan servir {n} casos, que es quedaran sense protocol.',
  'protocol.deleted': 'Protocol esborrat',

  // Mètodes
  'method.group.continuous': 'Registre continu',
  'method.group.interval': 'Intervals',
  'method.group.multi': 'Diversos alumnes',
  'method.group.abc': 'Episodis i valoracions',
  'method.help.when': 'Quan fer-lo servir',
  'method.help.read': 'Com interpretar-lo',
  'method.mixed': 'Continu mixt',
  'method.mixed.what':
    'Registres en la mateixa graella conductes puntuals, amb un toc, i estats, que s’obren i es tanquen.',
  'method.mixed.when':
    'Quan vols saber quantes vegades passa una conducta, quanta estona dura i en quin ordre apareix respecte de les altres.',
  'method.mixed.read':
    'Dona la informació més completa, però demana més atenció. Amb molts codis alhora és fàcil deixar-se’n algun.',
  'method.event': 'Continu d’esdeveniments',
  'method.event.what': 'Fas un toc cada vegada que passa la conducta.',
  'method.event.when':
    'Per a conductes breus, amb un inici i un final clars, que no passen tan de pressa que no les puguis comptar.',
  'method.event.read':
    'Si les sessions no duren el mateix, compara la taxa per minut i no el recompte.',
  'method.duration': 'Durada',
  'method.duration.what': 'Un toc obre la conducta i un altre la tanca.',
  'method.duration.when':
    'Quan importa més quanta estona dura la conducta que quantes vegades passa.',
  'method.duration.read':
    'Mira alhora el temps total i la durada de cada episodi: deu episodis curts i un de llarg poden sumar el mateix.',
  'method.momentary': 'Mostreig momentani',
  'method.momentary.what':
    'Un avís sona al final de cada interval i marques què passa en aquell instant.',
  'method.momentary.when':
    'Per a conductes que duren, com estar en la tasca, sobretot si has de fer altres coses mentre observes.',
  'method.momentary.read':
    'El percentatge d’intervals estima el percentatge de temps. Les conductes molt breus o poc freqüents s’escapen.',
  'method.partialInterval': 'Interval parcial',
  'method.partialInterval.what':
    'Marques l’interval si la conducta apareix en algun moment, encara que sigui un instant.',
  'method.partialInterval.when':
    'Per a conductes ràpides o difícils de comptar d’una en una, sobretot si l’objectiu és reduir-les.',
  'method.partialInterval.read':
    'Tendeix a sobreestimar el temps que ocupa la conducta. No el llegeixis com a percentatge de temps.',
  'method.wholeInterval': 'Interval total',
  'method.wholeInterval.what': 'Marques l’interval només si la conducta es manté de principi a fi.',
  'method.wholeInterval.when':
    'Per a conductes contínues que es volen augmentar, com treballar sense interrupcions.',
  'method.wholeInterval.read':
    'Tendeix a subestimar el temps real, i més com més llarg és l’interval.',
  'method.plaCheck': 'Mostreig de grup (PLA-check)',
  'method.plaCheck.what':
    'A cada avís comptes quants alumnes del grup fan la conducta en aquell moment.',
  'method.plaCheck.when': 'Per conèixer la implicació de tot el grup sense seguir cada alumne.',
  'method.plaCheck.read': 'Descriu el grup, no els individus: no diu quins alumnes hi participen.',
  'method.scan': 'Escombrat',
  'method.scan.what': 'A cada avís recorres la llista d’alumnes i marques què fa cadascun.',
  'method.scan.when': 'Per comparar diversos alumnes durant la mateixa estona, a l’aula o al pati.',
  'method.scan.read':
    'Cada alumne té poques mostres per sessió. Calen unes quantes sessions per treure’n conclusions.',
  'method.focalRotation': 'Focal per torns',
  'method.focalRotation.what':
    'Observes un sol alumne durant un torn i, en acabar, l’app passa al següent.',
  'method.focalRotation.when': 'Per observar a fons uns quants alumnes en una mateixa sessió.',
  'method.focalRotation.read':
    'Els torns no són simultanis: l’activitat de cada moment pot explicar part de les diferències.',
  'method.comparison': 'Alumne de comparació',
  'method.comparison.what':
    'Alternes l’alumne focal amb un company de referència, per exemple 1 de cada 5 intervals.',
  'method.comparison.when':
    'Per saber si la conducta s’aparta del que és habitual en aquella aula i activitat.',
  'method.comparison.read':
    'La referència és local. Un sol company pot no representar el grup; convé anar-lo canviant.',
  'method.abc': 'ABC estructurat',
  'method.abc.what':
    'Per a cada episodi tries de llistes què ha passat abans, la conducta i què ha passat després.',
  'method.abc.when': 'Per formular una hipòtesi sobre la funció de la conducta.',
  'method.abc.read':
    'Mostra relacions, no causes. Amb menys de 10 episodis, l’evidència és sempre feble.',
  'method.abcNarrative': 'ABC narratiu',
  'method.abcNarrative.what':
    'Escrius cada episodi amb les teves paraules, amb l’hora. Després el pots codificar.',
  'method.abcNarrative.when':
    'En els primers dies, quan encara no saps quines categories necessites.',
  'method.abcNarrative.read':
    'Serveix per explorar. Fins que no es codifica, no es pot quantificar ni comparar.',
  'method.rating': 'Valoració per escala',
  'method.rating.what':
    'Al final de la sessió o de cada franja, valores de l’1 al 5 conductes definides abans.',
  'method.rating.when': 'Per fer un seguiment diari quan no es pot observar de manera contínua.',
  'method.rating.read':
    'És una percepció, no un recompte. Guanya valor si la persona que valora és sempre la mateixa.',

  // Codis
  'code.new': 'Nova conducta',
  'code.new.hint': 'Descriu el que es veu: «s’aixeca de la cadira», no «està nerviós».',
  'code.add': 'Afegir el codi',
  'code.unnamed': 'Codi sense nom',
  'code.name': 'Nom',
  'code.abbreviation': 'Abreviatura',
  'code.kind': 'Tipus',
  'code.kind.point': 'Puntual',
  'code.kind.state': 'Estat, amb durada',
  'code.shortcut': 'Tecla',
  'code.color': 'Color',
  'code.valence': 'València',
  'code.valence.problem': 'Problema',
  'code.valence.alternative': 'Alternativa',
  'code.valence.neutral': 'Neutra',
  'code.valence.problem.hint': 'Es vol reduir. A Evolució, que baixi compta com a millora.',
  'code.valence.alternative.hint': 'Es vol augmentar. A Evolució, que pugi compta com a millora.',
  'code.valence.neutral.hint':
    'Ni es vol reduir ni augmentar. A Evolució, tries tu quina direcció és la bona.',
  'code.valence.problem.more':
    'La conducta que motiva l’observació i que es vol fer baixar, com aixecar-se sense permís o interrompre. L’anàlisi la proposa primer.',
  'code.valence.alternative.more':
    'Una conducta adequada que es vol fer créixer, com demanar torn o treballar en la tasca. Sovint és la que pot ocupar el lloc d’una conducta problema.',
  'code.valence.neutral.more':
    'Ni bona ni dolenta: ajuda a entendre què passa, com que l’adult doni una instrucció o que l’alumne canviï d’espai.',
  'code.definition': 'Definició operativa',
  'code.definition.hint':
    'Què s’ha de veure o sentir per marcar-la. Dues persones han de poder registrar el mateix.',
  'code.inclusion': 'S’hi inclou',
  'code.exclusion': 'No s’hi inclou',
  'code.example': 'Exemple',
  'code.counterexample': 'Contraexemple',
  'code.delete': 'Esborrar el codi',
  'code.deleted': 'Codi «{name}» esborrat',
  'color.steel': 'Blau acer',
  'color.lime': 'Llima',
  'color.chocolate': 'Xocolata',
  'color.emerald': 'Maragda',
  'color.violet': 'Violeta',
  'color.rust': 'Rovell',
  'color.orange': 'Taronja',
  'color.cyan': 'Cian',
  'color.lavender': 'Lavanda',
  'color.navy': 'Blau marí',
  'color.purple': 'Porpra',
  'color.teal': 'Verd blau',

  // Validació de protocols
  'issues.title': 'Revisió del protocol',
  'issues.ready': 'El protocol està complet.',
  'issues.errors': 'Cal corregir',
  'issues.warnings': 'Convé revisar',
  'issue.noName': 'El protocol no té nom.',
  'issue.noCodes': 'Afegeix almenys un codi de conducta.',
  'issue.codeNoName': 'Hi ha un codi sense nom.',
  'issue.codeNoAbbreviation': '«{value}» no té abreviatura.',
  'issue.duplicateName': 'El nom «{value}» està repetit.',
  'issue.duplicateAbbreviation': 'L’abreviatura {value} està repetida.',
  'issue.duplicateShortcut': 'La tecla {value} està assignada a més d’un codi.',
  'issue.noDefinition': '«{value}» no té definició operativa.',
  'issue.pointInDuration':
    '«{value}» és puntual i el mètode mesura durades. Canvia’l a estat o tria el mètode continu mixt.',
  'issue.stateInEvent':
    '«{value}» és un estat i el mètode només compta ocurrències. Tria el mètode continu mixt per mesurar-ne la durada.',
  'issue.tooManyCodes': 'Hi ha {value} codis. Amb més de 12, la fiabilitat del registre baixa.',

  // Configuració
  'settings.title': 'Configuració',
  'settings.appearance': 'Aparença',
  'settings.theme': 'Tema',
  'settings.theme.system': 'Del sistema',
  'settings.theme.light': 'Clar',
  'settings.theme.dark': 'Fosc',
  'settings.textSize': 'Mida del text',
  'settings.look': 'Estil',
  'settings.look.soft': 'Suau',
  'settings.look.classic': 'Clàssic',
  'settings.accent': 'Color',
  'settings.accent.violet': 'Violeta',
  'settings.accent.coral': 'Corall',
  'settings.accent.turquoise': 'Turquesa',
  'settings.data': 'Dades en aquest dispositiu',
  'settings.storage.used': 'Espai ocupat: {size} MB.',
  'settings.storage.persisted':
    'El navegador conservarà les dades encara que falti espai al dispositiu.',
  'settings.storage.notPersisted':
    'Si falta espai al dispositiu, el navegador podria esborrar les dades.',
  'settings.storage.protect': 'Protegir les dades',
  'settings.storage.refused':
    'El navegador no ho ha permès. Sol acceptar-ho quan l’app està instal·lada.',
  'settings.install': 'Instal·lar l’app',
  'settings.install.text':
    'Instal·lada, PUPIL s’obre com qualsevol altra aplicació i funciona sense connexió. A l’ordinador i a Android, si no veus el botó, obre el menú del Chrome o de l’Edge i tria l’opció d’instal·lar o d’afegir a la pantalla d’inici. A l’iPhone, obre el menú Compartir del Safari i tria «Afegir a la pantalla d’inici».',
  'settings.trash.count.one': '{n} element',
  'settings.trash.count.other': '{n} elements',
  'settings.wipe': 'Esborrar totes les dades',
  'settings.wipe.text':
    'S’esborraran tots els casos, els protocols i la configuració d’aquest dispositiu. No es pot desfer.',
  'settings.wipe.type': 'Escriu {word} per confirmar-ho',
  'settings.wipe.word': 'ESBORRAR',
  'settings.wipe.done': 'S’han esborrat totes les dades',
  'settings.version': 'PUPIL {version}',
  'feedback.title': 'Suggeriments i errors',
  'feedback.text':
    'Has trobat un error o tens una idea per millorar PUPIL? Explica què feies, què esperaves i què ha passat. No hi posis noms ni dades d’alumnes.',
  'feedback.github': 'Escriure-ho a GitHub',
  'feedback.github.text':
    'Obre una incidència pública al repositori de PUPIL. Cal un compte de GitHub.',
  'feedback.email': 'Enviar un correu',
  'feedback.email.copy': 'Copiar l’adreça de correu',
  'feedback.email.copied': 'Adreça copiada',
  'feedback.subject': 'PUPIL {version}: suggeriment o error',
  'feedback.body':
    'Què feies?\n\n\nQuè esperaves que passés?\n\n\nQuè ha passat?\n\n\n---\nVersió: PUPIL {version}\nDispositiu (ordinador, mòbil o tauleta) i navegador: \n',
  'credits.author': '© 2026 Víctor Moreno de\u00a0la\u00a0Torre',
  'credits.role': 'Psicòleg i orientador educatiu',
  'credits.code': 'Codi: MIT',
  'credits.content': 'Continguts: CC BY 4.0',
  'credits.version': 'v{version}',

  // Paperera
  'trash.title': 'Paperera',
  'trash.text': 'Els elements s’esborren definitivament al cap de 30 dies.',
  'trash.empty': 'La paperera és buida',
  'trash.kind.case': 'Cas',
  'trash.kind.protocol': 'Protocol',
  'trash.kind.subject': 'Subjecte',
  'trash.kind.phase': 'Fase',
  'trash.deletedOn': '{kind} esborrat el {date}',
  'trash.restore': 'Recuperar',
  'trash.restoreItem': 'Recuperar {name}',
  'trash.restored': 'S’ha recuperat «{name}»',
  'trash.purge': 'Esborrar definitivament',
  'trash.purgeItem': 'Esborrar definitivament {name}',
  'trash.purge.title': 'Vols esborrar «{name}» per sempre?',
  'trash.purge.text': 'No es pot desfer.',
  'trash.purge.case':
    'S’esborraran també els subjectes, les fases i les sessions del cas. No es pot desfer.',
  'trash.unnamed': 'Sense nom',

  // Privadesa
  'privacy.title': 'Privadesa',
  'privacy.where': 'On es guarden les dades',
  'privacy.where.text':
    'Tot el que escrius es guarda només en aquest navegador i en aquest dispositiu. PUPIL no té servidor, no envia res per internet i no fa servir galetes ni cap eina de seguiment.',
  'privacy.who': 'Qui les pot veure',
  'privacy.who.text':
    'Qualsevol persona que pugui fer servir aquest dispositiu amb la teva sessió oberta. Protegeix el dispositiu amb contrasenya i no el deixis amb la sessió iniciada.',
  'privacy.lock': 'Contrasenya i xifratge',
  'privacy.lock.text':
    'Des de Configuració pots posar una contrasenya a PUPIL. Llavors, els noms, les conductes, els comentaris i la resta del contingut queden xifrats al dispositiu. Continuen a la vista les dades internes que calen per ordenar i buscar: quants elements hi ha, la data de cada sessió i l’instant de cada registre. Una contrasenya curta es pot endevinar provant: com més llarga, millor.',
  'privacy.names': 'Codis en lloc de noms',
  'privacy.names.text':
    'Identifica els alumnes amb un codi, com ara A01, i guarda la correspondència amb el nom fora de l’app, on el centre tingui la documentació confidencial.',
  'privacy.backup': 'Còpies de seguretat',
  'privacy.backup.text':
    'Si esborres les dades del navegador o perds el dispositiu, no es poden recuperar. Des de Configuració pots fer una còpia en un fitxer. Posa-hi contrasenya si l’has de guardar fora d’aquest dispositiu: sense, qualsevol que tingui el fitxer el pot llegir.',
  'privacy.delete': 'Esborrar les dades',
  'privacy.delete.text':
    'Pots esborrar un cas des de la seva fitxa i, després, definitivament des de la paperera. Des de Configuració pots esborrar-ho tot d’un sol cop.',
} as const;
