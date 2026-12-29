# Registre de canvis

Els canvis de cada versió, del més recent al més antic. Segueix [Keep a Changelog](https://keepachangelog.com/ca/1.1.0/) i la numeració [semàntica](https://semver.org/lang/ca/).

## [Sense publicar]

## [1.10.0] - 2026-12-29

### Afegit

- Mapa de transicions: el requadre del detall es pot minimitzar. A l’ordinador queda com una tira a la dreta i el mapa n’ocupa el lloc; al mòbil, com una sola línia. Minimitzat, continua dient quina conducta hi ha triada.

### Canviat

- A l’ordinador, el requadre del detall té sempre la mateixa mida. El que no hi cap es desplaça a dins, amb el títol sempre a la vista.
- Estil suau: el costat de la llum dels elements en relleu, a dalt i a l’esquerra, és més nítid i intens, al tema clar i al fosc. Al clar, el fons és un punt més fosc.

## [1.9.0] - 2026-12-29

### Afegit

- Mapa de transicions interactiu: els cercles s’arrosseguen, el fons es desplaça i s’amplia, i en triar una conducta o una fletxa se’n veu el detall al costat (què ve després, què hi havia abans, freqüències, residu, p i Q de Yule).
- Filtres del mapa: tipus de transició, probabilitat mínima i conductes que hi surten. Dues disposicions, «Rodona» i «Xarxa»; aquesta acosta les conductes que s’encadenen. L’informe conserva els filtres i la disposició.

### Canviat

- Estil suau: més contrast entre el fons i els requadres, al tema clar i al fosc. El fons és un punt més fosc que les targetes, les ombres són més intenses i les vores tenen un cantell fi de llum i d’ombra.
- La mida dels cercles del mapa depèn de quantes transicions té la conducta.

### Corregit

- Anàlisi › Grup: els subquadres de «Raó entre dues conductes» tenen marges.

## [1.8.0] - 2026-12-21

### Afegit

- Editor de protocols: sota la València, una línia explica què vol dir la triada i què en fa l'anàlisi, i «Què vol dir?» desplega el detall de les tres i de la conducta que la substitueix.
- Configuració › Aparença › Color: es tria amb mostres de color, i n'hi ha tres: violeta, corall (#FA7253) i turquesa (#22D8B8). Cadascun té el seu logotip.

### Canviat

- «Conducta que la substitueix» surt sempre en una conducta problema. Si encara no hi ha cap alternativa, explica com crear-ne una.
- El salmó passa a ser corall. Qui tenia el salmó triat passa al corall.
- La configuració de partida és tema clar, estil suau i violeta. El tema «Del sistema» desat passa a clar un sol cop; es pot tornar a triar.

## [1.7.2] - 2026-12-21

### Canviat

- Estil suau, tema clar amb violeta: fons i targetes #EEEDE9, ombres sòlides en tons càlids i botons amb un degradat clar (de #FAF9F6 a #EBE9E5), segons la paleta de l'autor. El paper cremós de la 1.7.1 es conserva al codi per si s'hi vol tornar.

## [1.7.1] - 2026-12-21

### Canviat

- Amb el color violeta, el fons i les superfícies són d'un to càlid de paper cremós, en lloc del gris lilós que es veia blavós. També al tema fosc, en gris càlid. El violeta no canvia.

## [1.7.0] - 2026-12-21

### Canviat

- Color principal violeta, un ultraviolat lluminós (#8155FF), a l'app i al logotip. Els grisos tenen ara un punt lilós en lloc de rosat. Les icones de l'app instal·lada s'han tornat a generar.

### Afegit

- Configuració › Aparença › Color: «Violeta» (per defecte) o «Salmó», el d'abans, amb el seu logotip.

## [1.6.2] - 2026-12-21

### Corregit

- Estil suau: als cercadors de Casos, Sessions i Protocols, la lupa ja no queda a sobre del text.

## [1.6.1] - 2026-12-20

### Canviat

- Logotip amb les cantonades més arrodonides i el pal de la P acabat en rodó. Les icones de la PWA s'han tornat a generar.
- El nom PUPIL del menú i de la barra de dalt té un traç arrodonit, a joc amb el logotip.

### Corregit

- Estil suau: a la línia de temps del registre tornen a veure's les franges de cada conducta passant.

## [1.6.0] - 2026-12-20

### Canviat

- Estil nou, «Suau»: superfícies mates d'un sol to, botons i plafons en relleu, camps i pistes enfonsats i cantonades molt arrodonides. La distribució no canvia.

### Afegit

- Configuració › Aparença › Estil: «Suau» (per defecte) o «Clàssic», l'aspecte d'abans.

## [1.5.0] - 2026-12-20

### Afegit

- Les sessions poden tenir nom: el llapis del costat del títol el canvia. Sense nom, es diuen per la data, com fins ara. El nom surt a les llistes i es pot cercar.
- Exportar: es pot triar entre tot el cas i algunes sessions. Des d’una sessió, «Exportar aquesta sessió»; des de Sessions, «Exportar», que primer pregunta de quin cas.
- Importar sessions: «Obrir un fitxer de PUPIL». Si el cas del fitxer no és en aquest dispositiu, les sessions es poden afegir a un cas que sí que hi és. Els alumnes es reconeixen pel codi i les fases pel nom. Si hi ha un cas amb el mateix nom, ja surt triat.

## [1.4.0] - 2026-12-20

### Afegit

- Importar un protocol: «Veure com fer-ho» explica com adaptar una graella pròpia (PDF, Word, imatge…) amb un assistent d’IA i en copia el prompt. La IA primer resumeix com l’entén i demana confirmació; després dona el protocol en JSON.
- Configuració: «Suggeriments i errors», amb un enllaç per obrir una incidència a GitHub i un altre per enviar un correu, tots dos amb la versió ja escrita.
- Registre: les conductes amb durada porten un rellotge petit a la cantonada del botó.

### Canviat

- Grups de codis al mòbil: els dos interruptors i la paperera van en una sola filera.

## [1.3.2] - 2026-12-19

### Canviat

- Grups de codis: els dos interruptors sempre es veuen. «Sempre n'hi ha una» es veu desactivat mentre «Només una alhora» està apagat, i si es toca, un avís explica que primer cal activar l'altre.
- Les ajudes dels interruptors surten un sol cop, sota la descripció dels grups, en lloc de repetir-se a cada grup.

## [1.3.1] - 2026-12-19

### Canviat

- Grups de codis: el nom i els dos interruptors van en una sola filera, i les ajudes, en lletra petita, en una filera a sota. Al mòbil, cada etiqueta va damunt del seu interruptor perquè tots dos hi càpiguen de costat.

## [1.3.0] - 2026-12-19

### Canviat

- Logotip nou: una P de traç gruixut amb l'ull dins, sobre un quadrat de cantonades rectes.

### Afegit

- Una ajuda breu sota els interruptors dels grups de codis («Només una alhora» i «Sempre n'hi ha una»).
- Esborrar un grup de codis es pot desfer, i les conductes hi tornen.

## [1.2.3] - 2026-12-19

### Corregit

- La línia de temps del registre s'aturava un moment cada vegada que hi entrava una marca de temps (cada 30 segons). Ara llisca de manera contínua, fotograma a fotograma.

## [1.2.2] - 2026-12-18

### Canviat

- L'avís de pausa diu només «Sessió en pausa».
- La línia de temps del registre té eix de temps també al mòbil.
- La línia de temps es veu amb fins a 24 conductes o subjectes (abans, 16). A partir de 13, les files són més primes.

## [1.2.1] - 2026-12-18

### Corregit

- La línia del moment present tremolava lleugerament mentre corria el temps. Ara és quieta.

## [1.2.0] - 2026-12-18

### Canviat

- La línia de temps del registre té una línia fixa al centre que marca el moment present: els registres hi apareixen i la cinta passa cap a l'esquerra. A la dreta, esvaït, el temps que encara no ha passat.
- Les marques de la línia de temps són més grans.
- Al mòbil, l'avís «Prova: no es desa res» és més petit i va a la cantonada superior dreta.

### Afegit

- Botó per tornar al moment present quan s'ha desplaçat la línia de temps enrere.

## [1.1.0] - 2026-12-18

### Canviat

- L'app es diu **PUPIL** i té un logotip nou: una P amb una pupil·la dins.
- Color principal salmó rosat. Botons i camps amb cantonades rectes.
- El tema es canvia només a Configuració.
- La línia de temps del registre és més gruixuda a l'ordinador, té eix de temps i es pot desplaçar enrere per tota la sessió.

### Afegit

- Historial dels registres al plafó de detalls, per completar l'antecedent, la conseqüència i el comentari de qualsevol registre anterior sense aturar el rellotge. La llista es plega.
- El registre triat queda ressaltat a la línia de temps, i tocar-ne una marca n'obre els detalls.
- El botó Detalls porta la marca de la conducta.
- Peu d'autoria i llicències al menú lateral de l'ordinador.
- Publicació automàtica a GitHub Pages i proves a cada canvi.

### Compatibilitat

- Les còpies de seguretat i els protocols exportats amb el nom anterior (Observia) es poden continuar important.
- Les dades desades al navegador amb el nom anterior no es traspassen soles. Abans d'aquesta versió l'app no s'havia publicat, de manera que només afecta proves locals.

## [1.0.0] - 2026-12-17

Primera versió: protocols, 13 mètodes de registre, revisió de sessions, anàlisi, informe, importació i exportació de fulls de càlcul, contrasenya amb xifratge i funcionament sense connexió.

[Sense publicar]: https://github.com/vmoren12/pupil/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/vmoren12/pupil/compare/v1.7.2...v1.8.0
[1.7.2]: https://github.com/vmoren12/pupil/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/vmoren12/pupil/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/vmoren12/pupil/compare/v1.6.2...v1.7.0
[1.6.2]: https://github.com/vmoren12/pupil/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/vmoren12/pupil/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/vmoren12/pupil/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/vmoren12/pupil/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/vmoren12/pupil/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/vmoren12/pupil/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/vmoren12/pupil/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/vmoren12/pupil/compare/v1.2.3...v1.3.0
[1.2.3]: https://github.com/vmoren12/pupil/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/vmoren12/pupil/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/vmoren12/pupil/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/vmoren12/pupil/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/vmoren12/pupil/releases/tag/v1.1.0
[1.0.0]: https://github.com/vmoren12/pupil/blob/main/docs/PROCES.md
