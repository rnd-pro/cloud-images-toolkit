import { test, expect } from '@playwright/test';
import { openCollection } from './openCollection.js';

/**
 * The first image has a red corner on a transparent ground, and the CDN is broken
 * @param {import('@playwright/test').Page} page
 */
async function openImage(page) {
  await page.goto('/');
  let picture = await page.evaluate(() => {
    let canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 40;
    let ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f00';
    ctx.fillRect(0, 0, 10, 10);
    return canvas.toDataURL().split(',')[1];
  });
  /** @type {{ url: URL, body: Buffer }[]} */
  let saved = [];
  await page.route('**/local-images/**', async (route) => {
    let request = route.request();
    if (request.method() === 'GET') {
      await route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(picture, 'base64'),
      });
      return;
    }
    saved.push({
      url: new URL(request.url()),
      body: request.postDataBuffer(),
    });
    await route.fulfill({
      status: 400,
      body: 'The CDN does not answer',
    });
  });
  await openCollection(page, 'filled');
  await page.getByTitle('./store-filled/shoe/').dblclick();
  await page.locator('cit-tile [tile]').first().dblclick();
  return saved;
}

test('keeps the edits of an image until they are saved', async ({ page }) => {
  let saved = await openImage(page);
  await page.getByTitle('Crop and Rotate').click();
  let panel = page.locator('cit-edit-panel');
  await panel.getByText('1:1').click();
  await panel.getByTitle('Rotate right').click();
  await expect(panel.locator('cit-facts')).toContainText('40 x 40');
  await page.keyboard.press('ControlOrMeta+s');

  await expect(page.locator('cit-messages')).toContainText('The CDN does not answer');
  expect(saved).toHaveLength(1);
  let [{ url, body }] = saved;
  let { source, turns, ratio } = JSON.parse(url.searchParams.get('edits'));
  expect(source).toMatch(/^cdn-shoe/);
  expect({
    turns,
    ratio,
  }).toEqual({
    turns: 1,
    ratio: '1:1',
  });
  // Size in the header of the PNG file
  expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([40, 40]);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  let question = page.locator('cit-question dialog');
  await expect(question).toContainText('Its changes are not saved');
  await question.getByText('Cancel').click();
  await expect(page.locator('cit-image-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await question.getByText('Close without saving').click();
  await expect(page.locator('cit-image-editor')).toBeHidden();
  await expect(page.locator('cit-tile [selected]')).toBeVisible();
});

test('saves light and color, and the keys work after a slider', async ({ page }) => {
  let saved = await openImage(page);
  await page.getByTitle('Light and Color').click();
  let saturation = page.locator('cit-edit-panel label').filter({
    hasText: 'Saturation',
  });
  await saturation.locator('input').click({
    position: {
      x: 1,
      y: 8,
    },
  });
  await expect(saturation.locator('output')).toHaveText('-100');
  await page.keyboard.press('o');
  await expect(page.locator('cit-image-editor cit-divider')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('cit-image-editor cit-divider')).toBeHidden();
  await page.keyboard.press('ControlOrMeta+s');

  await expect.poll(() => saved.length).toBe(1);
  let [{ url, body }] = saved;
  expect(JSON.parse(url.searchParams.get('edits')).light).toEqual({
    saturation: -100,
  });
  let pixels = await page.evaluate(async (data) => {
    let picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    let ctx = new OffscreenCanvas(80, 40).getContext('2d');
    ctx.drawImage(picture, 0, 0);
    return [[5, 5], [40, 20]].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
  }, body.toString('base64'));
  // The light of red, and nothing on the transparent ground
  expect(pixels).toEqual([[54, 54, 54, 255], [0, 0, 0, 0]]);
});
