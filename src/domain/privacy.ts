/** Noms freqüents a les aules catalanes, sense accents. Només serveixen per avisar, mai bloquegen. */
const COMMON_NAMES = new Set(
  (
    'abril adam aina aitana alba albert aleix alex alexia alicia amina anna arnau ariadna ' +
    'bernat berta biel blanca bruna bruno carla carles carlos carlota carme clara claudia cristina ' +
    'daniel david diana eduard elena elna eloi emma enric eric ernest eva fatima ferran ' +
    'francesc gael gemma gerard guillem hamza helena hugo ibrahim ignasi iker irene isabel ivan ' +
    'jan jana jaume javier joan joana joel jordi jorge jose josep judit julia lara laia lea leo ' +
    'leire lluc lluis lola lucas lucia luis maria mariam mariona marc marcel marina mario mark ' +
    'marta marti marwa max mar mateo mateu miquel mireia mohamed mohammed nadia nil noa noah noor ' +
    'nora nuria oleguer olivia omar ona oriol oscar pablo pau paula pere pol quim rafael raquel ' +
    'raul roc roger salma samuel sara sergi silvia sofia teo teresa valentina vera victor ' +
    'xavier yasmin youssef zoe'
  ).split(' '),
);

/**
 * Indica si un text sembla el nom real d'una persona: conté un nom de pila freqüent escrit amb
 * majúscula, o són dues o tres paraules amb majúscula («Rut Puig»). És una heurística.
 */
export function looksLikeRealName(text: string): boolean {
  const clean = text.trim().normalize('NFD').replace(/\p{M}/gu, '');
  const words = clean.split(/[^\p{L}]+/u).filter((w) => /^\p{Lu}\p{Ll}+$/u.test(w));
  return (
    words.some((w) => COMMON_NAMES.has(w.toLowerCase())) ||
    /^\p{Lu}\p{Ll}{2,}(?:\s\p{Lu}\p{Ll}{2,}){1,2}$/u.test(clean)
  );
}
