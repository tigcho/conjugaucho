import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const btn = (page, name) => page.getByRole('button', { name, exact: true });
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
  await btn(page, 'Repaso mixto').click();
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

test('navigation, hidden track lists, history and reset invalidation', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'CONJUGACIÓN').click();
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
  await expect(page.locator('.study-result')).toContainText('Para repasar');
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
  await expect(page.locator('.capy-bubble')).not.toContainText('El sentido cambia con el tono');
});

test('vocabulary typing accepts Argentine words, not the displayed meaning', async ({ page }) => {
  await page.goto('./');
  await btn(page, 'Configuración').click();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await btn(page, 'Configuración').click();
  await btn(page, 'VOCABULARIO').click(); await btn(page, 'Practicar vocabulario').click();
  await page.getByLabel('Escribí la palabra argentina').fill('oye'); await btn(page, 'Comprobar').click();
  await expect(page.locator('.study-result')).toContainText('Para repasar');
  await expect(page.locator('.study-answer > p')).toHaveText('che');
  await page.keyboard.press('Space');
  await page.getByLabel('Escribí la palabra argentina').fill(' DALE '); await btn(page, 'Comprobar').click();
  await expect(page.locator('.study-result')).toContainText('Lo sabías');
  await expect(page.locator('.study-answer > p')).toHaveText('dale');
});

test('completed daily goal permits tracking, Zen does not change progress', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    localStorage.setItem('conjugaucho:progress', JSON.stringify({version:2,items:{},days:{[day]:20}}));
  });
  await page.reload(); await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect.poll(async () => Object.values((await progress(page))?.days ?? {})[0]).toBe(21);
  await btn(page, 'CONJUGAUCHO').click(); const before = await progress(page);
  await btn(page, 'Zen').click(); await page.keyboard.press('Space'); await page.keyboard.press('1'); await page.keyboard.press('Space');
  expect(await progress(page)).toEqual(before);
});

test('corrupt storage is preserved and failure is visible', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('conjugaucho:progress', '{broken'));
  await page.reload(); await expect(page.getByRole('alert')).toContainText('No pudimos leer');
  await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  expect(await page.evaluate(() => localStorage.getItem('conjugaucho:progress'))).toBe('{broken');
});

test('blocked writes warn without breaking practice', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; });
  await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
  await expect(page.getByRole('alert')).toContainText('No pudimos guardar');
  await expect(page.getByRole('button', { name: /Siguiente/ })).toBeVisible();
});

test('another tab preserves previous responses', async ({ page, context }) => {
  await page.goto('./'); const other = await context.newPage(); await other.goto('./');
  await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space'); await page.keyboard.press('3');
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
  await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space');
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
    await btn(page, 'Repaso mixto').click(); await page.keyboard.press('Space');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
    await btn(page, 'CONJUGAUCHO').click();
  }
});
