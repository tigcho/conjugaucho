import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readings, glosses, readingVocabulary, readingVerbs, paraphrases, annotate, annotateReading } from '../src/lib/readings.js';
import { TRACKS, trackItems, DEFAULT_SETTINGS, buildQueue, learningPool, zenPool } from '../src/lib/learning.js';
import { emptyProgress } from '../src/lib/progress.js';

test('all 36 source sections retain original text without executable markup', () => {
  assert.equal(readings.length, 36);
  assert.equal(new Set(readings.map(r => r.id)).size, readings.length);
  const source = readFileSync(new URL('./fixtures/matis-poems.html', import.meta.url), 'utf8');
  for (const reading of readings) {
    assert.ok(reading.blocks.length);
    for (const block of reading.blocks) {
      assert.ok(!block.includes('<script'));
      for (const line of block.split('\n').filter(Boolean)) {
        assert.ok(source.includes(line.replaceAll('"', '&quot;')) || source.includes(line), line);
      }
    }
  }
});
test('annotations preserve punctuation, case, accents, and original whitespace', () => {
  const input = 'Penumbras, resplandor.\nSin cambios.';
  const parts = annotate(input);
  assert.equal(parts.map(p => p.text).join(''), input);
  assert.equal(parts.filter(p => p.gloss).length, 2);
  for (const gloss of glosses) {
    const reading = readings.find(r => r.id === gloss.readingId);
    assert.ok(reading);
    assert.ok(annotate(reading.blocks.join('\n')).some(p => p.gloss?.id === gloss.id), gloss.word);
  }
});
test('reading hints appear only at the first occurrence across all stanzas', () => {
  const reading = readings.find(r => r.title === 'Latidos');
  const parts = annotateReading(reading.blocks);
  assert.deepEqual(parts.map(block => block.map(p => p.text).join('')), reading.blocks);
  assert.equal(parts.flat().filter(p => p.gloss?.word === 'latido').length, 1);
  assert.ok(parts.flat().filter(p => p.text.toLowerCase() === 'latido').length > 1);
  const hints = parts.flat().filter(p => p.gloss).map(p => p.gloss.id);
  assert.equal(new Set(hints).size, hints.length);
  assert.deepEqual(annotateReading(reading.blocks), parts);
  assert.equal(annotateReading(['LATIDO, latido.', 'Latido.'])[0][0].gloss.word, 'latido');
  assert.equal(annotateReading(['LATIDO, latido.', 'Latido.'])[1][0].gloss, undefined);
});
test('literary vocabulary and verbs enter tracked practice and Zen without duplicate keys', () => {
  assert.ok(readingVocabulary.length >= 100);
  assert.ok(readingVerbs.length >= 65);
  assert.ok(readingVocabulary.every(g => !g.lemma && g.example));
  const settings = { ...DEFAULT_SETTINGS, tenses: ['present'], pronouns: ['vos'] };
  for (const id of ['lecturas-vocab', 'lecturas-verbs']) {
    const queue = buildQueue(emptyProgress(), settings, id);
    assert.equal(queue.length, 5);
    assert.ok(queue.every(item => item.track === id));
  }
  const pool = learningPool(emptyProgress(), settings);
  assert.equal(new Set(pool.map(i => i.key)).size, pool.length);
  const forms = trackItems(TRACKS.find(t => t.id === 'lecturas-verbs'), settings);
  assert.equal(forms.length, readingVerbs.length);
  assert.equal(forms.find(i => i.verb.lemma === 'arrastrar').answers[0], 'arrastrás');
  assert.equal(forms.find(i => i.verb.lemma === 'venir').answers[0], 'venís');
  assert.ok(zenPool(settings, 'vocab').some(i => i.source?.type === 'reading'));
  assert.ok(zenPool(settings, 'conjugation').some(i => i.verb.lemma === 'susurrar'));
});
test('every original passage has a separate plain Spanish reading aid', () => {
  assert.deepEqual(Object.keys(paraphrases), readings.map(r => r.id));
  for (const reading of readings) {
    assert.equal(paraphrases[reading.id].length, reading.blocks.length, reading.id);
    for (const [i, text] of paraphrases[reading.id].entries()) {
      assert.ok(typeof text === 'string' && text.trim().length > 0, reading.id);
      assert.notEqual(text, reading.blocks[i]);
    }
    assert.ok(annotate(reading.blocks.join('\n')).some(p => p.gloss), reading.id);
  }
});
test('phrases span line breaks without changing text or matching inside other words', () => {
  const text = 'Gritar era en\nvano. Estoy a salvo, no asalvo.';
  const parts = annotate(text);
  assert.equal(parts.map(p => p.text).join(''), text);
  assert.deepEqual(parts.filter(p => p.gloss).map(p => p.gloss.word), ['en vano', 'a salvo']);
  assert.equal(annotate('arrancarla').find(p => p.gloss).gloss.lemma, 'arrancar');
  assert.match(annotate('arrancarla')[0].gloss.grammar, /la máscara/);
});
test('curated verbs occur in the source and produce nonempty forms in all supported settings', () => {
  const text = readings.flatMap(r => r.blocks).join('\n').toLowerCase();
  for (const verb of readingVerbs) assert.ok(text.includes(verb.form.toLowerCase()), verb.lemma);
  for (const item of trackItems(TRACKS.find(t => t.id === 'lecturas-verbs'))) {
    assert.ok(typeof item.answers[0] === 'string' && item.answers[0].length > 0, item.key);
  }
});
