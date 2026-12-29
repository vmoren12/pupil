# Registre del procés

Aquest document explica com es construeix PUPIL: què s'ha fet a cada fase, quines decisions s'han pres, quins problemes han sortit i què queda pendent. El punt de partida és el document «Prompt per construir l'aplicació d'observació conductual», que demana cinc fases i aturar-se al final de cadascuna per revisar-la.

| Fase                   | Estat                                                    |
| ---------------------- | -------------------------------------------------------- |
| 1. Base                | Feta                                                     |
| 2. Registre            | Feta                                                     |
| 3. Plantilles i Excel  | Feta. La persona responsable ha validat les plantilles   |
| 4. Anàlisi             | Feta                                                     |
| 5. Informes i poliment | Feta. Falten les proves amb dispositius i persones reals |

Totes les fases són del 17 de desembre de 2026. Després de la segona es va demanar acabar-ho tot sense aturades, i la resta s'ha fet seguida. També es va concretar que l'app es farà servir sobretot amb ordinadors i mòbils, i que les tauletes són Android.

## Fase 1. Base

> L’aspecte descrit aquí es va refer a la fase 2, i la pantalla d’anàlisi buida es va treure. Les xifres de proves són les d’aquell moment.

**Criteri del prompt:** «Es pot crear un cas i un protocol, tancar l'app i recuperar-los.» Es compleix. Una prova automàtica ho fa amb el Chrome de veritat: crea les dades, tanca el navegador del tot, el torna a obrir i comprova que hi siguin.

### Què s'ha fet

1. **Preparació.** L'ordinador no tenia Node.js. Se n'ha baixat una còpia portàtil del web oficial, se n'ha verificat la suma SHA-256 i s'ha deixat a `.eines/node`, sense instal·lar res al sistema.
2. **Model de dades.** Totes les entitats del prompt estan definides, també les de les fases següents (sessions, esdeveniments, intervals i comentaris), per no haver de refer la base de dades més endavant.
3. **Persistència.** Desament automàtic, paperera de 30 dies, esborrat complet i migracions de l'esquema.
4. **Sistema de disseny.** Temes clar i fosc, mida de text fins al 200%, components accessibles i disposicions per a mòbil, tauleta i escriptori.
5. **Pantalles.**
   - Inici, amb una guia de dos passos fins que hi ha un protocol i un cas.
   - Casos: dades, subjectes i fases sobre una línia de temps.
   - Protocols: nom, descripció, mètode i codis amb definició operativa. Una revisió contínua assenyala què falta.
   - Configuració, paperera i privadesa.
   - Anàlisi, de moment només amb un text que explica que encara no hi ha sessions.
6. **Funcionament sense connexió.** L'app s'instal·la i funciona sense xarxa.

### Decisions de disseny

- **Color.** Fons blanc, text quasi negre i un sol accent, verd pissarra. Els únics colors vius són els dels codis de conducta.
- **L'etograma com a motiu.** A les llistes, un codi d'estat es dibuixa com una barra llarga i un de puntual com una marca curta, igual que a la línia de temps on es registraran.
- **Paleta calculada.** Els 12 colors dels codis s'han obtingut amb un programa que maximitza la diferència entre ells amb visió normal i amb tres tipus de daltonisme simulats. Una prova impedeix que algú hi posi un color que es confongui. Tot i això, cap codi depèn només del color: sempre porta l'abreviatura.
- **Files en lloc de targetes.** Caben més casos a la pantalla i es llegeixen de dalt a baix.

### Decisions de contingut

- Cada un dels 13 mètodes de registre té la seva explicació: què és, quan fer-lo servir i com interpretar-lo. **Convé que les revisi algú de l'equip d'orientació.**
- L'app avisa, sense bloquejar, si un codi d'alumne sembla un nom real. Compara el text amb una llista de noms freqüents i, per tant, no els detecta tots.
- La pàgina de privadesa diu clarament que, en aquesta versió, les dades no estan xifrades, que no hi ha PIN i que no es poden fer còpies.

### Problemes trobats

| Problema                                                                              | Com s'ha trobat            | Solució                                                    |
| ------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------- |
| Si es recarregava la pàgina just després d'escriure, l'últim canvi es perdia          | Prova automàtica           | Diari de seguretat que es recupera en tornar a obrir l'app |
| Després de crear un element, el focus del teclat no anava al títol                    | Prova automàtica           | Corregit el càlcul de la primera pantalla                  |
| Al mòbil, les dates de les fases sortien tallades                                     | Revisió visual de captures | Nova graella, amb una amplada mínima per a les dates       |
| «Configuració» quasi tocava la vora en pantalles de 360 px                            | Revisió visual de captures | Text una mica més petit a la navegació inferior            |
| Vitest no arrencava si la carpeta s'obria com a `c:\` en minúscula, com fa el VS Code | En executar les proves     | `scripts/vitest.mjs` corregeix la ruta                     |

### Comprovacions

`npm run verifica` executa format, lint, tipus, compilació i proves:

- **56 proves unitàries:** regles de protocols, casos i fases amb resultats calculats a mà, repositoris, paperera, versions, migracions, diari, paleta, textos, absència d'emojis i d'adreces externes.
- **18 proves al navegador:**
  - Persistència: tancament complet, recàrrega immediata, manca d'espai i ús sense connexió.
  - Privadesa: cap petició a fora.
  - Accessibilitat: cap error d'axe a cap pantalla, en clar i en fosc.
  - Disposició: res no desborda a 360, 768, 1024 i 1280 px, amb text al 100% i al 200%.

**No s'ha comprovat:**

- Cap dispositiu físic, ni Safari ni Firefox. Les proves es fan amb Chrome d'escriptori, simulant les mides de pantalla.
- Cap lector de pantalla real.
- Lighthouse, que el prompt situa a la fase 5.

### Diferències respecte del prompt

- **«Nova observació» no hi és.** No hi ha cap registre per obrir. S'hi posarà a la fase 2, en lloc de mostrar ara un botó que no fa res.
- **No hi ha selector d'idioma**, perquè només hi ha català. Els textos ja estan separats del codi.
- **L'editor de protocols és parcial.** El prompt situa l'editor complet a la fase 2.
- **L'app no diu encara si un cas arriba al màxim de 35 subjectes.** El límit és per sessió i es comprovarà en preparar-la.

