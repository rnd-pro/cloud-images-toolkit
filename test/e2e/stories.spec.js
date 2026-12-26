import { test, expect } from '@playwright/test';
import { createWidgetData } from '../../src/iso/createWidgetData.js';
import { openCollection } from './openCollection.js';

const CFG = {
  imgUrlTemplate: 'https://filled.example.com/{UID}/{VARIANT}',
  variants: ['200', '400', 'max'],
};

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="gray"/></svg>';

/**
 * A new story with all given widgets
 * @param {import('@playwright/test').Page} page
 * @param {WidgetData[]} widgets
 * @returns {Promise<string[]>} errors of the page
 */
async function createStory(page, widgets) {
  /** @type {string[]} */
  let pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.route('https://filled.example.com/**', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: PICTURE,
  }));
  // The other tests save their widgets at the same time
  await page.route('**/ims-files/1.json', (route) => route.fulfill({
    json: Object.fromEntries(widgets.map((data, index) => [`hash-${index}`, {
      date: '2026-01-01T00:00:00.000Z',
      data,
    }])),
  }));
  await page.goto('/');
  await openCollection(page, 'filled');
  await page.locator('cit-tabs').getByText('IMS Stories').click();
  await page.getByRole('button', {
    name: 'New story',
  }).click();
  await page.locator('cit-story-editor').getByRole('button', {
    name: 'Add scenes',
  }).click();
  let picker = page.locator('cit-widget-picker');
  await picker.getByTitle('Select all').click();
  await picker.locator('[accent]').click();
  await expect(page.locator('cit-scene-row')).toHaveCount(widgets.length);
  return pageErrors;
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 * @returns {Promise<[string, Record<string, any>]>} ID and files
 */
async function saveStory(page, name) {
  await page.locator('cit-story-panel [block=story] input').fill(name);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('cit-view-bar:visible')).toContainText('saved');
  await expect(page.locator('cit-view-bar:visible')).not.toContainText('not saved');
  let stories = await (await page.request.get('/stories/1.json')).json();
  let id = Object.keys(stories).find((key) => stories[key].files.story.name === name);
  return [id, stories[id].files];
}

test('a visitor can go through the scenes of a new story', async ({ page }) => {
  let pageErrors = await createStory(page, [
    createWidgetData('gallery', CFG, ['cdn-root.png']),
    createWidgetData('gallery', CFG, ['cdn-shoe-1.png', 'cdn-shoe-2.png']),
  ]);
  let editor = page.locator('cit-story-editor');
  let scenes = page.locator('cit-scene-row');
  let spot = editor.locator('.spot');

  await expect(editor.locator('ims-gallery ims-hotspots')).toHaveCount(2);
  let next = await scenes.nth(1).locator('[text] span').textContent();
  await scenes.nth(1).dragTo(editor);
  await expect(spot).toHaveText(next);
  await scenes.nth(1).click();
  await expect(spot).toHaveCount(0);
  await expect(editor.locator('ims-gallery ims-hotspots')).toHaveCount(2);
  await scenes.first().dragTo(editor);
  await expect(spot).toHaveCount(1);

  let [id, files] = await saveStory(page, 'Shoes');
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

test('a hotspot follows the object of a spinner', async ({ page }) => {
  let pageErrors = await createStory(page, [
    createWidgetData('spinner', CFG, Array(8).fill('cdn-root.png')),
  ]);
  let editor = page.locator('cit-story-editor');
  let film = page.locator('cit-spot-timeline cit-film');
  let label = page.locator('cit-spot-timeline [label] b');
  let spot = editor.locator('ims-hotspots[selected] .spot');

  /** @param {number} index */
  let openImage = async (index) => {
    let { width } = await film.boundingBox();
    await film.click({
      position: {
        x: width * (index + .5) / 8,
        y: 10,
      },
    });
    await expect(label).toHaveText(String(index + 1));
    // The hotspot gets its new place in the next frame
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };

  await expect(label).toHaveText('1');
  await page.getByTitle('Add Hotspot').click();
  await editor.click();
  for (let [index, x, y] of [[2, 100, 0], [4, 0, 60], [6, -200, 0]]) {
    await openImage(index);
    let box = await spot.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 20 + x, box.y + 10 + y, {
      steps: 4,
    });
    await page.mouse.up();
  }
  await expect(page.locator('cit-spot-row [point]')).toHaveCount(4);
  await openImage(5);
  await page.locator('cit-spot-row button').click();
  await openImage(7);
  await page.locator('cit-spot-row button').click();
  await expect(page.locator('cit-spot-row [bar]')).toHaveCount(2);

  let [id, files] = await saveStory(page, 'Turn');
  let [first, last] = files['start-hotspots'].spots;
  expect(first.visible).toEqual({
    frame: [0, 4],
  });
  expect(last.visible).toEqual({
    frame: [7, 7],
  });
  // All images of the range have their places
  expect(Object.keys(first.keyframes)).toHaveLength(5);
  expect(first.keyframes[2].x).toBeGreaterThan(first.keyframes[0].x);

  await page.locator('cit-view-bar:visible').getByText('Stories', {
    exact: true,
  }).click();
  await page.locator('cit-story-panel').getByRole('button', {
    name: 'Delete',
  }).click();
  await page.locator('cit-question [danger]').click();
  await expect.poll(async () => Object.keys(await (await page.request.get('/stories/1.json')).json())).not.toContain(id);
  expect(pageErrors).toEqual([]);
});
