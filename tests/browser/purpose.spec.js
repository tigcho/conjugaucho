import { test, expect } from '@playwright/test';
import { readingVocabulary } from '../../src/lib/readings.js';
import { vocabProgressKey } from '../../src/lib/progress.js';

const savedProgress = page => page.evaluate(() => JSON.parse(localStorage.getItem('conjugaucho:progress')));

test('first visit introduces one practice path, then becomes a returning learner dashboard', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Español argentino' })).toBeVisible();
  await expect(page.locator('.recommended-lesson h2')).toBeVisible();
  await expect(page.locator('.learning-activity')).toHaveCount(4);
  await expect(page.getByText('Todo al día.', { exact: false })).toHaveCount(0);
  await expect(page.locator('.subject-summary')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Práctica libre', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuar aprendiendo' }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Repaso mixto');
  await page.getByRole('button', { name: /Mostrar respuesta/ }).click();
  await page.getByRole('button', { name: /Lo sabía/ }).click();
  await expect.poll(async () => Object.keys((await savedProgress(page))?.items ?? {}).length).toBe(1);
  await page.getByRole('button', { name: 'CONJUGAUCHO', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tu práctica de hoy' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar aprendiendo' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tu práctica de hoy' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar aprendiendo', exact: true })).toHaveCount(1);
});

test('optional reading leads to tracked collection practice and back to the selected poem', async ({ page }) => {
  await page.goto('./');
  const before = await savedProgress(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'LECTURAS', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lecturas', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByLabel('Elegí un texto').selectOption('lectura-02');
  await expect(page.getByText('Elegí una palabra subrayada para ver su significado.')).toBeVisible();
  await page.getByLabel('Mostrar versión sencilla').check();
  expect(await savedProgress(page)).toEqual(before);
  await page.getByRole('button', { name: 'Practicar palabras de la colección' }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Vocabulario');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('.study-card')).toContainText('Palabras de las lecturas');
  await page.goBack();
  await expect(page.getByLabel('Elegí un texto')).toHaveValue('lectura-02');
  await page.getByRole('button', { name: 'Practicar verbos de la colección' }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Conjugación');
  await expect(page.locator('.study-toolbar')).toContainText('Verbos de las lecturas');
  await page.getByRole('button', { name: /Mostrar respuesta/ }).click();
  await page.getByRole('button', { name: /Lo sabía/ }).click();
  await expect.poll(async () => Object.keys((await savedProgress(page))?.items ?? {}).length).toBe(1);
  await page.getByRole('button', { name: 'CONJUGAUCHO', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continuar aprendiendo' })).toBeVisible();
});

test('a fully reviewed reading vocabulary track offers progress instead of an empty round', async ({ page }) => {
  const keys = readingVocabulary.map(vocabProgressKey);
  await page.addInitScript(keys => {
    const nextDueAt = new Date(Date.now() + 86400000).toISOString();
    localStorage.setItem('conjugaucho:progress', JSON.stringify({ version: 2, items: Object.fromEntries(keys.map(key => [key, { stage: 5, nextDueAt }])), days: {} }));
  }, keys);
  await page.goto('./');
  await page.getByRole('button', { name: 'LECTURAS', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Practicar palabras de la colección' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver progreso de palabras' }).click();
  await expect(page.getByRole('heading', { name: 'Tu progreso', exact: true })).toBeVisible();
  await expect(page.locator('.track-list')).toContainText('Palabras de las lecturas');
  await expect(page.locator('.study-card')).toHaveCount(0);
});


test('learners can choose a topic and writing mode directly from the subject page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('./');
  const brand = await page.getByRole('button', { name: 'CONJUGAUCHO', exact: true }).boundingBox();
  const configuration = await page.getByRole('button', { name: 'Configuración', exact: true }).boundingBox();
  expect(brand.x + brand.width).toBeLessThan(configuration.x);
  await expect(page.getByText('Un poco cada día.', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Sin respuesta, Enter o Espacio', { exact: false })).toHaveCount(0);
  await page.getByRole('button', { name: 'VOCABULARIO', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Elegí un tema', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Esencial argentino', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Escribir', exact: true }).check();
  await page.locator('.topic-list .track-row').filter({ has: page.getByRole('heading', { name: 'Esencial argentino', exact: true }) }).getByRole('button', { name: 'Practicar', exact: true }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Esencial argentino');
  await expect(page.getByLabel('Escribí la palabra argentina')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.study-toolbar')).toContainText('Ejercicio 2');
  await expect(page.getByLabel('Escribí la palabra argentina')).toBeFocused();
  await page.getByRole('button', { name: 'Salir de la ronda', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Elegí un tema', exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Escribir', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Progreso', exact: true }).click();
  await expect(page.locator('.track-list')).toContainText('1 ejercicio practicado');
});
