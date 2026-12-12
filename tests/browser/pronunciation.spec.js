import { test, expect } from '@playwright/test';
import recordings from '../../src/data/pronunciation-audio.json' with { type: 'json' };
const hasExerciseRecording = Boolean(recordings['exercise:vocab:vocab-che']);
const hasReadingRecording = Boolean(recordings['reading:lectura-01']);

async function mockSpeech(page, voices = [{ lang: 'es-AR', name: 'Español argentino' }]) {
  await page.addInitScript(({ voices }) => {
    window.__spoken = [];
    window.__audio = [];
    window.Audio = class {
      constructor(src) { this.src = src; this.playbackRate = 1; }
      play() { window.__audio.push({ src: this.src, rate: this.playbackRate }); window.__clip = this; this.onplaying?.(); return Promise.resolve(); }
      pause() { window.__cancelled++; }
      removeAttribute() {}
      load() {}
    };
    window.__cancelled = 0;
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    const synth = new EventTarget();
    synth.getVoices = () => voices;
    synth.cancel = () => { window.__cancelled++; };
    synth.speak = utterance => { window.__spoken.push({ text: utterance.text, rate: utterance.rate, lang: utterance.lang }); window.__utterance = utterance; utterance.onstart?.(); };
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
  }, { voices });
}

test('exercise audio waits for reveal, uses Spanish, and preserves keyboard controls', async ({ page }) => {
  await mockSpeech(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'VOCABULARIO', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar vocabulario', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escuchar oración', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostrar respuesta' }).click();
  await page.getByLabel('Velocidad').selectOption('0.75');
  await page.getByRole('button', { name: 'Escuchar oración', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Detener · Escuchar oración', exact: true })).toBeVisible();
  if (hasExerciseRecording) {
    expect(await page.evaluate(() => window.__spoken)).toEqual([]);
    expect(await page.evaluate(() => window.__audio)).toEqual([{ src: '/conjugaucho/' + recordings['exercise:vocab:vocab-che'].src, rate: 0.75 }]);
    await expect(page.getByText('Voz clonada · lectura generada con IA')).toBeVisible();
  } else {
    expect(await page.evaluate(() => window.__spoken)).toEqual([{ text: 'Che, ¿me pasás el mate?', rate: 0.75, lang: 'es-AR' }]);
  }
  await expect(page.getByRole('button', { name: 'Siguiente' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lo sabía' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Escuchar oración', exact: true })).toHaveCount(0);
});

test('poem and passage playback are exclusive and stop on navigation', async ({ page }) => {
  await mockSpeech(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'LECTURAS', exact: true }).click();
  await page.getByRole('button', { name: 'Escuchar texto completo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Detener · Escuchar texto completo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Escuchar parte 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escuchar texto completo', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Detener · Escuchar parte 1', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Detener · Escuchar parte 1', exact: true }).click();
  const count = await page.evaluate(() => window.__spoken.length);
  if (hasReadingRecording) await page.evaluate(() => window.__clip.onended());
  else await page.evaluate(() => window.__utterance.onend());
  expect(await page.evaluate(() => window.__spoken.length)).toBe(count);
  await page.getByRole('button', { name: 'Escuchar texto completo', exact: true }).click();
  await page.getByLabel('Elegí un texto').selectOption('lectura-02');
  await expect(page.getByRole('button', { name: /Detener/ })).toHaveCount(0);
  expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(0);
});

test('English-only devices show a helpful error and never speak in English', async ({ page }) => {
  await mockSpeech(page, [{ lang: 'en-US', name: 'English' }]);
  await page.goto('./');
  await page.getByRole('button', { name: 'CONJUGACIÓN', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar conjugación', exact: true }).click();
  await page.getByRole('button', { name: 'Mostrar respuesta' }).click();
  await page.getByRole('button', { name: 'Escuchar conjugación', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No hay una voz en español');
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
});

test('bundled cloned audio decodes, plays slowly, and reports a missing recording', async ({ page }) => {
  test.skip(!hasExerciseRecording, 'Generate the first pronunciation recording before testing the media decoder.');
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = class extends NativeAudio {
      constructor(src) { super(src); this.muted = true; window.__realAudio = this; }
    };
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'VOCABULARIO', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar vocabulario', exact: true }).click();
  await page.getByRole('button', { name: 'Mostrar respuesta' }).click();
  await page.getByLabel('Velocidad').selectOption('0.75');
  await page.getByRole('button', { name: 'Escuchar oración', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Detener · Escuchar oración', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__realAudio.currentTime)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__realAudio.playbackRate)).toBe(0.75);
  await page.getByRole('button', { name: 'Detener · Escuchar oración', exact: true }).click();
  expect(await page.evaluate(() => window.__realAudio.paused)).toBe(true);
  // A failed recording must not silently substitute an unrelated device voice.
  await page.route('**/audio/*.mp3', route => route.abort());
  await page.getByRole('button', { name: 'Escuchar oración', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(/No pudimos (cargar|reproducir)/);
});

test('a played recording is cached in full and serves byte ranges offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium' || !hasExerciseRecording, 'Requires Chromium service workers and a generated recording.');
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = class extends NativeAudio {
      constructor(src) { super(src); this.muted = true; window.__realAudio = this; }
    };
  });
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.getByRole('button', { name: 'VOCABULARIO', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar vocabulario', exact: true }).click();
  await page.getByRole('button', { name: 'Mostrar respuesta' }).click();
  await page.getByRole('button', { name: 'Escuchar oración', exact: true }).click();
  const src = '/conjugaucho/' + recordings['exercise:vocab:vocab-che'].src;
  await expect.poll(() => page.evaluate(async src => {
    const cache = await caches.open('conjugaucho-pronunciation');
    return (await cache.match(src))?.status;
  }, src)).toBe(200);
  if (await page.getByRole('button', { name: 'Detener · Escuchar oración', exact: true }).count()) {
    await page.getByRole('button', { name: 'Detener · Escuchar oración', exact: true }).click();
  }
  await context.setOffline(true);
  const range = await page.evaluate(async src => {
    const response = await fetch(src, { headers: { Range: 'bytes=0-63' } });
    return { status: response.status, length: (await response.arrayBuffer()).byteLength };
  }, src);
  expect(range).toEqual({ status: 206, length: 64 });
  await page.getByRole('button', { name: 'Escuchar oración', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__realAudio.currentTime)).toBeGreaterThan(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
