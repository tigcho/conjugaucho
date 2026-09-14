import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyProgress, recordProgressResult, sanitizeProgress, localDay } from '../src/lib/progress.js';
import { TRACKS, DEFAULT_SETTINGS, availableTracks, learningPool, buildQueue, trackItems, dayStreak, readSettings } from '../src/lib/learning.js';

const now = new Date('2026-09-10T12:00:00Z');
const key = 'vocab:vocab-che';

test('three ratings produce distinct strengths and due dates through level five', () => {
  let progress = emptyProgress();
  for (let index = 0; index < 5; index++) progress = recordProgressResult(progress, key, 'known', now);
  assert.equal(progress.items[key].stage, 5);
  assert.equal(Date.parse(progress.items[key].nextDueAt) - now.getTime(), 60 * 86400000);
  const almost = recordProgressResult(progress, key, 'almost', now);
  assert.equal(almost.items[key].stage, 5);
  assert.equal(Date.parse(almost.items[key].nextDueAt) - now.getTime(), 12 * 3600000);
  const unknown = recordProgressResult(progress, key, 'unknown', now);
  assert.equal(unknown.items[key].stage, 4);
  assert.equal(unknown.items[key].wrongCount, 1);
  assert.equal(Date.parse(unknown.items[key].nextDueAt) - now.getTime(), 300000);
  assert.equal(unknown.days[localDay(now)], 6);
});

test('version one progress migrates without losing mastery or due dates', () => {
  const old = { version: 1, items: { [key]: { attempts: 4, stage: 3, correct: 3, nextDueAt: now.toISOString() } } };
  const progress = sanitizeProgress(old);
  assert.equal(progress.version, 2);
  assert.equal(progress.items[key].stage, 3);
  assert.equal(progress.items[key].nextDueAt, now.toISOString());
  assert.deepEqual(progress.days, {});
});

test('mixed queue prioritizes due items and excludes future reviews', () => {
  let progress = recordProgressResult(emptyProgress(), key, 'unknown', new Date(now.getTime() - 600000));
  progress = recordProgressResult(progress, 'vocab:vocab-dale', 'known', now);
  const queue = buildQueue(progress, DEFAULT_SETTINGS, null, now.getTime());
  assert.equal(queue[0].key, key);
  assert.ok(!queue.some(i => i.key === 'vocab:vocab-dale'));
  assert.equal(new Set(queue.map(i => i.type)).size, 3);
  assert.equal(new Set(queue.map(i => i.key)).size, queue.length);
});

test('new conjugations enter in batches and later tracks require retention', () => {
  let progress = emptyProgress();
  const pool = learningPool(progress);
  assert.equal(pool.filter(i => i.type === 'conjugation').length, 5);
  assert.equal(availableTracks(progress).find(t => t.id === 'irregular').unlocked, false);
  const firstTrack = TRACKS.find(t => t.id === 'presente');
  for (const item of trackItems(firstTrack).slice(0, 18)) {
    progress = recordProgressResult(progress, item.key, 'known', now);
    progress = recordProgressResult(progress, item.key, 'known', now);
  }
  assert.equal(availableTracks(progress).find(t => t.id === 'irregular').unlocked, true);
});

test('daily goal suggests a finite round but permits tracked practice after completion', () => {
  const progress = emptyProgress();
  progress.days[localDay(now)] = 20;
  assert.equal(buildQueue(progress, DEFAULT_SETTINGS, null, now.getTime()).length, 5);
  progress.days[localDay(now)] = 19;
  assert.equal(buildQueue(progress, DEFAULT_SETTINGS, null, now.getTime()).length, 1);
  assert.equal(buildQueue(progress, { ...DEFAULT_SETTINGS, goal: 0 }, null, now.getTime()).length, 5);
});

test('vos-only learners can unlock the next track with eligible forms', () => {
  const settings = { ...DEFAULT_SETTINGS, pronouns: ['vos'] };
  let progress = emptyProgress();
  for (const item of trackItems(TRACKS.find(t => t.id === 'presente'), settings).slice(0, 4)) {
    progress = recordProgressResult(progress, item.key, 'known', now);
    progress = recordProgressResult(progress, item.key, 'known', now);
  }
  assert.equal(availableTracks(progress, settings).find(t => t.id === 'irregular').unlocked, true);
  assert.equal(availableTracks(progress).find(t => t.id === 'irregular').unlocked, false);
});

test('excluded tenses and ineligible imperative pronouns do not block later tracks', () => {
  const settings = { ...DEFAULT_SETTINGS, tenses: ['imperative', 'subjunctive'], pronouns: ['yo'] };
  const tracks = availableTracks(emptyProgress(), settings);
  assert.equal(tracks.find(t => t.id === 'imperativo').excluded, true);
  assert.equal(tracks.find(t => t.id === 'subjuntivo').unlocked, true);
});

test('subject queues stay scoped while home queue remains mixed', () => {
  const scoped = buildQueue(emptyProgress(), DEFAULT_SETTINGS, null, now.getTime(), 'grammar');
  assert.ok(scoped.length > 0);
  assert.ok(scoped.every(i => i.type === 'grammar'));
  assert.equal(new Set(buildQueue(emptyProgress(), DEFAULT_SETTINGS, null, now.getTime()).map(i => i.type)).size, 3);
});

test('empty saved filters fall back to a usable practice pool', () => {
  const settings = readSettings({ getItem: key => key === 'conjugaucho:settings' ? JSON.stringify({ tenses: [], pronouns: [] }) : null });
  assert.deepEqual(settings.tenses, DEFAULT_SETTINGS.tenses);
  assert.deepEqual(settings.pronouns, DEFAULT_SETTINGS.pronouns);
});

test('previously studied combinations outside curated tracks remain reviewable', () => {
  const oldKey = 'conjugation:mirar:future:vos';
  const progress = recordProgressResult(emptyProgress(), oldKey, 'unknown', new Date(now.getTime() - 600000));
  assert.ok(buildQueue(progress, DEFAULT_SETTINGS, null, now.getTime()).some(i => i.key === oldKey));
});

test('daily streak tolerates today not having been studied yet', () => {
  const progress = emptyProgress();
  for (let offset = 1; offset <= 3; offset++) {
    const date = new Date(now); date.setDate(date.getDate() - offset);
    progress.days[localDay(date)] = 1;
  }
  assert.equal(dayStreak(progress, now), 3);
});

test('settings migrate prior theme and accent preferences and reject invalid values', () => {
  const storage = { getItem: key => ({ 'conjugaucho:darkMode': 'true', 'conjugaucho:requireAccents': 'true' })[key] ?? null };
  assert.equal(readSettings(storage).theme, 'dark');
  assert.equal(readSettings(storage).accents, true);
  assert.equal(readSettings({ getItem: () => '{broken' }).goal, 20);
});
