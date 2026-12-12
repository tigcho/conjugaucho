import { test, expect } from '@playwright/test';
import { DEFAULT_SETTINGS, TRACKS, trackItems } from '../../src/lib/learning.js';

const settings = { ...DEFAULT_SETTINGS, theme: 'dark', tenses: ['present'], pronouns: ['vos'] };
const key = trackItems(TRACKS.find(track => track.id === 'esencial'), settings)[0].key;
const button = (page, name) => page.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ settings, key }) => {
    localStorage.setItem('conjugaucho:settings', JSON.stringify(settings));
    localStorage.setItem('conjugaucho:progress', JSON.stringify({ version: 2, items: {
      [key]: { stage: 1, attempts: 1, nextDueAt: new Date(Date.now() - 1000).toISOString() },
    }, days: {} }));
  }, { settings, key });
  await page.goto('./');
});

test('settings replace the current learning view and existing navigation leaves settings', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Tu práctica de hoy', exact: true })).toBeVisible();
  await button(page, 'Configuración').click();
  await expect(page.locator('#learning-content h1')).toHaveText('Configuración');
  await expect(page.locator('.learning-home')).toHaveCount(0);
  await button(page, 'Configuración').click();
  await expect(page.locator('.learning-home')).toBeVisible();

  await button(page, 'CONJUGACIÓN').click();
  await button(page, 'Configuración').click();
  await expect(page.locator('.topic-list, .interaction-tabs')).toHaveCount(0);
  await button(page, 'LECTURAS').click();
  await expect(page.locator('.learning-settings')).toHaveCount(0);
  await expect(button(page, 'LECTURAS')).toHaveAttribute('aria-current', 'page');
  await button(page, 'Configuración').click();
  await expect(page.locator('#learning-content h1')).toHaveText('Configuración');
});

test('settings preserve the round and cancelling reset keeps saved learning data', async ({ page }) => {
  await button(page, 'Continuar aprendiendo').click();
  const prompt = await page.locator('.study-word').textContent();
  await button(page, 'Configuración').click();
  await expect(page.locator('.study-card, .study-toolbar')).toHaveCount(0);
  const saved = await page.evaluate(() => localStorage.getItem('conjugaucho:progress'));
  await button(page, 'Reiniciar progreso').click();
  await expect(button(page, 'Cancelar')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('conjugaucho:progress'))).toBe(saved);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Reiniciar progreso')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('conjugaucho:progress'))).toBe(saved);
  await button(page, 'Configuración').click();
  await expect(page.locator('.study-word')).toHaveText(prompt);
});
