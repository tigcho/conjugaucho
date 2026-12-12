import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const btn = (page, name) => page.getByRole('button', { name, exact: true });
const homePractice = page => page.getByRole('button', { name: 'Continuar aprendiendo', exact: true });
const progress = page => page.evaluate(() => JSON.parse(localStorage.getItem('conjugaucho:progress')));
const settings = { theme: 'light', interaction: 'flashcard', accents: false, goal: 20, tenses: ['present'], pronouns: ['vos'] };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(value => {
    if (!localStorage.getItem('conjugaucho:settings')) localStorage.setItem('conjugaucho:settings', JSON.stringify(value));
  }, settings);
});

test('mixed round, keyboard, persistence and round completion', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-AR');
  await homePractice(page).click();
  for (let index = 0; index < 5; index++) {
    await expect(page.locator('.study-toolbar')).toContainText(`Ejercicio ${index + 1} de 5`);
    if (await page.locator('.study-choices').count()) await page.locator('.study-choices button').first().click();
    else { await page.getByRole('button', { name: /Mostrar respuesta/ }).click(); await page.keyboard.press('3'); }
    await expect.poll(async () => Object.values((await progress(page))?.days ?? {})[0]).toBe(index + 1);
    await page.keyboard.press('Space');
  }
  await expect(page.getByRole('heading', { name: 'Buen repaso.' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Buen repaso.' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('navigation, visible topics, history and reset invalidation', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'CONJUGACIÓN').click();
  await expect(page.locator('.topic-list')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Presente básico', exact: true })).toBeVisible();
  await expect(page.locator('.track-list')).toHaveCount(0);
  await btn(page, 'Progreso').click();
  await expect(page.locator('.track-list')).toBeVisible();
  await page.goBack();
  await btn(page, 'Practicar conjugación').click();
  await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect.poll(async () => Object.keys((await progress(page))?.items ?? {}).length).toBe(1);
  await page.goBack(); await page.goForward();
  await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();
  await expect(btn(page, 'Volver')).toHaveCount(0);
  await expect(btn(page, 'Corregir evaluación')).toHaveCount(0);
  await btn(page, 'CONJUGAUCHO').click();
  await btn(page, 'Configuración').click(); await btn(page, 'Reiniciar progreso').click(); await btn(page, 'Sí, reiniciar').click();
  await expect.poll(async () => Object.keys((await progress(page))?.items ?? {}).length).toBe(0);
  await page.goBack();
  await expect(page.locator('.study-card')).toHaveCount(0);
});

test('strict accents, retained answer, grammar feedback and hints', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Exigir acentos' }).check();
  await btn(page, 'Configuración').click(); await btn(page, 'CONJUGACIÓN').click(); await btn(page, 'Practicar conjugación').click();
  await page.getByLabel('Escribí la conjugación').fill('hablas'); await btn(page, 'Comprobar').click();
  await expect(page.getByRole('status').filter({ hasText: 'Tu respuesta' })).toContainText('no coincide');
  await page.getByRole('button', { name: /^No sabía/ }).click();
  await expect(page.locator('.submitted-answer')).toContainText('hablas');
  await btn(page, 'GRAMÁTICA').click(); await btn(page, 'Practicar gramática').click();
  await expect(page.locator('#study-hint')).toHaveCount(0);
  await btn(page, 'Ver pista').click(); await expect(page.locator('#study-hint')).toBeVisible();
  await btn(page, 'PARA').click(); await expect(page.locator('.submitted-answer')).toContainText('PARA');
  await expect(page.locator('.blank-target')).toHaveText('por');
});

test('vocabulary meaning prompts hide the Argentine word until reveal', async ({ page }, testInfo) => {
  await page.goto('./');
  await btn(page, 'VOCABULARIO').click(); await btn(page, 'Practicar vocabulario').click();
  await expect(page.getByRole('heading', { name: 'interjección para llamar la atención' })).toBeVisible();
  await expect(page.locator('.study-card')).not.toContainText(/\bche\b/i);
  await expect(page.locator('.study-answer')).toHaveCount(0);
  await expect(page.locator('blockquote')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('meaning-first-mobile.png'), fullPage: true });
  await page.keyboard.press('Space');
  await expect(page.locator('.study-answer > p')).toHaveText('che');
  await expect(page.locator('blockquote')).toContainText('¿me pasás el mate?');
  await page.keyboard.press('3'); await page.keyboard.press('Space');
  await expect(page.locator('.study-word h2')).toHaveText('expresión de acuerdo o impulso');
  await expect(page.locator('.study-answer')).toHaveCount(0);
  await expect(page.locator('.study-composition')).not.toContainText('El sentido cambia con el tono');
});

test('vocabulary typing accepts Argentine words, not the displayed meaning', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await btn(page, 'Configuración').click();
  await btn(page, 'VOCABULARIO').click(); await btn(page, 'Practicar vocabulario').click();
  await page.getByLabel('Escribí la palabra argentina').fill('oye'); await btn(page, 'Comprobar').click();
  await expect(page.getByRole('status').filter({ hasText: 'Tu respuesta' })).toContainText('no coincide');
  await page.getByRole('button', { name: /^No sabía/ }).click();
  await expect(page.locator('.study-answer > p')).toHaveText('che');
  await page.keyboard.press('Space');
  await page.getByLabel('Escribí la palabra argentina').fill(' DALE '); await btn(page, 'Comprobar').click();
  await expect(page.getByRole('status').filter({ hasText: 'Tu respuesta' })).toContainText('correcta');
  await page.keyboard.press('3');
  await expect(page.locator('.study-result')).toContainText('Lo sabías');
  await expect(page.locator('.study-answer > p')).toHaveText('dale');
});

