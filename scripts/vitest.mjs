// A Windows, el VS Code pot obrir la carpeta com a «c:\» i Vitest es carrega dues vegades
// («failed to find the runner»). Es torna a llançar amb la lletra de la unitat en majúscula.
import { spawnSync } from 'node:child_process';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const { status } = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', ...process.argv.slice(2)],
  { cwd, stdio: 'inherit' },
);
process.exit(status ?? 1);
