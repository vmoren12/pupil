import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'system' | 'light' | 'dark';
/** Suau: neumorfisme (ui/styles/soft.css). Clàssic: l'estil pla d'abans de la 1.6.0. */
export const LOOKS = ['soft', 'classic'] as const;
export type Look = (typeof LOOKS)[number];
/** Color principal (ui/styles/accents.css), amb el to del selector i del logotip. */
export const ACCENTS = ['violet', 'coral', 'turquoise'] as const;
export type Accent = (typeof ACCENTS)[number];
export const ACCENT_COLORS: Record<Accent, string> = {
  violet: '#8155ff',
  coral: '#fa7253',
  turquoise: '#22d8b8',
};
const LOGOS: Record<Accent, string> = {
  violet: './icona.svg',
  coral: './icona-corall.svg',
  turquoise: './icona-turquesa.svg',
};
export const TEXT_SCALES = [100, 125, 150, 200] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

interface Preferences {
  theme: Theme;
  look: Look;
  accent: Accent;
  textScale: TextScale;
  /** Avisos de canvi d'interval o de torn en aquest dispositiu. */
  sound: boolean;
  vibration: boolean;
  /** Qui observa, per no haver-ho d'escriure a cada sessió. */
  observer: string;
  /** Mostra les seqüències i tots els índexs estadístics. */
  expert: boolean;
  /** Ja s'ha vist la benvinguda. */
  welcomed: boolean;
  /** Minuts sense fer res abans de blocar l'app; 0, mai. Només compta si hi ha PIN. */
  lockMinutes: number;
}

const KEY = 'pupil-preferencies';
const DEFAULTS: Preferences = {
  theme: 'light',
  look: 'soft',
  accent: 'violet',
  textScale: 100,
  sound: true,
  vibration: true,
  observer: '',
  expert: false,
  welcomed: false,
  lockMinutes: 15,
};

/** Va a localStorage, i no a IndexedDB, perquè el tema s'ha de saber abans de pintar res. */
export const usePreferences = create<Preferences>()(
  persist(() => DEFAULTS, {
    name: KEY,
    version: 2,
    // 1.8.0: el salmó passa a ser corall, i el tema de partida és el clar en lloc del del sistema.
    migrate: (saved, version) => {
      const state = { ...(saved as Partial<Record<keyof Preferences, unknown>>) };
      if (version < 2 && state.theme === 'system') state.theme = 'light';
      if (state.accent === 'salmon') state.accent = 'coral';
      if (!ACCENTS.includes(state.accent as Accent)) delete state.accent;
      return state as Preferences;
    },
  }),
);

/** El logotip, del color triat. Les icones de l'app instal·lada són sempre les violetes. */
export function useLogo(): string {
  return usePreferences((s) => LOGOS[s.accent]);
}

export function resetPreferences(): void {
  usePreferences.setState(DEFAULTS);
  localStorage.removeItem(KEY);
}

/** Aplica el tema, l'estil, el color i la mida de text al document, ara i a cada canvi. */
export function bindPreferences(): void {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const { theme, look, accent, textScale } = usePreferences.getState();
    const root = document.documentElement;
    root.dataset.look = look;
    root.dataset.accent = accent;
    root.dataset.theme = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme;
    root.style.fontSize = `${String(textScale)}%`;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--canvas').trim());
  };
  apply();
  dark.addEventListener('change', apply);
  usePreferences.subscribe(apply);
}