## Fase 2. Registre i redisseny

En acabar la fase 1 es va demanar continuar amb criteri tècnic propi, sense seguir el prompt al peu de la lletra, i refer el disseny: més treballat, amb botons més petits, icones sempre que fos possible i desplegables nous.

### Redisseny

| Què                | Abans                         | Ara                                                                                                                                       |
| ------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Botons i camps     | 44 px o més a tot arreu       | 36 px amb ratolí i 44 px amb els dits. Els botons de registre continuen sent grans, 56 px com a mínim, perquè es toquen sense mirar       |
| Icones             | Només a la navegació          | A tots els botons, pestanyes, apartats i mètodes. El tema es canvia amb tres icones, sempre a la vista. No hi ha cap emoji                |
| Desplegables       | Els del navegador             | Propis, amb icona, color o descripció de cada opció. Funcionen amb el teclat i escrivint les primeres lletres. Al mòbil pugen des de baix |
| Pantalles llargues | Tot seguit en una sola pàgina | Pestanyes als casos i als protocols. Les accions poc freqüents són en un menú                                                             |
| Fons               | Blanc, amb línies             | Fulls blancs sobre un fons lleugerament verd                                                                                              |
| Inici              | Guia de dos passos            | Un exemple d’etograma i totes les plantilles, a un toc                                                                                    |

Es mantenen un sol color d'accent, els colors vius reservats als codis i l'etograma com a motiu visual.

### Què s'ha fet

1. **Preparació.** Es tria protocol o plantilla, cas i alumnes. L'app omple la resta amb el que es va fer servir l'última vegada. Des d'Inici es comença a registrar amb dos tocs.
2. **Registre amb els 13 mètodes:** continu, durada, intervals, alumne de comparació, escombrat, rotació, mostreig de grup, ABC i valoració. Tots es poden provar sense desar res.
3. **Mentre es registra:** pausa, desfer, comentaris, tecles, avisos amb so i vibració, i detalls en mantenir premut un botó. Cap finestra no tapa els botons.
4. **Recuperació.** Cada toc es desa a l'instant. Si l'app es tanca, en tornar-hi es pot continuar o acabar la sessió on era. El temps que l'app ha estat tancada no compta.
5. **Revisió.** Línia de temps amb marques que es poden arrossegar, resum per conducta, correcció d'esdeveniments i historial de canvis. També es pot introduir una sessió ja passada.
6. **Editor complet de protocols:** paràmetres, grups, modificadors, variables i llistes ABC.
7. **Avançat de la fase 3:** 10 plantilles i còpies de seguretat, amb contrasenya opcional. Amb contrasenya, el fitxer es xifra amb AES-GCM.

### Decisions pròpies

- **S'han avançat les plantilles.** Sense plantilles, el primer registre exigia redactar un protocol sencer.
- **S'han avançat les còpies.** Ara que es registren sessions, perdre el dispositiu vol dir perdre feina.
- **No hi ha PIN** (ja no és així: vegeu la fase 5). Les dades del navegador no estan xifrades. Un PIN només taparia la pantalla i faria creure que estan protegides. Per fer-ho bé cal xifrar tota la base de dades.
- **«Anàlisi» ha sortit del menú** fins que hi hagi alguna cosa a ensenyar. El seu lloc l'ocupa «Sessions».
- **Un interval sense marcar vol dir absència de la conducta**, però només quan s'observa un sol alumne. Amb diversos alumnes pot voler dir que no s'ha arribat a mirar i, per tant, no compta.
- **La sessió guarda una còpia del protocol.** Canviar el protocol més endavant no altera les sessions fetes.
- **Les correccions queden a l'historial.** El que es desfà durant el registre, no.

### Problemes trobats

| Problema                                                                          | Com s'ha trobat            | Solució                                                             |
| --------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------- |
| En corregir o esborrar un esdeveniment, es desava bé però la pantalla no canviava | Prova automàtica           | La funció que tradueix errors feia perdre el fil a la base de dades |
| Desfer el tancament d'una conducta esborrava el comentari escrit després          | Relectura del codi         | Desfer només reverteix el que havia canviat l'acció                 |
| Una sessió interrompuda només es trobava a la llista de sessions                  | Prova automàtica           | Avís a Inici amb un enllaç per tornar-hi                            |
| Al mòbil, la pàgina d'una sessió era més ampla que la pantalla                    | Revisió visual de captures | Les taules retenen el seu contingut                                 |
| Amb el text al 200% se sortien de lloc botons, taules i formularis                | Mesura automàtica          | Les columnes depenen de l'espai real                                |
| Les pestanyes no responien a les tecles Inici i Fi                                | Prova automàtica           | Afegides                                                            |

### Comprovacions

`npm run verifica` passa sencer, amb **105 proves unitàries** i **34 al navegador**. Les principals novetats:

- El resum es compara amb valors calculats a mà: freqüència, taxa, durades, latència i percentatges. Inclou sessions buides, de durada zero, amb pauses i amb diversos alumnes.
- Pausa, recuperació, continuació, correcció, sessió ja passada i còpia xifrada es proven de punta a punta.
- Les 10 plantilles són completes, i es poden obrir i acabar sense errors.
- Axe no troba cap error en 31 estats de pantalla, en clar i en fosc.
- Res no desborda a 360, 768, 1024 i 1366 px, amb text al 100% i al 200%.

**No s'ha comprovat:**

- Cap dispositiu físic, ni Safari ni Firefox. Importa sobretot per al so, la vibració i l'apagada de la pantalla durant el registre.
- Cap lector de pantalla real, ni Lighthouse.
- Cap observació real a l'aula. La mida i l'ordre dels botons s'haurien de validar fent-ne una.

## Fase 3. Fitxers

### Què s'ha fet

1. **Importar protocols** des d'Excel, OpenDocument, CSV o un fitxer de PUPIL. L'app ensenya què ha llegit, què ha corregit i què cal revisar abans de desar res.
2. **Plantilla d'Excel** per omplir, amb llistes desplegables i un full d'instruccions.
3. **Exportar un cas** a Excel, CSV o en format de PUPIL, amb contrasenya opcional.
4. **Importar sessions** fetes amb altres programes: l'app proposa què hi ha a cada columna i es pot corregir.
5. **Obrir un cas** en un altre dispositiu. Es fusiona amb el que ja hi ha.

