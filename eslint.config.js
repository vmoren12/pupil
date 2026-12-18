import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

/** Les capes es fan complir aquí: el domini no coneix ningú i la interfície no coneix Dexie. */
const forbid = (files, patterns, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] },
});

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '.eines', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  jsxA11y.flatConfigs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  forbid(
    ['src/domain/**'],
    ['react', 'dexie', 'zustand', '**/data/**', '**/ui/**', '**/features/**', '**/i18n/**'],
    'El domini ha de ser TypeScript pur.',
  ),
  forbid(
    ['src/ui/**', 'src/features/**', 'src/state/**'],
    ['dexie', '**/data/dexie*'],
    'La interfície només pot fer servir el contracte de data/store.ts.',
  ),
);
