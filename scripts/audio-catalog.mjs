import { createHash } from 'node:crypto';
import { DEFAULT_SETTINGS, zenPool } from '../src/lib/learning.js';
import { readings } from '../src/lib/readings.js';
import { exercisePronunciation } from '../src/lib/pronunciation.js';

export function audioCatalog(includeConjugations = false) {
  const settings = includeConjugations
    ? { ...DEFAULT_SETTINGS, pronouns: [...DEFAULT_SETTINGS.pronouns, 'ellos'] }
    : DEFAULT_SETTINGS;
  const entries = ['vocab', 'grammar', ...(includeConjugations ? ['conjugation'] : [])]
    .flatMap(type => zenPool(settings, type))
    .map(item => ({ id: `exercise:${item.key}`, text: exercisePronunciation(item) }));
  for (const reading of readings) {
    entries.push({ id: `reading:${reading.id}`, text: reading.blocks.join('\n\n') });
    reading.blocks.forEach((text, i) => entries.push({ id: `reading:${reading.id}:passage:${i}`, text }));
  }
  return [...new Map(entries.map(entry => [entry.id, entry])).values()];
}

export function recordingFilename(voiceId, text) {
  return `${createHash('sha256').update(`${voiceId}\0${text}`).digest('hex').slice(0, 24)}.mp3`;
}
