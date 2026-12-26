import { test, expect } from '@playwright/test';
import { createWidgetData } from '../../src/iso/createWidgetData.js';
import { openCollection } from './openCollection.js';

const CFG = {
  imgUrlTemplate: 'https://filled.example.com/{UID}/{VARIANT}',
  variants: ['200', '400', 'max'],
};

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="gray"/></svg>';

const DATE = '2026-01-01T00:00:00.000Z';

test('a visitor can go through the scenes of a new story', async ({ page }) => {
  /** @type {string[]} */
  let pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.route('https://filled.example.com/**', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: PICTURE,
  }));
  // The other tests save their widgets at the same time
  await page.route('**/ims-files/1.json', (route) => route.fulfill({
    json: {
      'hash-root': {
        date: DATE,
        data: createWidgetData('gallery', CFG, ['cdn-root.png']),
      },
      'hash-shoe': {
        date: DATE,
        data: createWidgetData('gallery', CFG, ['cdn-shoe-1.png', 'cdn-shoe-2.png']),
      },
    },
  }));
  await page.goto('/');
  await openCollection(page, 'filled');
  await page.locator('cit-tabs').getByText('IMS Stories').click();
  await page.getByRole('button', {
    name: 'New story',
  }).click();

  let editor = page.locator('cit-story-editor');
  let picker = page.locator('cit-widget-picker');
  let scenes = page.locator('cit-scene-row');
  let spot = editor.locator('.spot');
  await editor.getByRole('button', {
    name: 'Add scenes',
  }).click();
  await picker.getByTitle('Select all').click();
  await picker.locator('[accent]').click();
  await expect(scenes).toHaveCount(2);

  await expect(editor.locator('ims-gallery ims-hotspots')).toHaveCount(2);
  let next = await scenes.nth(1).locator('[text] span').textContent();
  await scenes.nth(1).dragTo(editor);
  await expect(spot).toHaveText(next);
  await scenes.nth(1).click();
  await expect(spot).toHaveCount(0);
  await expect(editor.locator('ims-gallery ims-hotspots')).toHaveCount(2);
  await scenes.first().dragTo(editor);
  await expect(spot).toHaveCount(1);

  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('cit-view-bar:visible')).toContainText('saved');
  await expect(page.locator('cit-view-bar:visible')).not.toContainText('not saved');
  let [[id, { files }]] = Object.entries(await (await page.request.get('/stories/1.json')).json());
  expect(files['start-hotspots'].spots).toHaveLength(1);
  expect(files.start.imsType).toBe('gallery');

  await page.getByRole('button', {
    name: 'Test run',
  }).click();
  await spot.click();
  await expect(scenes.nth(1).locator('[current]')).toBeVisible();
  let graph = editor.locator('ims-viewer-graph');
  await editor.locator('ims-viewer-toolbar ims-button').last().click();
  await expect(graph.locator('button')).toHaveCount(2);
  await graph.locator('button').first().click();
  await expect(scenes.first().locator('[current]')).toBeVisible();
  await expect(spot).toHaveText(next);
  await editor.locator('ims-viewer-toolbar ims-button').last().click();
  await expect(graph.locator('button')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(graph).toBeHidden();
  await expect(page.getByRole('button', {
    name: 'Stop test run',
  })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', {
    name: 'Test run',
  })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator('cit-image-grid:visible cit-tile [selected]')).toHaveCount(1);
  await page.locator('cit-story-panel').getByRole('button', {
    name: 'Delete',
  }).click();
  await page.locator('cit-question [danger]').click();
  await expect.poll(async () => Object.keys(await (await page.request.get('/stories/1.json')).json())).not.toContain(id);
  expect(pageErrors).toEqual([]);
});
