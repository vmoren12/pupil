<p align="center"><img src="public/icona.svg" alt="" width="88" height="88"></p>

<h1 align="center">PUPIL</h1>

<p align="center">Observació sistemàtica de conducta en entorns escolars.<br>
<strong><a href="https://vmoren12.github.io/pupil/">Obrir l'app</a></strong></p>

<p align="center">
<a href="https://github.com/vmoren12/pupil/actions/workflows/proves.yml"><img src="https://github.com/vmoren12/pupil/actions/workflows/proves.yml/badge.svg" alt="Proves"></a>
<a href="https://github.com/vmoren12/pupil/actions/workflows/pages.yml"><img src="https://github.com/vmoren12/pupil/actions/workflows/pages.yml/badge.svg" alt="Publicació"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/codi-MIT-informational" alt="Codi: MIT"></a>
<a href="LICENSE-CONTINGUTS.md"><img src="https://img.shields.io/badge/continguts-CC%20BY%204.0-informational" alt="Continguts: CC BY 4.0"></a>
</p>

PUPIL és una aplicació web per fer observacions sistemàtiques de conducta a l'escola. Funciona sense connexió, sense comptes i sense servidor: les dades es queden al navegador de cada dispositiu i no s'envien enlloc.

Permet preparar un protocol, registrar amb 13 mètodes, corregir les sessions, analitzar-les i fer-ne un informe. S'hi poden importar i exportar fulls de càlcul, i les dades es poden protegir amb una contrasenya que les xifra.

![Registre d'una sessió a l'ordinador, amb el plafó de detalls obert](docs/captures/registre.png)

| Inici                                                                 | Anàlisi                                                       | Al mòbil                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| ![Pantalla d'inici amb les últimes sessions](docs/captures/inici.png) | ![Resum de les conductes d'un cas](docs/captures/analisi.png) | ![Registre al mòbil, en tema fosc](docs/captures/mobil.png) |

## Fer-la servir

Obre **<https://vmoren12.github.io/pupil/>** amb el Chrome, l'Edge, el Firefox o el Safari, a l'ordinador, la tauleta o el mòbil. Es pot instal·lar com una app i funciona sense connexió.

