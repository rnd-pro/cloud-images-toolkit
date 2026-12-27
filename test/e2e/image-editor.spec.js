import { test, expect } from '@playwright/test';
import { openCollection } from './openCollection.js';

/**
 * All images have a red square on a transparent ground, and the CDN is broken
 * @param {import('@playwright/test').Page} page
 * @param {number} [place] - of the square, from the left and from the top
 */
async function openImage(page, place = 0) {
  await page.goto('/');
  let picture = await page.evaluate((place) => {
    let canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 40;
    let ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f00';
    ctx.fillRect(place, place, 10, 10);
    return canvas.toDataURL().split(',')[1];
  }, place);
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

/**
 * @param {import('@playwright/test').Page} page
 * @param {Buffer} body - the saved PNG file
 * @returns {Promise<number[][]>} rows of pixels, each has 80 colors with 4 values
 */
async function readPixels(page, body) {
  return page.evaluate(async (data) => {
    let picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    let ctx = new OffscreenCanvas(80, 40).getContext('2d');
    ctx.drawImage(picture, 0, 0);
    return Array.from({
      length: 40,
    }, (_, y) => [...ctx.getImageData(0, y, 80, 1).data]);
  }, body.toString('base64'));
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
  let rows = await readPixels(page, body);
  // The light of red, and nothing on the transparent ground
  expect([rows[5].slice(20, 24), rows[20].slice(160, 164)]).toEqual([[54, 54, 54, 255], [0, 0, 0, 0]]);
});

test('saves a watermark, and the next image gets the same one', async ({ page }) => {
  let saved = await openImage(page, 10);
  await page.getByTitle('Watermark').click();
  let settings = page.locator('cit-mark-settings');
  let kind = settings.getByText('Image', {
    exact: true,
  });
  await kind.click();
  let picker = page.locator('cit-ui > cit-image-picker dialog');
  await picker.locator('cit-tile [tile]').nth(1).dblclick();
  await expect(page.locator('cit-mark-layer [box]')).toBeVisible();
  let logo = await settings.locator('[picture] span').innerText();
  await settings.getByText('Repeat over the picture').click();
  let sliders = ['Size', 'Opacity'].map((name) => settings.locator('label').filter({
    hasText: name,
  }));
  for (let slider of sliders) {
    await slider.locator('input').press('End');
    await expect(slider.locator('output')).toHaveText('100%');
  }
  await page.keyboard.press('ControlOrMeta+s');

  await expect.poll(() => saved.length).toBe(1);
  let [{ url, body }] = saved;
  let { source, mark } = JSON.parse(url.searchParams.get('edits'));
  expect(mark.cdnId).toMatch(/^cdn-shoe/);
  expect(mark.cdnId).not.toBe(source);
  expect(mark).toMatchObject({
    isRepeated: true,
    size: 100,
    opacity: 100,
  });
  // The turned logo has smooth edges
  let alphas = (await readPixels(page, body)).flatMap((row) => row.filter((_, index) => index % 4 === 3));
  expect(alphas.filter((value) => value && value < 255).length).toBeGreaterThan(0);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('cit-question dialog').getByText('Close without saving').click();
  await page.locator('cit-tile [tile]:visible').nth(1).dblclick();
  await page.getByTitle('Watermark').click();
  await kind.click();
  await expect(settings.locator('[picture] span')).toHaveText(logo);
  await expect(sliders[0].locator('output')).toHaveText('100%');
  await expect(picker).toBeHidden();
});

test('pastes the chosen edits to several images', async ({ page }) => {
  let saved = await openImage(page);
  await page.getByTitle('Crop and Rotate').click();
  let panel = page.locator('cit-edit-panel');
  await panel.getByText('1:1').click();
  await page.getByTitle('Light and Color').click();
  await panel.locator('label').filter({
    hasText: 'Saturation',
  }).locator('input').press('Home');
  await panel.getByText('Copy edits').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('cit-question dialog').getByText('Close without saving').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+v');

  let dialog = page.locator('cit-paste-edits dialog');
  await expect(dialog.getByLabel('Crop and rotate')).not.toBeChecked();
  await expect(dialog.getByLabel('Light and color')).toBeChecked();
  await expect(dialog.locator('img[src^="blob:"]')).toHaveCount(2);
  expect(saved).toHaveLength(0);
  await dialog.getByText('Save 2 images').click();

  await expect(dialog).toContainText('The CDN does not answer');
  await expect(dialog.getByText('Save 2 images')).toBeEnabled();
  let edits = saved.map(({ url }) => JSON.parse(url.searchParams.get('edits')));
  expect(edits.map(({ source, ...parts }) => parts)).toEqual(Array(2).fill({
    light: {
      saturation: -100,
    },
  }));
  expect(new Set(edits.map(({ source }) => source)).size).toBe(2);
  let rows = await readPixels(page, saved[0].body);
  expect(rows[5].slice(20, 24)).toEqual([54, 54, 54, 255]);
});
