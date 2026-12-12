import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Buffer } from 'node:buffer';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TRACKS, DEFAULT_SETTINGS, buildQueue, trackItems } from '../src/lib/learning.js';
import { localDay } from '../src/lib/progress.js';

// Exercise actual rendered homepage content without launching a browser/model.
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/LearningHome.jsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic',
  loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' },
});
const { default: LearningHome } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const now = new Date('2026-10-21T12:00:00Z').getTime();
const settings = { ...DEFAULT_SETTINGS, goal: 10, tenses: ['present'], pronouns: ['vos'] };
const empty = () => ({ version: 2, items: {}, days: {} });
const item = id => trackItems(TRACKS.find(track => track.id === id), settings)[0];
function render(progress = empty(), overrides = {}) {
  return renderToStaticMarkup(createElement(LearningHome, {
    progress, settings, queue: buildQueue(progress, settings, null, now), due: [],
    firstVisit: !Object.keys(progress.items).length, now, onStart() {}, ...overrides,
  }));
}

test('mixed-round title names the actual subjects while inline vocabulary answer uses its own example', () => {
  const html = render();
  assert.match(html, /<h2 id="recommended-title">Repaso mixto<\/h2>/);
  assert.match(html, /Una ronda de vocabulario, conjugación y gramática\./);
  assert.match(html, /<p lang="es-AR">che<\/p>/);
  assert.match(html, /<blockquote lang="es-AR">Che, ¿me pasás el mate\?<\/blockquote>/);
  assert.equal((html.match(/<button /g) ?? []).length, 1);
  assert.doesNotMatch(html, /Explorar|Repasar por materia/);
  assert.match(html, /Áreas de estudio/);
});

test('single-subject sessions do not claim to be mixed or name an unrelated track', () => {
  const progress = empty();
  const conjugation = render(progress, { queue: buildQueue(progress, settings, null, now, 'conjugation') });
  assert.match(conjugation, /<h2 id="recommended-title">Presente básico<\/h2>/);
  assert.doesNotMatch(conjugation, /Repaso mixto|Una ronda de vocabulario/);
  const vocabulary = render(progress, { queue: [item('esencial'), item('comida')] });
  assert.match(vocabulary, /<h2 id="recommended-title">Vocabulario<\/h2>/);
});

test('metrics retain daily goal, deduplicate due reviews and scope mastery to real catalogue keys', () => {
  const che = item('esencial');
  const grammar = item('porpara');
  const conjugation = item('presente');
  const future = new Date(now + 86400000).toISOString();
  const progress = { version: 2, days: { [localDay(new Date(now))]: 12 }, items: {
    [che.key]: { stage: 3, nextDueAt: future },
    [grammar.key]: { stage: 3, nextDueAt: future },
    [conjugation.key]: { stage: 2, nextDueAt: new Date(now - 1).toISOString() },
    'conjugation:hablar:preterite:vos': { stage: 5, nextDueAt: future },
  } };
  const catalogueCount = new Set(TRACKS.flatMap(track => trackItems(track, settings)).map(entry => entry.key)).size;
  const html = render(progress, { due: [conjugation, conjugation, che, item('comida')] });
  assert.match(html, /<span>12<small> \/ 10<\/small><\/span>/);
  assert.match(html, /<progress value="10" max="10" aria-label="12 de 10 ejercicios completados hoy"/);
  assert.match(html, /Para repasar<\/dt><dd>1<\/dd>/);
  assert.ok(html.includes(`title="2 de ${catalogueCount} ejercicios con tus filtros actuales dominados">2 dominados</dd>`));
  assert.ok(catalogueCount > Object.keys(progress.items).length);
  const singular = render({ version: 2, days: {}, items: { [che.key]: progress.items[che.key] } });
  assert.match(singular, />1 dominado<\/dd>/);
  const noGoal = render(progress, { settings: { ...settings, goal: 0 } });
  const completion = noGoal.match(/<div class="completion-stat">(.*?)<\/div>/s)[1];
  assert.match(completion, /sin meta diaria/);
  assert.match(completion, /<dd><span>12<\/span><\/dd>/);
  assert.doesNotMatch(completion, /<progress/);
});
