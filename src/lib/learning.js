import vocab from '../data/vocab.json' with { type: 'json' };
import baseVerbs from '../data/verbs.json' with { type: 'json' };
import { readingVocabulary, readingVerbs } from './readings.js';
import porpara from '../data/porpara.json' with { type: 'json' };
import serestar from '../data/serestar.json' with { type: 'json' };
import pasado from '../data/pasttense.json' with { type: 'json' };
import { conjugate } from './conjugate.js';
import { vocabProgressKey, conjugationProgressKey, grammarProgressKey, localDay } from './progress.js';

export const SUBJECTS = { vocab: 'Vocabulario', conjugation: 'Conjugación', grammar: 'Gramática' };
const verbs = [...baseVerbs, ...readingVerbs.filter(v => !baseVerbs.some(b => b.lemma === v.lemma))];
const vocabularyGroups = [
  ['esencial', 'Esencial argentino', ['che', 'dale', 'posta', 'copado', 'bárbaro', 're', 'viste']],
  ['comida', 'Comida y bebida', ['morfar', 'birra', 'frutilla', 'pochoclo', 'escabio', 'escabiar']],
  ['calle', 'Calle y transporte', ['bondi', 'remís', 'subte', 'vereda', 'nafta', 'kiosco']],
  ['trabajo', 'Trabajo y dinero', ['laburo', 'guita', 'luca', 'mango']],
  ['jerga', 'Jerga y trato', ['boludo', 'mina', 'quilombo', 'chorro', 'yuta', 'ortiva', 'chamuyar', 'chamuyo', 'afanar', 'careta']],
];
const groupedWords = new Set(vocabularyGroups.flatMap(([, , words]) => words));
const basicVerbs = ['hablar', 'comer', 'vivir', 'trabajar', 'aprender', 'escribir'];
const irregularVerbs = ['tener', 'venir', 'poder', 'querer', 'hacer', 'decir'];
export const TRACKS = [
  ...vocabularyGroups.map(([id, label, words]) => ({ id, label, type: 'vocab', items: vocab.filter(v => words.includes(v.word)) })),
  { id: 'cotidiana', label: 'Vida cotidiana', type: 'vocab', items: vocab.filter(v => !groupedWords.has(v.word)) },
  ...[
    ['presente', 'Presente básico', 'present', basicVerbs],
    ['irregular', 'Presente irregular', 'present', irregularVerbs],
    ['preterito', 'Pretérito', 'preterite', [...basicVerbs, ...irregularVerbs]],
    ['imperfecto', 'Imperfecto', 'imperfect', [...basicVerbs, ...irregularVerbs]],
    ['imperativo', 'Imperativo con vos', 'imperative', [...basicVerbs, ...irregularVerbs, 'poner', 'salir']],
    ['subjuntivo', 'Subjuntivo', 'subjunctive', [...basicVerbs, ...irregularVerbs]],
  ].map(([id, label, tense, lemmas], index) => ({ id, label, type: 'conjugation', tense, lemmas, order: index })),
  ...[['porpara', 'Por / Para', porpara], ['serestar', 'Ser / Estar', serestar], ['pasttense', 'Pretérito / Imperfecto', pasado]]
    .map(([id, label, items]) => ({ id, label, type: 'grammar', items })),
  { id: 'lecturas-vocab', label: 'Palabras de las lecturas', type: 'vocab', items: readingVocabulary },
  { id: 'lecturas-verbs', label: 'Verbos de las lecturas', type: 'conjugation', reading: true, lemmas: readingVerbs.map(v => v.lemma) },
];

export const DEFAULT_SETTINGS = {
  interaction: 'flashcard', accents: false, goal: 20,
  tenses: ['present', 'preterite', 'imperfect', 'future', 'conditional', 'imperative', 'subjunctive'],
  pronouns: ['vos', 'yo', 'el', 'nosotros', 'ustedes'],
};

