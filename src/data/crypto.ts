/** Recomanació d'OWASP per a PBKDF2 amb SHA-256. */
const ITERATIONS = 600_000;

/** Contingut tancat amb una contrasenya: clau derivada amb PBKDF2 i xifratge AES-GCM. */
export interface SealedBox {
  salt: string;
  iv: string;
  iterations: number;
  content: string;
}

export const toBase64 = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
};
export const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey(
    'raw',
    // La mateixa lletra accentuada es pot teclejar de dues maneres: es normalitza.
    new TextEncoder().encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealWithPassword(
  password: string,
  content: Uint8Array<ArrayBuffer>,
): Promise<SealedBox> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, content);
  return {
    salt: toBase64(salt),
    iv: toBase64(iv),
    iterations: ITERATIONS,
    content: toBase64(new Uint8Array(sealed)),
  };
}

/** Un fitxer manipulat podria demanar tantes iteracions que bloquegés el navegador. */
export const tooCostly = (box: SealedBox) => box.iterations > ITERATIONS * 10;

/** Torna null si la contrasenya no és la bona o el contingut s'ha alterat. */
export async function openWithPassword(
  password: string,
  box: SealedBox,
): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const key = await deriveKey(password, fromBase64(box.salt), box.iterations);
    return new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromBase64(box.iv) },
        key,
        fromBase64(box.content),
      ),
    );
  } catch {
    return null;
  }
}