test('completed daily goal permits tracking, Zen does not change progress', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    localStorage.setItem('conjugaucho:progress', JSON.stringify({version:2,items:{},days:{[day]:20}}));
  });
  await page.reload(); await homePractice(page).click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect.poll(async () => Object.values((await progress(page))?.days ?? {})[0]).toBe(21);
  await btn(page, 'CONJUGAUCHO').click(); const before = await progress(page);
  await btn(page, 'VOCABULARIO').click(); await btn(page, 'Práctica libre').click(); await page.keyboard.press('Space'); await page.keyboard.press('1'); await page.keyboard.press('Space');
  expect(await progress(page)).toEqual(before);
});

test('corrupt storage is preserved and failure is visible', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('conjugaucho:progress', '{broken'));
  await page.reload(); await expect(page.getByRole('alert')).toContainText('No pudimos leer');
  await homePractice(page).click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  expect(await page.evaluate(() => localStorage.getItem('conjugaucho:progress'))).toBe('{broken');
});

test('blocked writes warn without breaking practice', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; });
  await homePractice(page).click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect(page.getByRole('alert')).toContainText('No pudimos guardar');
  await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();
});

test('another tab preserves previous responses', async ({ page, context }) => {
  await page.goto('./'); const other = await context.newPage(); await other.goto('./');
  await homePractice(page).click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect.poll(async () => Object.keys((await progress(page))?.items ?? {}).length).toBe(1);
  await btn(other, 'CONJUGACIÓN').click(); await btn(other, 'Practicar conjugación').click(); await other.keyboard.press('Space'); await other.keyboard.press('3');
  await expect.poll(async () => Object.keys((await progress(page))?.items ?? {}).length).toBe(2);
  await other.close();
});