- [Guia d'ús](docs/GUIA.md): per a qui observa. També és dins l'app, a Configuració > Ajuda.
- [Mètode i fórmules](docs/METODOLOGIA.md): com es calcula cada resultat i amb quins límits.
- [Registre del procés](docs/PROCES.md): decisions, problemes trobats i què no s'ha comprovat.
- [Registre de canvis](CHANGELOG.md).

> **Privadesa.** Les dades són al navegador on es creen. Esborrar les dades del navegador les esborra. Fes còpies de seguretat a Configuració. Que les dades no surtin del dispositiu no eximeix el centre de les seves obligacions de protecció de dades.

## Provar-la a l'ordinador

A Windows, fes doble clic a `obre-pupil.cmd`. S'obre al navegador, a `http://localhost:4173`. Per aturar-la, tanca la finestra negra. Cal Node.js 22 o superior.

## Desenvolupament

```sh
npm ci            # instal·la les dependències
npm run dev       # servidor de desenvolupament
npm test          # proves unitàries (Vitest)
npm run build     # comprova els tipus i compila a dist/
npm run e2e       # proves al navegador, sobre dist/ (cal Google Chrome)
npm run verifica  # format, lint, compilació i totes les proves
npm run icones    # regenera els PNG a partir de public/icona.svg
```

Si fas servir la còpia portàtil de Node.js, afegeix-la abans al PATH. Al PowerShell: `$env:PATH = "$PWD\.eines\node;$env:PATH"`.

## Desplegament

Cada canvi a `main` passa les proves i es publica sol a GitHub Pages (`.github/workflows/pages.yml`).

`npm run build` genera una web estàtica a `dist/`. Es pot copiar a qualsevol servidor o subcarpeta: les rutes són relatives i la navegació fa servir `#`, de manera que no cal configurar redireccions. **Cal HTTPS** perquè l'app es pugui instal·lar i funcioni sense connexió.

Quan es publica una versió nova, l'app avisa i espera que la persona premi «Actualitzar». No es recarrega mai sola.

## Estructura

```
src/
  domain/     Tipus, regles, plantilles i motor de registre. TypeScript pur, sense React ni base de dades.
  analysis/   Estadística, cas únic, seqüències, ABC i acord. TypeScript pur.
  io/         Lectura i escriptura d'Excel, CSV i fitxers de PUPIL.
  data/       store.ts és el contracte; dexieStore.ts, la implementació amb IndexedDB; vault.ts, el xifratge; backup.ts, les còpies.
  state/      Preferències, rellotge, sessió en marxa, avisos, bloqueig i desament automàtic.
  i18n/       Tots els textos. ca.ts és la llengua de referència.
  ui/         Components, gràfics, icones i estils (tokens.css defineix colors i mides).
  features/   Pantalles: inici, registre, sessions, casos, protocols, anàlisi, informe, fitxers, ajuda i configuració.
  app/        Estructura general, rutes i errors.
tests/
  unit/       Domini, anàlisi, plantilles, fitxers, dades, xifratge, còpies, migracions i textos.
  e2e/        Registre, persistència, fluxos, contrasenya, fitxers, informe i accessibilitat.
```

ESLint fa complir les capes: si el domini importa React, o una pantalla importa Dexie, la comprovació falla.

### Com s'amplia

- **Canviar l'esquema de dades:** afegeix una versió al final de `SCHEMA`, a `src/data/dexieSchema.ts`, i una prova a `tests/unit/migrations.test.ts`. No modifiquis mai una versió publicada. Si cal transformar contingut, tingues en compte que pot estar xifrat: llegeix l'apartat del xifratge a `docs/PROCES.md`.
- **Afegir una llengua:** crea un fitxer que compleixi el tipus `Dictionary`. Si hi falta cap clau, no compila.
- **Afegir sincronització:** implementa la interfície `DataStore`. Cada entitat ja té UUID, data de modificació i marca d'esborrat.
- **Afegir una plantilla:** afegeix-la a `SPECS`, a `src/domain/templates.ts`. Una prova comprova que no hi falti cap definició ni es repeteixi cap tecla.
- **Afegir una icona:** baixa l'SVG de Material Symbols (Outlined, pes 300, 24 px) a `src/ui/icons` i declara'n el nom a `src/ui/Icon.tsx`.

## Decisions tècniques

| Decisió                                                                        | Motiu                                                                                                                                    |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 6 i ESLint 9, no les últimes versions                               | `typescript-eslint` encara no admet TypeScript 7, ni `jsx-a11y` ESLint 10                                                                |
| Navegació amb `#`                                                              | Funciona en qualsevol allotjament estàtic, també en una subcarpeta                                                                       |
| Política de seguretat (CSP) a la pàgina compilada                              | El navegador bloqueja qualsevol connexió externa, encara que una dependència ho intentés                                                 |
| Preferències a localStorage, dades a IndexedDB                                 | El tema s'ha de saber abans de pintar la pantalla                                                                                        |
| Desament automàtic amb diari de seguretat                                      | En tancar la pàgina, el navegador pot tallar una escriptura a IndexedDB. Una còpia síncrona a localStorage es recupera en tornar a obrir |
| La versió d'un protocol només puja si ja s'ha fet servir en una sessió         | Amb desament automàtic, pujar-la a cada canvi la faria inútil                                                                            |
| Una pestanya per cas o protocol                                                | Si s'edita el mateix element en dues pestanyes alhora, es queda l'últim canvi                                                            |
| `guard`, a `dexieStore.ts`, no és `async`                                      | Si ho fos, Dexie perdria el context i la pantalla no es refrescaria en corregir una sessió                                               |
| Les columnes depenen de l’espai de la pàgina (`@container`), no de la finestra | Amb el text al 200% hi ha menys lloc encara que la finestra sigui gran                                                                   |

## Contribuir

Llegeix la [guia per contribuir](CONTRIBUTING.md) i el [codi de conducta](CODE_OF_CONDUCT.md). Els problemes de seguretat s'avisen en privat: vegeu la [política de seguretat](SECURITY.md). No comparteixis mai dades reals d'alumnes.

## Llicències

© 2026 Víctor Moreno de la Torre, psicòleg i orientador educatiu.

El codi té llicència [MIT](LICENSE) i els continguts (textos d'ajuda i documentació), [CC BY 4.0](LICENSE-CONTINGUTS.md). L'app inclou la tipografia IBM Plex Sans (SIL Open Font License 1.1) i icones de Material Symbols (Apache License 2.0).