### Decisions pròpies

- **Els fitxers d'Excel els escriu codi propi.** La versió lliure de SheetJS no pot desar llistes desplegables ni formats. Només es fa servir per llegir, i es carrega quan cal.
- **El CSV fa servir punt i coma i coma decimal**, que és el que espera l'Excel en català. Un text que comença per `=` es neutralitza perquè no s'executi com a fórmula.
- **Un cas exportat té el mateix format que una còpia de seguretat.** Així hi ha un sol lector, ja provat.

### Problemes trobats

| Problema                                                             | Com s'ha trobat         | Solució                                       |
| -------------------------------------------------------------------- | ----------------------- | --------------------------------------------- |
| El temps per registrar d'un protocol es perdia en passar per l'Excel | Prova d'anada i tornada | Columna nova a la plantilla                   |
| Els termes ABC escrits de manera diferent no es reconeixien          | Prova unitària          | Es reconeixen per la primera lletra del tipus |

## Fase 4. Anàlisi

### Què s'ha fet

1. **Sis apartats:** resum, evolució, funcional, seqüències, acord i grup, amb filtres de subjecte, fase, context i sessió.
2. **Cada figura es llegeix sola.** El títol diu què s'ha trobat, la frase en dona les xifres i un botó explica la mesura. Totes tenen taula i es poden baixar en PNG o SVG.
3. **Mode expert** per a les seqüències i els índexs que necessiten formació.
4. **Dades d'exemple:** dos casos inventats, amb sessions, fases i dos observadors.
5. **Document de mètode**, amb fórmules, límits i referències. És a [METODOLOGIA.md](METODOLOGIA.md) i també dins l'app.

### Decisions pròpies

- **Els gràfics són propis, en SVG.** Així comparteixen colors, textos i taules amb la resta, i cap llibreria no fa créixer l'app.
- **Les conclusions porten avisos.** Amb poques sessions o pocs episodis, l'app ho diu al costat del resultat.
- **L'anàlisi ABC proposa una hipòtesi**, editable i sempre presentada com a hipòtesi. Els llindars d'evidència són una regla pràctica pròpia i el document de mètode ho diu.
- **Els residus es corregeixen quan no es compten les repeticions.** La fórmula habitual deixa de ser certa amb la diagonal buida.
- **De dues sessions simultànies només en compta una**, perquè cada conducta no surti dues vegades.

## Fase 5. Informe i poliment

### Què s'ha fet

1. **Informe en A4** amb les figures triades, definicions, sessions, interpretació i recomanacions. Es desa en PDF des de la impressió del navegador.
2. **Contrasenya amb xifratge de debò.** És opcional. Bloca l'app en obrir-la, en prémer un botó o quan fa estona que no es toca, però mai durant un registre.
3. **Benvinguda** de tres pantalles, que es pot ometre.
4. **Guia d'ús** dins l'app. És el mateix text que [GUIA.md](GUIA.md): només cal mantenir-lo en un lloc.
5. **Càrrega per parts.** El codi principal ha passat de 761 a uns 690 kB. Anàlisi, informe, fitxers i ajuda es carreguen quan s'obren, i també funcionen sense connexió.
6. **Classes de fins a 35 alumnes.** Al mòbil, la llista es fa d'una sola fila i segueix l'alumne que toca.

### Com funciona el xifratge

- Una clau aleatòria xifra cada fila de la base de dades amb XChaCha20-Poly1305. La clau es guarda tancada amb la contrasenya (PBKDF2, 600.000 iteracions, i AES-GCM).
- El xifratge és just a sobre d'IndexedDB. La resta de l'app no en sap res, i per això no hi ha cap pantalla que se'l pugui saltar.
- **Queda sense xifrar** el que la base de dades necessita per buscar: identificadors, data de cada sessió i instant de cada registre. La pàgina de privadesa ho diu. Tampoc no es xifren les preferències, que inclouen el nom de qui observa.
- Posar, canviar o treure la contrasenya és tot o res. Si s'interromp, les dades queden com estaven.
- Blocar és recarregar la pàgina: així la clau i les dades desapareixen de la memòria.
- Si s'oblida la contrasenya, no hi ha cap manera d'entrar. Només es pot esborrar tot i recuperar una còpia.
- **Límit per a versions futures:** una actualització que hagi de transformar contingut xifrat ho haurà de fer després de desblocar, i no en obrir la base de dades.

### Problemes trobats

| Problema                                                                            | Com s'ha trobat                | Solució                                    |
| ----------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------ |
| Si el navegador no pot emetre so, la sessió no començava                            | Proves amb el motor del Safari | Sense so, el registre continua igual       |
| Amb 35 alumnes, els botons de conducta quedaven fora de la pantalla                 | Prova amb una classe sencera   | Llista d'una fila i línia de temps amagada |
| Amb el text al 200% en un mòbil estret, sobresortien l'anàlisi, l'informe i la guia | Mesura automàtica              | Les columnes s'apilen                      |
| A l'anàlisi, els títols saltaven un nivell                                          | Axe                            | Corregit                                   |
| La icona de configuració s'encavalcava amb el selector de tema                      | Revisió visual                 | La capçalera passa a dues files            |

### Comprovacions

`npm run verifica` passa sencer, amb **158 proves unitàries** i **43 al navegador**.

- Axe no troba cap error en 43 estats de pantalla, en clar i en fosc.
- Res no desborda a 360, 768, 1024 i 1366 px, amb text al 100% i al 200%.
- El registre, la persistència, la contrasenya, els fitxers i l'informe també passen amb el **Firefox** i amb **WebKit**, el motor del Safari. Es van executar a part: no formen part de `verifica`.
- La prova que tanca el Chrome i recupera les dades va esgotar el temps una vegada. Repetida 12 vegades, va passar sempre. Ara té més marge.
- Els valors de les anàlisis es comparen amb càlculs fets a mà.

**No s'ha comprovat:**

- **Cap dispositiu físic.** Importa sobretot per al so, la vibració i la pantalla encesa durant el registre.
- **Obrir els fitxers amb l'Excel.** L'estructura és vàlida i un altre lector els obre bé, però no s'ha pogut provar amb el programa.
- **Cap lector de pantalla real.**
- **Cap observació real a l'aula**, ni cap auditoria de seguretat externa del xifratge.

