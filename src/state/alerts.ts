import type { AlertSettings } from '../domain/types';
import { usePreferences } from './preferences';

let audio: AudioContext | null = null;

/** Null si el dispositiu no té so: quedar-se sense avís no ha d'aturar mai un registre. */
function startAudio(): AudioContext | null {
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => undefined);
  } catch {
    audio = null;
  }
  return audio;
}

/** Avís curt de canvi d'interval o de torn: so i vibració, si no estan desactivats. */
export function alertUser(settings: AlertSettings): void {
  const { sound, vibration } = usePreferences.getState();
  if (vibration && settings.vibration && 'vibrate' in navigator) navigator.vibrate(120);
  if (!sound || !settings.sound) return;
  const context = startAudio();
  if (!context) return;
  const gain = context.createGain();
  gain.connect(context.destination);
  const at = context.currentTime;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.25, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
  const tone = context.createOscillator();
  tone.frequency.value = 880;
  tone.connect(gain);
  tone.start(at);
  tone.stop(at + 0.24);
}

/** Els navegadors només deixen sonar després d'un toc: es prepara en començar la sessió. */
export function unlockAudio(): void {
  startAudio();
}

/** Manté la pantalla encesa mentre hi ha la sessió; si no es pot, no diu res. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let stopped = false;
  const request = async () => {
    if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      // S'ha sortit de la pantalla mentre s'esperava la resposta.
      if ((stopped as boolean) && lock) void lock.release();
    } catch {
      lock = null;
    }
  };
  const onVisible = () => void request();
  void request();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisible);
    void lock?.release();
  };
}
