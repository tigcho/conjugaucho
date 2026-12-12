import { test, expect } from '@playwright/test';
import { TRACKS, DEFAULT_SETTINGS, trackItems } from '../../src/lib/learning.js';
import { localDay } from '../../src/lib/progress.js';

const vocabulary = TRACKS.filter(track => track.type === 'vocab').flatMap(track => trackItems(track, DEFAULT_SETTINGS));
const conjugation = trackItems(TRACKS.find(track => track.id === 'presente'), DEFAULT_SETTINGS)[0];
const grammar = trackItems(TRACKS.find(track => track.id === 'porpara'), DEFAULT_SETTINGS)[0];

test('homepage offers one learning action while subject review remains in the subject page', async ({ page }) => {
  await page.addInitScript(({ vocabulary, conjugation, grammar, day }) => {
    const future = new Date(Date.now() + 86400000).toISOString();
    const past = new Date(Date.now() - 86400000).toISOString();
    localStorage.setItem('conjugaucho:progress', JSON.stringify({ version: 2, items: {
      ...Object.fromEntries(vocabulary.map(item => [item.key, { stage: 3, nextDueAt: future }])),
      [conjugation.key]: { stage: 1, nextDueAt: past },
      [grammar.key]: { stage: 1, nextDueAt: future },
    }, days: { [day]: 3 } }));
  }, { vocabulary, conjugation, grammar, day: localDay() });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.recommended-lesson h2')).toHaveText('Repaso mixto');
  await expect(page.locator('.recommended-skill')).toContainText('conjugación');
  await expect(page.locator('.recommended-skill')).toContainText('gramática');
  await expect(page.locator('.recommended-lesson')).toContainText('aprox.');
  await expect(page.locator('.daily-overview dd').first()).toContainText('3');
  await expect(page.locator('.daily-overview dd').nth(1)).toHaveText('1');
  await expect(page.locator('.learning-activity :is(button, a, svg, .material-state)')).toHaveCount(0);
  await expect(page.locator('.pending-reviews')).toHaveCount(0);
  await page.getByRole('button', { name: 'CONJUGACIÓN', exact: true }).click();
  await page.getByRole('button', { name: 'Progreso', exact: true }).click();
  const track = page.locator('.track-row').filter({ has: page.getByRole('heading', { name: 'Presente básico', exact: true }) });
  await expect(track.locator('.material-state')).toHaveText('Para repasar');
  await track.getByRole('button', { name: 'Practicar', exact: true }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Conjugación');
  await expect(page.locator('.study-word h2')).toHaveText(conjugation.verb.lemma);
  await page.getByRole('button', { name: 'CONJUGAUCHO', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar aprendiendo', exact: true }).click();
  await expect(page.locator('.study-toolbar')).toContainText('Repaso mixto');
  await expect(page.locator('.study-word h2')).toHaveText(conjugation.verb.lemma);
});

test('mobile follows the learning order without an expression module', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await expect(page.getByText('La expresión de hoy', { exact: true })).toHaveCount(0);
  const positions = await page.locator('.recommended-lesson, .daily-overview, .learning-path').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  await expect(page.getByRole('heading', { name: 'Áreas de estudio', exact: true })).toBeVisible();
  await expect(page.locator('.learning-home button')).toHaveCount(1);
  for (const name of ['VOCABULARIO', 'CONJUGACIÓN', 'GRAMÁTICA', 'LECTURAS']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
  }
  await expect(page.locator('.pending-reviews')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});


test('home preview matches the next exercise and revealing it does not record progress', async ({ page }) => {
  await page.goto('./');
  const before = await page.evaluate(() => localStorage.getItem('conjugaucho:progress'));
  const prompt = await page.locator('.preview-prompt').innerText();
  await page.locator('.exercise-preview summary').press('Enter');
  await expect(page.locator('.preview-question')).toHaveText('¿Cómo lo decís en Argentina?');
  await expect(page.locator('.preview-answer > p').first()).toHaveText('che');
  await expect(page.locator('.preview-answer blockquote')).toContainText('¿me pasás el mate?');
  await expect(page.getByText('Ocultar respuesta', { exact: true })).toBeVisible();
  await page.locator('.exercise-preview summary').press('Space');
  await expect(page.locator('.preview-answer')).not.toBeVisible();
  await expect(page.getByText('Revelar respuesta', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('conjugaucho:progress'))).toBe(before);
  await expect(page.locator('.verb-transformations')).toContainText('vos hablás');
  await expect(page.locator('.grammar-sample mark')).toHaveText('para');
  await expect(page.locator('.reading-sample figcaption')).toContainText('MatiGodot');
  await page.getByRole('button', { name: 'Continuar aprendiendo', exact: true }).click();
  await expect(page.locator('.study-word h2')).toHaveText(prompt);
});