test('production app reloads offline with local fonts and assets', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service-worker offline emulation is only reliable in Chromium');
  const externalRequests = [];
  page.on('request', request => { if (new URL(request.url()).hostname !== '127.0.0.1') externalRequests.push(request.url()); });
  await page.goto('./');
  const icon = await page.request.get('mate.svg');
  expect(icon.ok()).toBe(true);
  expect(icon.headers()['content-type']).toContain('image/svg+xml');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true); await page.reload();
  await homePractice(page).click(); await page.keyboard.press('Space');
  await expect(page.locator('.study-answer')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-AR');
  expect(externalRequests).toEqual([]);
});

test('desktop/mobile accessibility and layout in both themes', async ({ page }, testInfo) => {
  await page.goto('./');
  for (const theme of ['Claro', 'Oscuro']) {
    await btn(page, 'Configuración').click(); await page.getByRole('radio', { name: theme, exact: true }).check();
    expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`exercise-${theme}.png`), fullPage: true });
    await btn(page, 'Configuración').click();
    await page.setViewportSize({width:390,height:844});
    await homePractice(page).click(); await page.keyboard.press('Space');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
    await btn(page, 'CONJUGAUCHO').click();
  }
});


test('typing feedback, self-assessment and conjugation round totals agree', async ({ page }, testInfo) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await btn(page, 'Configuración').click();
  await btn(page, 'CONJUGACIÓN').click();
  await btn(page, 'Practicar conjugación').click();
  const answers = ['hablas', 'incorrecta', 'vivís', 'trabajás', 'aprendés'];
  const ratings = ['Lo sabía', 'Casi', 'No sabía', 'Lo sabía', 'Lo sabía'];
  for (let i = 0; i < answers.length; i++) {
    await expect(page.getByLabel('Escribí la conjugación')).toBeFocused();
    await expect(page.getByLabel('Escribí la conjugación')).toHaveValue('');
    await page.keyboard.insertText(answers[i]);
    await page.getByLabel('Escribí la conjugación').press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Tu respuesta' })).toContainText(i === 1 ? 'no coincide' : 'correcta');
    await expect(page.locator('.study-answer')).toBeVisible();
    if (i === 1) {
      // An incorrect written answer cannot become a success through either input path.
      await expect(page.getByRole('button', { name: /^Lo sabía/ })).toBeDisabled();
      await expect(page.locator('.recall-guidance')).toContainText('sin sumar un acierto');
      await page.keyboard.press('3');
      expect(Object.values((await progress(page))?.days ?? {}).reduce((a, b) => a + b, 0)).toBe(i);
      await expect(page.locator('.study-result')).toHaveCount(0);
    }
    if (i === 0) {
      for (const width of [1365, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: testInfo.outputPath(`typing-feedback-${width}.png`), fullPage: true });
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      }
    }
    // Checking alone must not save an assessment or allow skipping it.
    expect(Object.values((await progress(page))?.days ?? {}).reduce((a, b) => a + b, 0)).toBe(i);
    await expect(page.getByRole('button', { name: /Siguiente|Terminar ronda/ })).toHaveCount(0);
    await page.getByRole('button', { name: new RegExp(`^${ratings[i]}`) }).click();
    await expect.poll(async () => Object.values((await progress(page))?.days ?? {}).reduce((a, b) => a + b, 0)).toBe(i + 1);
    if (i === 0) {
      await page.reload();
      await expect(page.locator('.submitted-answer').first()).toContainText(answers[i]);
      await expect(page.locator('.study-result')).toContainText('Lo sabías');
    }
    if (i % 2 === 0) await page.keyboard.press('Space');
    else await page.getByRole('button', { name: /Siguiente|Terminar ronda/ }).click();
  }
  await expect(page.locator('.round-summary')).toContainText('Evaluaste 3 como «Lo sabía»');
  const items = Object.values((await progress(page)).items);
  expect(items.reduce((sum, item) => sum + item.correct, 0)).toBe(3);
});


