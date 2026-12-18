# Com contribuir

Gràcies per voler millorar PUPIL. Es pot ajudar de moltes maneres: avisant d'errors, proposant millores, revisant definicions de conductes o plantilles, millorant la documentació o escrivint codi.

## Abans de res: dades d'alumnes

**No comparteixis mai dades reals d'alumnes** en incidències, propostes, captures o fitxers: ni noms, ni codis, ni comentaris, ni exportacions. Per mostrar un problema, fes servir les dades d'exemple (Configuració > Carregar dades d'exemple) o crea'n d'inventades.

## Avisar d'un error o proposar una millora

Obre una [incidència](https://github.com/vmoren12/pupil/issues/new/choose) amb la plantilla que toqui. Si és un problema de seguretat, segueix la [política de seguretat](SECURITY.md) i no l'obris en públic.

## Preparar l'entorn

Cal Node.js 22 o superior i Google Chrome per a les proves al navegador.

```sh
npm ci
npm run dev        # servidor de desenvolupament
npm run verifica   # format, lint, compilació i totes les proves
```

El [README](README.md) explica l'estructura del codi i com s'amplia. El [registre del procés](docs/PROCES.md) recull el perquè de les decisions.

## Normes del projecte

- **Textos:** tots a `src/i18n/`, en català. Els botons diuen l'acció en infinitiu («Desar», «Exportar»).
- **Icones:** només Material Symbols (Outlined, pes 300), allotjades al projecte. Cap emoji.
- **Colors:** només a `src/ui/styles/tokens.css`. Un sol color principal; els colors vius són per als codis de conducta.
- **Accessibilitat:** WCAG 2.2 AA. Tot es pot fer amb el teclat, el text es pot ampliar al 200% i es respecta la preferència de reduir el moviment.
- **Privadesa:** cap petició externa. La política de seguretat de la pàgina ho bloqueja i les proves ho comproven.
- **Capes:** el domini i l'anàlisi són TypeScript pur. ESLint fa fallar qualsevol importació que no toqui.
- **Dades:** un canvi d'esquema afegeix una versió nova a `src/data/dexieSchema.ts`, amb la seva prova de migració. No es modifica mai una versió publicada.

## Enviar un canvi

1. Fes una branca a partir de `main`.
2. Fes el canvi amb les proves que calguin.
3. Comprova que `npm run verifica` passa.
4. Afegeix el canvi a `CHANGELOG.md`, a l'apartat «Sense publicar».
5. Obre una petició d'incorporació (pull request) i omple la llista de comprovacions.

Les proves també s'executen a GitHub en cada petició. Quan un canvi arriba a `main`, l'app es publica sola a GitHub Pages.

En participar-hi, acceptes el [codi de conducta](CODE_OF_CONDUCT.md). Les contribucions es publiquen amb les mateixes llicències que el projecte: MIT per al codi i CC BY 4.0 per als continguts.