export function readSettings(storage) {
  try {
    const value = JSON.parse(storage.getItem('conjugaucho:settings') ?? '{}');
    return {
      ...DEFAULT_SETTINGS,
      theme: value.theme === 'dark' || value.theme === 'light' ? value.theme
        : storage.getItem('conjugaucho:darkMode') === 'true' ? 'dark' : storage.getItem('conjugaucho:darkMode') === 'false' ? 'light' : null,
      interaction: value.interaction === 'typing' ? 'typing' : 'flashcard',
      accents: typeof value.accents === 'boolean' ? value.accents : storage.getItem('conjugaucho:requireAccents') === 'true',
      goal: [0, 10, 20, 40].includes(value.goal) ? value.goal : 20,
      tenses: Array.isArray(value.tenses) && value.tenses.some(t => DEFAULT_SETTINGS.tenses.includes(t)) ? [...new Set(value.tenses.filter(t => DEFAULT_SETTINGS.tenses.includes(t)))] : DEFAULT_SETTINGS.tenses,
      pronouns: Array.isArray(value.pronouns) && value.pronouns.some(p => [...DEFAULT_SETTINGS.pronouns, 'ellos'].includes(p)) ? [...new Set(value.pronouns.filter(p => [...DEFAULT_SETTINGS.pronouns, 'ellos'].includes(p)))] : DEFAULT_SETTINGS.pronouns,
    };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

export function trackItems(track, settings = DEFAULT_SETTINGS) {
  if (track.type === 'vocab') return track.items.map(item => ({ ...item, key: vocabProgressKey(item), type: 'vocab', track: track.id }));
  if (track.type === 'grammar') return track.items.map(item => ({ ...item, key: grammarProgressKey(track.id, item), type: 'grammar', track: track.id }));
  if (track.reading) return settings.tenses.flatMap(tense => trackItems({ ...track, reading: false, tense }, settings));
  if (!settings.tenses.includes(track.tense)) return [];
  const pronouns = track.tense === 'imperative' ? settings.pronouns.filter(p => p === 'vos') : settings.pronouns;
  return pronouns.flatMap(pronounKey => track.lemmas.map(lemma => {
    const verb = verbs.find(v => v.lemma === lemma);
    const item = { verb, pronounKey, tense: track.tense };
    return { ...item, key: conjugationProgressKey(item), type: 'conjugation', track: track.id, answers: [conjugate(lemma, pronounKey, track.tense)] };
  }));
}

// Tracks unlock from retained forms, while new forms enter in groups of five.
export function availableTracks(progress, settings = DEFAULT_SETTINGS) {
  let previousReady = true;
  let prerequisite = null;
  return TRACKS.map(track => {
    if (track.type !== 'conjugation' || track.reading) return { ...track, unlocked: true };
    const items = trackItems(track, settings);
    if (!items.length) return { ...track, unlocked: false, excluded: true };
    const retained = items.filter(i => (progress.items[i.key]?.stage ?? 0) >= 2).length;
    const started = items.some(i => progress.items[i.key]);
    const unlocked = previousReady || started;
    const result = { ...track, unlocked, prerequisite };
    const required = Math.ceil(items.length * 0.6);
    previousReady = unlocked && retained >= required;
    prerequisite = { label: track.label, remaining: Math.max(0, required - retained), required };
    return result;
  });
}

export function learningPool(progress, settings = DEFAULT_SETTINGS, trackId = null) {
  const pool = availableTracks(progress, settings).filter(t => t.unlocked && (!trackId || t.id === trackId)).flatMap(track => {
    const items = trackItems(track, settings);
    const introduced = items.filter(i => progress.items[i.key]);
    const retained = introduced.filter(i => progress.items[i.key].stage >= 1).length;
    const allowance = track.type === 'conjugation' ? Math.max(0, 5 + retained - introduced.length) : 5;
    return [...introduced, ...items.filter(i => !progress.items[i.key]).slice(0, allowance)];
  });
  // Keep previously studied combinations reviewable after migrating older progress.
  if (!trackId) {
    const keys = new Set(pool.map(i => i.key));
    for (const key of Object.keys(progress.items)) {
      if (keys.has(key) || !key.startsWith('conjugation:')) continue;
      const [, lemma, tense, pronounKey] = key.split(':');
      const verb = verbs.find(v => v.lemma === lemma);
      if (!verb || !settings.tenses.includes(tense) || !settings.pronouns.includes(pronounKey)) continue;
      const answer = conjugate(lemma, pronounKey, tense);
      if (answer) pool.push({ key, type: 'conjugation', verb, tense, pronounKey, answers: [answer] });
    }
  }
  let newConjugations = 0;
  return [...new Map(pool.map(item => [item.key, item])).values()].filter(item =>
    item.type !== 'conjugation' || progress.items[item.key] || ++newConjugations <= 5);
}

export function buildQueue(progress, settings = DEFAULT_SETTINGS, trackId = null, now = Date.now(), subject = null) {
  const pool = learningPool(progress, settings, trackId).filter(i => !subject || i.type === subject);
  const due = pool.filter(i => progress.items[i.key] && Date.parse(progress.items[i.key].nextDueAt ?? 0) <= now)
    .sort((a, b) => progress.items[a.key].stage - progress.items[b.key].stage || Date.parse(progress.items[a.key].nextDueAt) - Date.parse(progress.items[b.key].nextDueAt));
  const unseen = pool.filter(i => !progress.items[i.key]);
  function interleave(items) {
    const buckets = Object.keys(SUBJECTS).map(type => items.filter(i => i.type === type));
    const ordered = [];
    while (buckets.some(b => b.length)) for (const bucket of buckets) if (bucket.length) ordered.push(bucket.shift());
    return ordered;
  }
  const remaining = settings.goal - (progress.days?.[localDay(new Date(now))] ?? 0);
  // A goal suggests a stopping point, never disables tracked learning.
  const roundSize = settings.goal && remaining > 0 ? Math.min(10, remaining) : 10;
  return [...interleave(due), ...interleave(unseen).slice(0, 5)].slice(0, roundSize);
}

export function zenPool(settings, type) {
  if (type !== 'conjugation') return TRACKS.filter(t => t.type === type).flatMap(t => trackItems(t, settings));
  return settings.tenses.flatMap(tense => settings.pronouns.filter(p => tense !== 'imperative' || ['vos', 'el', 'nosotros', 'ustedes'].includes(p))
    .flatMap(pronounKey => verbs.map(verb => {
      const item = { verb, tense, pronounKey };
      return { ...item, type, key: conjugationProgressKey(item), answers: [conjugate(verb.lemma, pronounKey, tense)] };
    })));
}

export function dayStreak(progress, today = new Date()) {
  const date = new Date(today);
  if (!progress.days?.[localDay(date)]) date.setDate(date.getDate() - 1);
  let count = 0;
  while (progress.days?.[localDay(date)]) { count++; date.setDate(date.getDate() - 1); }
  return count;
}