## Canvis després de la primera prova

Quatre peticions després de provar-la en local.

### Historial dels detalls durant l'observació

- **El plafó de detalls mostra tot el que s'ha registrat.** Sota el nom de la conducta hi ha l'anterior, el següent i la posició («3 de 7»). A baix, la llista sencera, el més recent al damunt, amb l'antecedent, la conseqüència i el comentari de cadascun. Els que encara no en tenen diuen «Sense detalls».
- **La línia de temps respon.** Amb un registre obert, les files creixen una mica, la marca triada queda envoltada del color principal i les altres conductes perden el color. Si el registre és més antic que el que es veu, la línia de temps hi va. Tocar una marca obre els seus detalls.
- **La línia de temps conté tota la sessió.** Es veuen els dos últims minuts (o vint intervals) i es pot desplaçar enrere, amb el dit, el ratolí o el teclat. Segueix el present mentre no s'hi torni enrere a mà, i hi torna en tancar els detalls. A l'ordinador, les files són més gruixudes (10 px) i hi ha un eix de temps. Al mòbil no hi ha eix: l'espai és per als botons.
- **«Registrat fins ara» comença plegat.** Ocupava massa lloc i les fletxes ja permeten passar d'un registre a l'altre. Si s'obre, es manté obert fins que s'acaba la sessió.
- **El botó Detalls porta la marca del codi** de l'última conducta (o de la que és oberta) i el seu nom a sota, com Desfer. Prémer-lo amb el plafó obert el tanca.
- Ara la línia de temps també surt en l'ABC: és on més s'omplen antecedents i conseqüències.
- A l'ordinador, el plafó ocupa tota l'alçada, també al costat de la línia de temps. El nom i les fletxes queden a dalt i l'historial a baix, amb alçada fixa. Entremig, els camps es desplacen sols i no queden mai tapats. Al mòbil, tot el plafó es desplaça.
- La zona dels botons de registre es pot enfocar amb el teclat. Quan no hi cap, s'ha de poder desplaçar sense ratolí, també abans que hi hagi cap botó actiu, com en l'escombrat.

### Aspecte

- **Color principal: salmó rosat** (`#b5405a`; en fosc, `#ff9cae`). Es van provar abans un gerd i un salmó torrat. Aquest queda entre tots dos, més a prop del gerd. Cap dels dotze colors dels codis és d'aquest to. Un rosa més clar no arriba a 4,5:1 com a text sobre blanc. Els grisos tenen un punt rosat a joc. El color de perill és vermelló (`#b23c00`), que tira a taronja, perquè esborrar no s'assembli a l'acció principal. Tots els textos superen 4,5:1.
- **Botons i camps amb cantonades rectes**, també els interruptors, les fitxes i les marques dels codis. Els contenidors (seccions, diàlegs, avisos) mantenen un arrodoniment de 6 px.
- **El tema només es canvia a Configuració**: ja no és ni a la barra lateral ni a la barra de dalt del mòbil.
- **Peu d'autoria al menú lateral de l'ordinador**: nom, professió, llicències (codi MIT, continguts CC BY 4.0) i versió, que surt del `package.json`. A la columna estreta (de 768 a 1199 px) només hi caben el nom i la versió. Els fitxers `LICENSE` i `LICENSE-CONTINGUTS.md` ara també porten el nom de l'autor.
- Les icones de la PWA s'han tornat a generar amb el color nou.

### Comprovacions

158 proves unitàries i 44 al navegador, totes bé. També s'ha provat a mà una sessió de cinc minuts, amb el rellotge accelerat: la línia de temps segueix el present, va al registre triat i hi torna en tancar. La nova prova completa els detalls d'un registre anterior des de la llista i les fletxes. Axe també revisa ara el registre amb l'historial obert, en clar i en fosc.

## Nom, logotip i publicació (1.1.0)

- **Nom: PUPIL.** Fins aquí l'app es deia Observia; aquest document ja fa servir el nom nou.
- **Logotip:** una P de traç arrodonit. La corba de baix fa de nas i el bucle, d'ull, amb una pupil·la i una espurna. Es llegeix fins a 16 px. És el mateix SVG a la pestanya, a la barra lateral, a la pantalla de bloqueig i a les icones de la PWA.
- **Identificadors interns** (base de dades, preferències, formats de fitxer) passen a `pupil`. Les còpies de seguretat i els protocols exportats amb el format `observia-*` es continuen llegint, i hi ha proves que ho comproven. Les dades que hi hagués al navegador amb el nom anterior no es traspassen: l'app no s'havia publicat, de manera que només afecta proves locals.
- **Publicació:** a <https://vmoren12.github.io/pupil/>, amb GitHub Pages. A cada canvi a `main`, una acció de GitHub passa el lint i les proves unitàries, compila i publica. Una altra acció passa totes les proves, també les del navegador, a cada canvi i a cada petició d'incorporació.
- **Repositori:** guia per contribuir, codi de conducta, política de seguretat amb avisos privats, plantilles d'incidència i de petició, registre de canvis i actualitzacions mensuals de dependències amb Dependabot. Les plantilles recorden que no s'hi han de posar mai dades d'alumnes.
- El document de partida (el prompt) es queda fora del repositori.

## La línia del present (1.2.0)

Tres peticions després de fer-la servir al mòbil i a l'ordinador.

