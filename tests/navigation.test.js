import test from 'node:test';
import assert from 'node:assert/strict';
import { readNavigation, writeNavigation } from '../src/lib/navigation.js';
import { readProgressStatus, sanitizeProgress } from '../src/lib/progress.js';

test('history from old builds, resets and malformed sessions falls back safely', () => {
  assert.deepEqual(readNavigation(null, 'initial'), {});
  assert.deepEqual(readNavigation({ conjugaucho: { version: 1, resetId: 'old' } }, 'new'), {});
  const state = { conjugaucho: { version: 1, resetId: 'initial', subject: 'grammar', session: { items: [null] } } };
  assert.deepEqual(readNavigation(state, 'initial'), { subject: 'grammar', view: 'learn' });
});

test('history write failure does not crash practice', () => {
  assert.doesNotThrow(() => writeNavigation({ replaceState: () => { throw new Error('Quota'); } }, {}, 'initial'));
});

test('corrupt and newer progress is reported without overwriting it', () => {
  for (const raw of ['{broken', 'null', '{"version":99,"items":{}}', '{"version":2,"items":[]}']) {
    const storage = { getItem: () => raw, setItem: () => assert.fail('must not write') };
    assert.ok(readProgressStatus(storage).error);
  }
});

test('stored counters and dates are finite and accented verb keys survive', () => {
  const value = sanitizeProgress({ version: 2, items: {
    'conjugation:oír:present:vos': { stage: 2.9, attempts: Infinity, correct: -5, nextDueAt: 'broken' },
    '__proto__': { stage: 5 },
  } });
  assert.equal(value.items['conjugation:oír:present:vos'].stage, 2);
  assert.equal(value.items['conjugation:oír:present:vos'].attempts, 0);
  assert.equal(value.items['conjugation:oír:present:vos'].nextDueAt, null);
});
