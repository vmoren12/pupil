/**
 * Copia un text al porta-retalls. Si l'API moderna no hi és o es nega (per exemple, sense
 * connexió segura), ho prova amb una àrea de text temporal. Diu si ha anat bé.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      // Obsolet, però és l'únic recurs quan l'API moderna falla.
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}