- **Una línia fixa al centre marca el moment present.** La línia de temps funciona com una cinta que passa per sota de la línia, de dreta a esquerra. Cada registre apareix a la línia i se'n va cap a l'esquerra; una conducta d'estat creix fins a la línia mentre dura. A la dreta hi ha el minut que encara no ha passat, esvaït, i a l'esquerra del començament no hi ha res. Abans, el present era a la vora dreta i la franja saltava un cop per segon: costava veure on queia cada registre. Ara la cinta s'actualitza quatre cops per segon i llisca. La finestra és la mateixa (dos minuts, o vint intervals), però se'n veu la meitat cap enrere i la meitat cap endavant.
- **La línia no fa trampa.** Si es desplaça la cinta enrere, la línia es mou amb el seu moment, no es queda al centre marcant un temps que no és el present. Mentre es mira enrere apareix un botó a la dreta, «Tornar al moment present». Tancar els detalls també hi torna.
- **La cinta va de punta a punta** de la pantalla, sense marges, perquè la línia quedi exactament al mig.
- **La línia no es mou gens.** A la primera versió era dins de la cinta i tremolava un píxel amunt i avall a cada actualització, perquè el navegador arrodoneix el desplaçament a píxels sencers. Ara, mentre se segueix el present, la línia i el tram esvaït del futur no són dins de la cinta: són quiets al centre de la franja, i la cinta s'hi alinea. Mesurada a cada actualització des del començament, la línia queda sempre al mateix píxel. Quan es mira enrere, tornen a anar amb la cinta.
- **Marques més grans.** Al mòbil, files de 9 px i marques de 5 px d'ample (abans, 6 i 3). A l'ordinador, files de 13 px i marques de 7 px (abans, 10 i 3). Amb un registre obert, les files creixen 4 px més.
- **L'avís de prova al mòbil** és més petit i va a la cantonada superior dreta, al costat del títol, amb més aire sobre el rellotge i els botons. Si no hi cap (amb el text al 200 %), passa a la línia de sota en lloc d'esborrar el títol. Pausa i Acabar mantenen la mida: són els botons que no es poden fallar.

159 proves unitàries i 44 al navegador, totes bé. També s'ha provat amb el rellotge accelerat en mode continu i per intervals, al mòbil (360 i 390 px) i a l'ordinador (1024 i 1366 px), en clar i en fosc.

### Ajustos (1.2.2)

