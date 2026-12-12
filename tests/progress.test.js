import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyProgress,
  readProgress,
  recordProgressResult,
  sanitizeProgress,
  writeProgress,
} from "../src/lib/progress.js";

const NOW = new Date("2026-09-04T12:00:00.000Z");

test("correct results advance mastery and incorrect results lower it", () => {
  let progress = emptyProgress();
  progress = recordProgressResult(progress, "vocab:a", true, NOW);
  assert.equal(progress.items["vocab:a"].stage, 1);
  assert.equal(progress.items["vocab:a"].correct, 1);
  progress = recordProgressResult(progress, "vocab:a", false, NOW);
  assert.equal(progress.items["vocab:a"].stage, 0);
  assert.equal(progress.items["vocab:a"].streak, 0);
});

test("invalid stored data falls back safely", () => {
  const storage = { getItem: () => "not-json" };
  assert.deepEqual(readProgress(storage), emptyProgress());
  assert.deepEqual(sanitizeProgress({ version: 99, items: { bad: true } }), emptyProgress());
});

test("progress can be written and read", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const progress = recordProgressResult(emptyProgress(), "grammar:serestar:se1", true, NOW);
  assert.equal(writeProgress(storage, progress), true);
  assert.deepEqual(readProgress(storage), progress);
});


test("partial recall keeps mastery level without counting a correct answer", () => {
  let progress = recordProgressResult(emptyProgress(), "vocab:a", "known", NOW);
  progress = recordProgressResult(progress, "vocab:a", "almost", NOW);
  assert.equal(progress.items["vocab:a"].stage, 1);
  assert.equal(progress.items["vocab:a"].correct, 1);
  assert.equal(progress.items["vocab:a"].attempts, 2);
  assert.equal(progress.items["vocab:a"].streak, 0);
});