test('writing can reveal an unknown answer without entering text', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await btn(page, 'Configuración').click();
  for (const subject of ['vocabulario', 'conjugación']) {
    await btn(page, subject.toLocaleUpperCase()).click();
    await btn(page, `Practicar ${subject}`).click();
    const before = await progress(page);
    await expect(page.locator('#study-answer-input')).toHaveValue('');
    await expect(btn(page, 'Comprobar')).toBeDisabled();
    await btn(page, 'No sé · Mostrar respuesta').click();
    await expect(page.locator('.study-answer')).toBeVisible();
    await expect(page.locator('.submitted-answer')).toHaveCount(0);
    await expect(page.getByText('Tu respuesta no coincide', { exact: false })).toHaveCount(0);
    expect(await progress(page)).toEqual(before);
    await page.keyboard.press('1');
    await expect(page.locator('.study-result')).toContainText('Para repasar');
    await page.keyboard.press('Space');
    await expect(page.locator('#study-answer-input')).toBeFocused();
    await expect(page.locator('#study-answer-input')).toHaveValue('');
  }
});


test('empty Enter or Space skips writing immediately and focuses the next exercise', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await btn(page, 'Configuración').click();
  await btn(page, 'VOCABULARIO').click();
  await btn(page, 'Practicar vocabulario').click();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('#study-answer-input')).toBeFocused();
    if (i === 0) {
      // A space within a real answer remains ordinary text input.
      await page.keyboard.insertText('una');
      await page.keyboard.press('Space');
      await expect(page.locator('#study-answer-input')).toHaveValue('una ');
      await page.locator('#study-answer-input').fill('');
    }
    await page.keyboard.press(i % 2 === 0 ? 'Enter' : 'Space');
    await expect.poll(async () => Object.values((await progress(page))?.days ?? {}).reduce((a, b) => a + b, 0)).toBe(i + 1);
    if (i < 4) {
      await expect(page.locator('.study-toolbar')).toContainText(`Ejercicio ${i + 2} de 5`);
      await expect(page.locator('#study-answer-input')).toHaveValue('');
    }
  }
  await expect(page.locator('.round-summary')).toContainText('Evaluaste 0 como «Lo sabía»');
  expect(Object.values((await progress(page)).items).every(item => item.wrongCount === 1)).toBe(true);
  await btn(page, 'CONJUGACIÓN').click();
  const before = await progress(page);
  await btn(page, 'Práctica libre').click();
  for (const key of ['Space', 'Enter']) {
    await expect(page.locator('#study-answer-input')).toBeFocused();
    const previousPrompt = await page.locator('.study-card').innerText();
    await page.keyboard.press(key);
    await expect.poll(() => page.locator('.study-card').innerText()).not.toBe(previousPrompt);
    await expect(page.locator('#study-answer-input')).toHaveValue('');
  }
  expect(await progress(page)).toEqual(before);
});


test('mixed rounds keep subject navigation neutral and show completed session exercises', async ({ page }) => {
  await page.goto('./');
  await homePractice(page).click();
  await expect(page.locator('.study-toolbar')).toContainText('Repaso mixto · Ejercicio 1 de 5');
  await expect(page.locator('.button-panel [aria-current="page"]')).toHaveCount(0);
  await expect(page.locator('.session-progress')).toHaveAttribute('value', '0');
  await expect(page.locator('.session-progress')).toHaveAttribute('max', '5');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: /^No sabía/ })).toBeFocused();
  await page.keyboard.press('3');
  await expect(page.locator('.session-progress')).toHaveAttribute('value', '1');
  await page.keyboard.press('Space');
  await expect(page.locator('.study-toolbar')).toContainText('Ejercicio 2 de 5');
  await expect(page.locator('.session-progress')).toHaveAttribute('value', '1');
  await expect(page.locator('.button-panel [aria-current="page"]')).toHaveCount(0);
  await btn(page, 'CONJUGACIÓN').click();
  await btn(page, 'Practicar conjugación').click();
  await expect(btn(page, 'CONJUGACIÓN')).toHaveAttribute('aria-current', 'page');
});