- **L'avís de pausa diu només «Sessió en pausa».** La segona frase («El temps no compta») sobrava: el rellotge aturat ja ho diu.
- **L'eix de temps també surt al mòbil**, amb una marca cada 30 segons. Ocupa una línia de text petit i fa més fàcil situar cada registre respecte de la línia del present.
- **Fins a 24 files a la línia de temps.** Abans s'amagava amb més de 16, i un protocol de 20 conductes es quedava sense línia de temps. Ara, a partir de 13 files, s'aprimen (5 px al mòbil, 8 px a l'ordinador) perquè no s'enduguin l'espai dels botons. Amb més de 24 (una classe sencera com a subjectes) continua amagada.
- Per provar-ho s'ha fet un protocol de 20 conductes en quatre grups, que no forma part de l'app ni del repositori: s'importa a mà.

### Moviment continu (1.2.3)

- **S'aturava cada 30 segons.** Quan una etiqueta de l'eix (1:00, 1:30…) entrava per la vora dreta, la meitat del text sortia de la cinta i el navegador allargava l'espai desplaçable uns 15 px. Com que la cinta s'alineava amb el final d'aquest espai, saltava endavant i es quedava quieta més d'un segon, fins que l'etiqueta tornava a cabre. Ara l'eix retalla les etiquetes de les vores i la posició es calcula a partir del temps, no del final de l'espai desplaçable.
- **Ara llisca fotograma a fotograma.** Abans avançava quatre cops per segon, a salts de 3 px. El navegador només desplaça a píxels sencers, i al mòbil això vol dir un salt de píxel cada terç de segon. Ara, a cada fotograma, el desplaçament fa els píxels sencers i una translació fa la resta. El contingut (marques i barres) es redibuixa deu cops per segon i la cinta arriba un segon més enllà del present, perquè sempre hi hagi on avançar. Mesurat a passos de 50 ms des del començament, travessant el 0:30 i l'1:00: avança sempre el mateix tros i la línia del present no es mou ni un píxel.
- **No se'n va del present per error.** Com que ara la cinta es mou sola a cada fotograma, s'ha de distingir quan la desplaça la persona. Amb el dit o el ratolí a sobre, s'espera. Amb la roda, el teclat o el dit cap enrere, deixa de seguir el present i apareix el botó per tornar-hi. Si el plafó de detalls estreny la cinta, o es toca una marca recent, continua seguint-lo.

## Logotip nou i grups de codis (1.3.0)

- **Logotip nou** (`pupil-02.svg`, de l'autor): una P de traç gruixut i cantonades rectes, amb l'ull dins del bucle, sobre un quadrat salmó rosat sense arrodonir, a joc amb els botons. Substitueix `public/icona.svg`. L'script de les icones ara llegeix la mida i el color de fons del mateix SVG, i l'emmascarable deixa un marge del 10 % perquè el dibuix quedi dins de la zona segura d'Android.
- **Els interruptors dels grups s'expliquen.** Sota «Només una alhora»: quan comença una conducta d'estat del grup, la que durava s'acaba sola. Sota «Sempre n'hi ha una»: tornar a tocar la que dura no l'atura, només s'acaba quan en comença una altra. Són les dues regles que aplica el registre. L'ajuda és part de la descripció accessible de l'interruptor.
- **Esborrar un grup es pot desfer**, com un codi: l'avís porta «Desfer», que torna el grup al mateix lloc, amb el nom i les opcions, i hi torna a posar les conductes que en formaven part (si no s'han canviat de grup mentrestant).

45 proves al navegador (una de nova, per a desfer un grup) i 159 unitàries, totes bé.

## Grups de codis més nets (1.3.1)

Amb l'ajuda enganxada a cada interruptor, cada un ocupava una columna alta i el bloc quedava desordenat. Ara el nom i els interruptors van en una sola filera, i les dues ajudes, en lletra petita i encapçalades pel nom de l'interruptor, en una filera a sota. Cada ajuda continua sent la descripció accessible del seu interruptor. Al mòbil no hi caben de costat amb l'etiqueta al davant, així que l'etiqueta va a sobre i els dos interruptors fan dues columnes; amb el text al 200 % passen a una columna. L'interruptor ja no porta ajuda pròpia: la rep per `describedBy`.

## Grups de codis: ajudes un sol cop (1.3.2)

- **Les ajudes surten una vegada**, sota la descripció dels grups: repetides a cada grup, amb dos o tres grups ja eren soroll. Cada interruptor de cada grup apunta a la mateixa ajuda com a descripció accessible.
- **«Sempre n'hi ha una» sempre es veu.** Abans desapareixia quan «Només una alhora» estava apagat, i la filera canviava de forma. Ara es veu desactivat (etiqueta grisa, interruptor esvaït), però es pot tocar: no canvia i un avís diu «Per fer servir «Sempre n'hi ha una», primer cal activar «Només una alhora».». Es marca amb `aria-disabled` i no amb `disabled`, perquè un control desactivat de debò no rep el toc i no es podria explicar res. L'ajuda també ho diu.

## Suggeriments, IA i conductes amb durada (1.4.0)

- **Grups al mòbil, en una filera.** La paperera passa dins de la filera dels interruptors: al mòbil, les dues etiquetes van a sobre dels interruptors, en dues columnes, i la paperera al costat.
- **Marca de durada.** Al registre continu, els botons de les conductes d’estat porten el mateix rellotge que les identifica a l’editor de protocols, petit a la cantonada de baix a la dreta. No hi diu res de més (el recompte i el temps obert ja ocupen la cantonada de dalt), però distingeix d’un cop d’ull què s’ha de tancar. Per als lectors de pantalla, el nom del botó hi afegeix «(amb durada)». Als mètodes per intervals no hi surt: allà tots els botons es comporten igual.
- **Adaptar una graella amb IA.** A Importar, una secció «Graella pròpia» obre una finestra amb quatre passos i el botó «Copiar el prompt». El prompt no es mostra (seria una paret de text), però es copia sencer. Demana a la IA dos passos: primer un resum del que ha trobat, de com ho adaptarà i dels dubtes, i esperar confirmació; després un sol bloc JSON del format `pupil-protocol`. Hi descriu tots els camps, els mètodes amb els seus paràmetres, la paleta de colors i normes: sense dades d’alumnes, definicions operatives, no inventar conductes. Una prova unitària comprova que l’exemple del prompt es llegeix sencer i que hi surten tots els mètodes i paràmetres de l’app, perquè no quedi desfasat si el format canvia.
- **Suggeriments i errors**, a Configuració, just després d’Ajuda: un enllaç a una incidència nova de GitHub i un altre a un correu, tots dos amb el títol i la versió escrits i tres preguntes per guiar-ho (què feies, què esperaves, què ha passat). L’adreça es pot copiar, per a qui no té cap programa de correu configurat. El text recorda no posar-hi dades d’alumnes. Les adreces externes són totes a `src/app/links.ts`, l’única excepció de la prova que vigila que no n’hi hagi: són enllaços que obre la persona, i la política de seguretat continua impedint qualsevol connexió.
- **Copiar** fa servir el porta-retalls del navegador i, si no hi és, un mètode antic com a recurs.
- En aquest equip, les proves unitàries han començat a fallar totes quan s’executen des del Git Bash, abans de cap canvi d’aquesta versió (el Vitest no troba el seu context en carregar cada fitxer). Des de PowerShell passen. No s’ha esbrinat la causa.

## Noms de sessió i sessions entre dispositius (1.5.0)

- **Nom de la sessió.** La sessió té un camp `name` opcional; sense nom, es mostra la data i l'hora, com fins ara, i les sessions antigues no necessiten cap migració. El títol de la pàgina es canvia al mateix lloc amb un llapis (`Page` accepta `rename`): Retorn desa, Escapada torna enrere i el focus torna al llapis. A les llistes on cal la data (anàlisi, acord, exportació) surt «Nom (data)».
- **Exportar només algunes sessions.** El diàleg d'exportar pregunta «Què vols exportar»: tot el cas o algunes sessions, amb una llista per marcar. El fitxer de PUPIL d'unes quantes sessions té el mateix format que el del cas sencer (porta el cas, els alumnes, les fases i els protocols que fan servir), de manera que l'importador de sempre també el llegeix. Es pot arribar al diàleg des del cas, des de la sessió («Exportar aquesta sessió») i des de Sessions, on primer es tria el cas.
- **Ajuntar observacions de dos dispositius.** Fins ara només funcionava si el cas s'havia passat abans d'un dispositiu a l'altre, perquè les sessions s'ajunten pels identificadors. A la pràctica, cada observador sovint fa el seu cas. Ara, si el fitxer porta un cas que aquí no hi és, l'importador pregunta on posar les sessions: en un cas nou (com abans) o en un dels casos que hi ha. Si un es diu igual, surt triat. En afegir-les a un cas existent (`src/data/combine.ts`), els alumnes es reconeixen pel codi (sense distingir majúscules) i les fases per l'etiqueta i el nom. El que no hi és s'hi afegeix, i els registres, intervals i l'historial passen a dir l'alumne d'aquí. Les sessions conserven l'identificador: tornar a importar el mateix fitxer no les duplica. El cas de l'altre dispositiu no es crea.
- On es fa: a Sessions, «Importar» porta a la pàgina d'importar sessions, que ara té, a més del full de càlcul, una secció «D'un altre dispositiu». Des del menú d'un cas, la mateixa pàgina ja proposa aquell cas com a destinació.
- No s'emparellen protocols diferents: si cada dispositiu va fer el seu protocol, l'anàlisi els tracta com a protocols diferents. Amb una plantilla o amb el protocol passat abans, és el mateix.

## Estil suau (1.6.0)

- **Neumorfisme minimalista.** Fons i superfícies són del mateix color mat; el relleu el fan dues ombres, una de fosca a baix a la dreta i una de clara a dalt a l'esquerra. Els plafons, els botons i les tecles de conducta surten cap enfora; els camps, les pistes dels interruptors, les pestanyes i el temps del registre van enfonsats. En prémer, un botó passa de sortit a enfonsat. Cantonades molt arrodonides: els controls d'una línia són píndoles i els blocs, de 1 a 1,4 rem.
- **Una capa a part.** Tot l'estil és a `src/ui/styles/soft.css`, que es carrega l'últim i només actua amb `data-look="soft"` a l'element `html`. Els fulls d'estil d'abans no s'han tocat: amb «Clàssic» l'app es veu exactament com a la 1.5.0. Per desfer-ho del tot n'hi ha prou de treure l'import de `main.tsx` i la preferència.
- **Es tria a Configuració › Aparença › Estil.** «Suau» és el valor per defecte, també per a qui ja tenia l'app instal·lada.
- **Un sol color d'accent.** El salmó rosat passa a un degradat suau en els botons principals i els interruptors encesos; la resta és monocrom. Els colors vius continuen sent només dels codis de conducta.
- **Tema fosc.** Les mateixes formes sobre un gris càlid fosc: l'ombra fosca és quasi negra i la clara, molt tènue, perquè el relleu no brilli.
- **Accessibilitat.** El relleu sol no arriba al contrast de 3:1 que la WCAG demana per als límits dels components, i és el punt feble conegut d'aquest estil. Per això no se n'hi confia res: el text dels botons i les icones mantenen el contrast, els estats (premut, triat, encès) també es marquen amb el color o la posició, i el focus de teclat és un contorn de 2 px del color d'accent. Qui necessiti límits més marcats pot triar «Clàssic». Les proves automàtiques d'accessibilitat passen amb tots dos temes.
- No s'ha tocat l'informe imprès: el paper continua pla.

## Logotip i nom arrodonits (1.6.1)

- **Franges de la línia de temps.** A l'estil suau, fons i superfície són del mateix color, i les franges de cada conducta, que a l'estil clàssic tenen el color del fons sobre el blanc, desapareixien. Ara cada franja és un solc una mica més fosc (`--groove`), amb una ombra interior fina: al registre es tornen a veure passar, i a les revisions de sessió fan de carril.
- **Logotip.** A petició de l'autor, el quadrat té les cantonades arrodonides (radi de 100 sobre 416) i el pal de la P acaba en semicercle. L'script de les icones ja treu l'arrodoniment per a l'emmascarable i la d'iOS, que han d'omplir el quadrat.
- **Nom.** «PUPIL» ja no és text en IBM Plex: és un dibuix SVG de traç arrodonit (extrems i unions rodons), fet de cinc camins, que segueix el color del text i porta `aria-label`. Així s'evita carregar una tipografia arrodonida només per a cinc lletres, i el traç rima amb el pal de la P.

## Cercadors (1.6.2)

- A l'estil suau, el marge interior dels camps era el mateix a tots dos costats i tapava l'espai reservat a la lupa dels cercadors. Ara el cercador té el seu propi marge esquerre, de manera que el text comença després de la lupa.

## Color violeta (1.7.0)

- **El to.** L'autor va demanar un violeta ultraviolat lluminós, a l'entorn de #8155FF. Aquest és el color del logotip i el de l'inici del degradat dels botons principals a l'estil suau. Com a text sobre fons clar no arriba a 4,5:1 (4,49 sobre blanc i 3,6 sobre el gris de l'estil suau), de manera que el text i les vores fan servir el mateix to una mica enfosquit: #7447F5 a l'estil clàssic i #6438E6 a l'estil suau. Al tema fosc és #9D7BFF, amb el text dels botons en violeta molt fosc.
- **Els grisos.** Els neutres d'abans tenien un punt rosat, pensat per al salmó; al costat del violeta es veien bruts. Amb el violeta tenen un punt fred, lilós (a la 1.7.1 van passar a càlids, vegeu més avall).
- **Es conserva el salmó.** Tots els colors violetes són a `src/ui/styles/violet.css`, que es carrega l'últim i només actua amb `data-accent="violet"` a l'element `html`. A Configuració › Aparença › Color es pot tornar a «Salmó», que és exactament el d'abans, amb el seu logotip (`public/icona-salmo.svg`). Les icones de l'app instal·lada són sempre les violetes: el sistema les desa en instal·lar-la i no poden seguir la preferència.
- **El paper de l'informe**, que sempre és clar, també agafa el violeta: la regla també s'aplica a qualsevol element amb `data-theme="light"` dins de l'app.
- **Un inconvenient conegut.** El salmó es va triar perquè cap codi de conducta no fa servir aquell to. Ara el violeta s'assembla a dos colors de la paleta de codis (el violeta i el lila). No es confonen gaire perquè els codis sempre porten la seva sigla i el color principal no marca mai cap conducta, però si molesta, la paleta de codis es pot revisar o es pot tornar al salmó.

## Fons de paper cremós (1.7.1)

- Els neutres lilosos de la 1.7.0 feien el fons blavós, i a vegades costava llegir. A partir d'una referència de l'autor (un gris càlid, cap a #EFEDEA), els neutres de la capa violeta són ara de paper cremós: #EEEBE5 a l'estil suau i #F7F5F0 amb superfícies #FFFDF9 a l'estil clàssic. Les ombres del relleu també són càlides, i al tema fosc els grisos tiren a marró molt fosc en lloc de lila. Els textos secundaris passen a #5C5750 i el violeta queda igual. Tots els textos mantenen 4,5:1 com a mínim.

## Paleta de fons de l'autor (1.7.2)

L'autor va donar la combinació exacta per al fons de l'estil suau (tema clar, color violeta). Correspondència amb les variables de `violet.css`:

| Paper                       | Color   | Variable                                          |
| --------------------------- | ------- | ------------------------------------------------- |
| Fons principal              | #EEEDE9 | `--canvas`                                        |
| Superfície de les targetes  | #EEEDE9 | `--surface`                                       |
| Il·luminació superior       | #FFFFFF | `--sh-light`                                      |
| Ombra exterior              | #CFCAC3 | `--sh-dark` (relleu de botons i tecles)           |
| Ombra interior              | #D1CDC6 | `--sh-in` (camps, pistes i botons premuts)        |
| Ombra profunda              | #CDC8C1 | `--sh-deep` (plafons grans i finestres que suren) |
| Degradat dels botons (clar) | #FAF9F6 | `--button-face`, de dalt a l'esquerra             |
| Degradat dels botons (fosc) | #EBE9E5 | `--button-face`, a baix a la dreta                |

- Abans una sola ombra feia de relleu i d'enfonsat; ara n'hi ha tres, i les sòlides fan el relleu més suau. `soft.css` té una variable nova, `--button-face`, que val la superfície si cap paleta no diu res: la fan servir els botons normals, les tecles de conducta no actives, els xips, l'opció triada dels selectors i la pestanya activa. Els botons principals continuen amb el degradat violeta.
- Les vores, els solcs de la línia de temps i el fons dels camps s'han ajustat al nou to perquè no tornin a tirar a groc. Els textos mantenen 4,5:1.
- **El paper cremós de la 1.7.1 es conserva** a `violet.css`, en un bloc que ara no s'aplica (`[data-paper='cremos']`). Per recuperar-lo, n'hi ha prou de treure aquesta condició del selector.
- El tema fosc i l'estil clàssic no canvien.

## València explicada i tres colors (1.8.0)

- **València.** Problema, Alternativa i Neutra no s'entenien prou, i «Conducta que la substitueix» apareixia o desapareixia segons la valència i si hi havia alternatives. Ara, sota el selector, una línia diu què vol dir la triada i què en fa l'anàlisi: a Evolució, en una conducta problema baixar és millora; en una alternativa, pujar; en una neutra ho tria qui analitza. La línia canvia en triar i es llegeix als lectors de pantalla. «Què vol dir?» desplega les tres definicions amb exemples i la de la conducta substituta. És el mateix plegable que a les figures i al mètode, perquè ja se sap fer servir.
- **Conducta que la substitueix.** Surt sempre que la conducta és un problema. Si no hi ha cap alternativa, el desplegable només té «Cap» i l'ajuda explica què cal fer. L'explicació és honesta: el camp deixa escrit el pla d'intervenció al protocol i a l'exportació, però no canvia cap càlcul.
- Al mòbil, el selector de València pot ocupar dues línies. A l'estil suau, el carril passa de càpsula a rectangle arrodonit (radi de mig control), i en una línia continua semblant una càpsula.
- **Tres colors.** El color principal es tria amb mostres rodones, sense text a la vista (el nom el diuen el lector de pantalla i el cursor). Violeta #8155FF, corall #FA7253 i turquesa #22D8B8: tres tons lluminosos d'una intensitat semblant. El corall substitueix el salmó, i qui el tenia triat hi passa sol. El salmó i els grisos rosats continuen a `tokens.css` com a base.
- **Un sol fitxer per als colors.** `violet.css` passa a ser `accents.css`. Els fons càlids i la paleta de l'autor són comuns als tres colors; cada color només hi posa els seus tons.
- **Text sobre colors clars.** El corall i el turquesa lluminosos no admeten text blanc (2,8:1 i 1,9:1). A l'estil suau, els botons principals hi porten el text fosc. A l'estil clàssic, els botons plens i el text fan servir el to enfosquit (#AD3818 i #066A5A), que sí que el porta blanc. Perquè el text fosc sempre caigui sobre el to lluminós, a l'estil suau tots els botons plens fan servir el degradat, també els de comptar, de valorar i el de saltar al contingut. Una prova d'accessibilitat nova passa cada color, en els dos temes i els dos estils, per les pantalles que més fan servir el color.
- **Logotip.** Cada color té el seu (`icona.svg`, `icona-corall.svg`, `icona-turquesa.svg`). Les icones de l'app instal·lada són les violetes.
- **Configuració de partida:** tema clar, estil suau i violeta. Fins ara el tema per defecte era el del sistema, i quedava desat encara que ningú no l'hagués triat. Per això les preferències passen a la versió 2: el tema «Del sistema» desat passa a clar un sol cop, i qui el vulgui el pot tornar a triar. La prova d'accessibilitat del tema fosc ara el tria a les preferències, perquè ja no el pren del sistema.

## Més relleu i mapa de transicions viu (1.9.0)

- **Per què es perdien les vores.** A l’estil suau, el fons i les targetes eren del mateix #EEEDE9. Com que és gairebé blanc, la llum blanca del relleu no s’hi veia, i les vores de dalt i de l’esquerra desapareixien. Ara les targetes conserven el color de l’autor i el fons baixa a #E4E2DC. Les ombres passen a #BAB4A9 (relleu), #BCB6AB (enfonsat) i #B0A99D (profunda).
- **Cantell.** Els elements en relleu tenen una vora d’1 px, clara a dalt i a l’esquerra i fosca a baix i a la dreta (`--rim`, a `soft.css`). Defineix el límit fins i tot en pantalles amb poc contrast.
- **Tema fosc.** El mateix criteri: fons #1C1A18 i targetes #282623. L’estil clàssic no canvia.
- **Subquadres.** Els de «Raó entre dues conductes» tenien `padding: 0`, pensat per a l’estil clàssic, però el suau els dibuixava com a targetes. Ara són pous enfonsats amb marge, i es distingeixen de l’apartat que els conté.
- **Mapa.** Sense cap dependència nova. `StateDiagram` és una imatge fixa a l’informe i un mapa viu a Anàlisi. Les posicions es desen en proporció del llenç, i per això aguanten els canvis de mida.
- **Xarxa.** Fruchterman-Reingold a `ui/charts/layout.ts`, sense atzar: les mateixes dades donen sempre el mateix dibuix, també a l’informe.
- **Roda i dit.** La roda sola continua desplaçant la pàgina i amplia amb Ctrl. Amb el dit, la pàgina es desplaça fins que el mapa s’amplia. Un mapa que atrapa el desplaçament és molest al mòbil.
- **Transició triada amagada pels filtres.** Es dibuixa igualment mentre és triada, perquè la fitxa parli sempre d’una cosa que es veu.
- **Identificador de la figura.** Porta els filtres i la disposició, però no el que és per defecte: els informes desats abans continuen sortint igual. Els cercles moguts a mà no s’hi desen.

## Detall de mida fixa i més llum (1.10.0)

- **Mida fixa.** La fitxa del mapa canviava d'alçada a cada tria i movia tot el que hi ha a sota. A l'ordinador fa sempre 30 rem, l'alçada del mapa, i només es desplaça el cos: el títol i els botons no es mouen. Cada tria nova comença per dalt. Al mòbil va sota el mapa i creix amb el contingut, perquè un desplaçament dins d'un altre és incòmode amb el dit.
- **Minimitzada.** Triar una altra conducta no la torna a obrir: qui l'ha plegada vol el mapa gran. El títol sí que canvia, i així se sap què hi ha triat.
- **La llum del relleu.** Era una sola ombra blanca i difosa, que sobre un fons clar gairebé no es veu. Ara n'hi ha dues: una de nítida arran de la vora (`--glow`) i la difosa de sempre. El fons clar baixa de #E4E2DC a #DEDBD4, i les targetes continuen en #EEEDE9.

## Per decidir

1. **Domini propi.** Ara és a GitHub Pages. Si mai es canvia l'adreça, cada persona haurà de traspassar les dades amb una còpia de seguretat: les dades van lligades a l'adreça.
2. **Prova pilot.** Abans d'estendre-la, convé fer dues o tres observacions reals, amb un ordinador i un mòbil dels que es faran servir.
3. **Protecció de dades.** Que les dades no surtin del dispositiu no eximeix el centre de les seves obligacions. Cal consultar-ho amb qui se n'ocupi.
