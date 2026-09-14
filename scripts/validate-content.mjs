import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readings, glosses, readingVocabulary, readingVerbs, annotate } from '../src/lib/readings.js';

const ROOT = new URL("../", import.meta.url);
const ALLOWED_REGISTERS = new Set([
  "neutral",
  "informal",
  "vulgar",
  "dated",
  "potentially-offensive",
]);
const FORBIDDEN_FIELDS = new Set(["region", "reviewerName", "reviewStatus"]);

async function load(path) {
  return JSON.parse(await readFile(new URL(path, ROOT), "utf8"));
}

function assertSource(source, label) {
  assert.equal(typeof source, "object", `${label}: source is required`);
  assert.equal(typeof source.type, "string", `${label}: source.type is required`);
  assert.equal(typeof source.license, "string", `${label}: source.license is required`);
}

function assertNoForbiddenFields(item, label) {
  for (const field of FORBIDDEN_FIELDS) {
    assert.ok(!(field in item), `${label}: ${field} is intentionally unsupported`);
  }
}

function assertUnique(items, field, label) {
  const values = items.map((item) => item[field]);
  assert.equal(new Set(values).size, values.length, `${label}: duplicate ${field}`);
}

function blankCount(sentence) {
  return sentence.split("___").length - 1;
}

function normalize(value) {
  return value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const vocab = await load("src/data/vocab.json");
assert.equal(vocab.length, 50, "vocab: expected exactly 50 entries");
assertUnique(vocab, "id", "vocab");
assertUnique(vocab, "word", "vocab");
for (const item of vocab) {
  const label = `vocab:${item.id ?? "missing-id"}`;
  assert.match(item.id ?? "", /^vocab-[a-z0-9-]+$/, `${label}: invalid id`);
  assert.equal(typeof item.word, "string", `${label}: word is required`);
  assert.equal(typeof item.clue, "string", `${label}: clue is required`);
  assert.ok(Array.isArray(item.answers) && item.answers.length > 0, `${label}: answers must be a non-empty array`);
  assert.ok(item.answers.every((answer) => typeof answer === "string" && answer.trim()), `${label}: invalid answer`);
  assert.equal(typeof item.example, "string", `${label}: example is required`);
  assert.ok(normalize(item.example).includes(normalize(item.word)), `${label}: example must use the vocabulary item`);
  assert.ok(ALLOWED_REGISTERS.has(item.register), `${label}: unsupported register`);
  assertSource(item.source, label);
  assertNoForbiddenFields(item, label);
}

const grammarFiles = [
  ["porpara", "src/data/porpara.json", new Set(["por", "para"])],
  ["pasttense", "src/data/pasttense.json", new Set(["preterite", "imperfect"])],
  ["serestar", "src/data/serestar.json", new Set(["ser", "estar"])],
];

let grammarCount = 0;
for (const [topic, path, answers] of grammarFiles) {
  const items = await load(path);
  grammarCount += items.length;
  assert.ok(items.length >= 40, `${topic}: expected at least 40 entries`);
  assertUnique(items, "id", topic);
  assertUnique(items, "sentence", topic);
  for (const item of items) {
    const label = `${topic}:${item.id ?? "missing-id"}`;
    assert.equal(blankCount(item.sentence ?? ""), 1, `${label}: sentence must contain exactly one ___`);
    assert.ok(answers.has(item.answer), `${label}: unsupported answer`);
    assert.equal(typeof item.fill, "string", `${label}: fill is required`);
    assert.ok(item.fill.trim(), `${label}: fill cannot be empty`);
    assert.equal(typeof item.explain, "string", `${label}: explanation is required`);
    assertSource(item.source, label);
    assertNoForbiddenFields(item, label);
  }
}

assertUnique(readings, 'id', 'readings');
assertUnique(glosses, 'id', 'glosses');
assertUnique(readingVocabulary, 'word', 'reading vocabulary');
assertUnique(readingVerbs, 'lemma', 'reading verbs');
for (const reading of readings) {
  assert.ok(reading.title && reading.blocks.length, reading.id);
  for (const block of reading.blocks) assert.equal(typeof block, 'string');
}
for (const gloss of glosses) {
  const reading = readings.find(r => r.id === gloss.readingId);
  assert.ok(reading && gloss.clue, gloss.id);
  assert.ok(annotate(reading.blocks.join('\n')).some(p => p.gloss?.id === gloss.id), gloss.word);
}
console.log(`Content valid: ${vocab.length + readingVocabulary.length} vocabulary entries, ${grammarCount} grammar exercises, ${readings.length} readings, and ${glosses.length} glosses.`);
