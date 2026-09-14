import readings from '../data/readings.json' with { type: 'json' };
import glosses from '../data/reading-glosses.json' with { type: 'json' };
import readingVerbs from '../data/reading-verbs.json' with { type: 'json' };
import paraphrases from '../data/reading-paraphrases.json' with { type: 'json' };

export { readings, glosses, readingVerbs, paraphrases };
const byWord = new Map(glosses.map(g => [g.word, g]));
const phrases = glosses.filter(g => g.word.includes(' ')).map(g =>
  g.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll(' ', '\\s+'));
const tokens = new RegExp(`((?<!\\p{L})(?:${phrases.join('|')})(?!\\p{L})|\\p{L}+)`, 'iu');
export function annotate(text) {
  return text.split(tokens).filter(Boolean).map(text => ({ text, gloss: byWord.get(text.toLocaleLowerCase('es').replace(/\s+/g, ' ')) }));
}
export function annotateReading(blocks) {
  const seen = new Set();
  return blocks.map(block => annotate(block).map(part => {
    if (!part.gloss) return part;
    if (seen.has(part.gloss.id)) return { text: part.text };
    seen.add(part.gloss.id);
    return part;
  }));
}
export const readingVocabulary = glosses.filter(g => !g.lemma).map(g => {
  const reading = readings.find(r => r.id === g.readingId);
  const word = g.word === 'efimero' ? 'efímero' : g.word;
  return { ...g, word, clue: g.clue.split(';')[0], answers: [word], register: 'literario',
    example: reading.blocks.flatMap(b => b.split('\n')).find(line => line.toLowerCase().includes(g.word))
      ?? reading.blocks.map(b => b.replace(/\s+/g, ' ')).find(block => block.toLowerCase().includes(g.word)),
    usageNote: g.word === 'efimero' ? 'El original dice «efimero». La forma ortográfica es «efímero», con tilde.' : 'Palabra de una lectura: no es necesariamente un regionalismo argentino.',
    source: { type: 'reading', readingId: reading.id, license: 'author-permission' } };
});
