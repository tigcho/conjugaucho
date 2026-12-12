import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { audioRecording, exercisePronunciation, spanishVoice, speechChunks } from '../src/lib/pronunciation.js';
import { audioCatalog, recordingFilename } from '../scripts/audio-catalog.mjs';
import { DEFAULT_SETTINGS, zenPool } from '../src/lib/learning.js';
import { readings } from '../src/lib/readings.js';

assert.equal(exercisePronunciation({ type: 'grammar', sentence: 'Cuando era chico, ___ (vivir/yo) en Mendoza.', fill: 'vivía', answer: 'imperfect' }), 'Cuando era chico, vivía en Mendoza.');
assert.equal(exercisePronunciation({ type: 'vocab', word: 'che', example: 'Che, ¿me pasás el mate?' }), 'Che, ¿me pasás el mate?');
assert.equal(exercisePronunciation({ type: 'conjugation', answers: ['hablás'] }), 'hablás');
const voices = [{ lang: 'en-US' }, { lang: 'es-ES' }, { lang: 'es-UY' }, { lang: 'es-AR' }];
assert.equal(spanishVoice(voices), voices[3]);
assert.equal(spanishVoice(voices.slice(0, 3)), voices[2]);
assert.equal(spanishVoice(voices.slice(0, 1)), undefined);
for (const reading of readings) {
  const text = reading.blocks.join('\n\n');
  const chunks = speechChunks(text);
  assert.equal(chunks.join(' '), text.trim().replace(/\s+/gu, ' '));
  assert.ok(chunks.every(chunk => chunk.length <= 220));
}
assert.deepEqual(speechChunks(''), []);
const entry = { text: 'Hola.', src: 'audio/test.mp3' };
assert.equal(audioRecording({ test: entry }, 'test', 'Hola.'), entry);
assert.equal(audioRecording({ test: entry }, 'test', 'Chau.'), null);
assert.equal(audioRecording({ test: { ...entry, src: 'audio/../private.mp3' } }, 'test', 'Hola.'), null);
assert.equal(audioRecording({}, '__proto__', 'Hola.'), null);
const catalog = audioCatalog();
assert.equal(new Set(catalog.map(e => e.id)).size, catalog.length);
assert.ok(catalog.every(e => e.text.trim() && !e.text.includes('___')));
for (const type of ['grammar', 'vocab']) {
  for (const item of zenPool(DEFAULT_SETTINGS, type)) {
    assert.ok(catalog.some(e => e.id === `exercise:${item.key}` && e.text === exercisePronunciation(item)));
  }
}
for (const reading of readings) {
  assert.ok(catalog.some(e => e.id === `reading:${reading.id}` && e.text === reading.blocks.join('\n\n')));
}
assert.equal(recordingFilename('voice-a', 'Hola.'), recordingFilename('voice-a', 'Hola.'));
assert.notEqual(recordingFilename('voice-a', 'Hola.'), recordingFilename('voice-b', 'Hola.'));

const recordings = JSON.parse(readFileSync(new URL('../src/data/pronunciation-audio.json', import.meta.url), 'utf8'));
const allText = new Map(audioCatalog(true).map(entry => [entry.id, entry.text]));
for (const [id, entry] of Object.entries(recordings)) {
  assert.equal(entry.text, allText.get(id), `Stale pronunciation text: ${id}`);
  assert.ok(audioRecording(recordings, id, entry.text), `Invalid pronunciation path: ${id}`);
  assert.ok(existsSync(new URL(`../public/${entry.src}`, import.meta.url)), `Missing recording: ${id}`);
}
