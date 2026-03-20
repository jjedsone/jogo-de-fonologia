/**
 * Lista de sílabas da grelha — partilhada entre o treino (app.js) e a corrida 3D.
 */

export const VOWELS = ["A", "E", "I", "O", "U"];
export const SIMPLE_ONSETS = ["P", "B", "T", "D", "F", "V", "M", "N", "L", "R", "S", "Z"];
export const DIGRAPH_ONSETS = ["CH", "NH", "LH"];
const THEME_EMOJIS = ["🕷️", "🏎️", "🕸️", "🚗", "🦸", "🏁", "🛞", "⚡", "🎯", "🪢", "🏎️", "🕷️"];

export function buildAllSyllables() {
  const texts = new Set();
  for (const c of SIMPLE_ONSETS) {
    for (const v of VOWELS) texts.add(c + v);
  }
  for (const v of VOWELS) {
    texts.add("C" + v);
    texts.add("G" + v);
    texts.add("J" + v);
    texts.add("X" + v);
    texts.add("K" + v);
  }
  for (const d of DIGRAPH_ONSETS) {
    for (const v of VOWELS) texts.add(d + v);
  }
  ["QUA", "QUE", "QUI", "QUO"].forEach((s) => texts.add(s));
  ["GUA", "GUE", "GUI", "GUO"].forEach((s) => texts.add(s));
  ["ÇA", "ÇO", "ÇU"].forEach((s) => texts.add(s));
  for (const v of VOWELS) texts.add(v);

  const sorted = [...texts].sort((a, b) => a.localeCompare(b, "pt", { sensitivity: "base" }));
  return sorted.map((text, i) => ({
    text,
    emoji: THEME_EMOJIS[i % THEME_EMOJIS.length],
    hint: `Repete bem alto: ${text}`,
  }));
}
