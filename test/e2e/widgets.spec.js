import { test, expect } from '@playwright/test';
import { openCollection } from './openCollection.js';

/** @param {import('@playwright/test').Page} page */
async function getSaved(page) {
  let files = await (await page.request.get('/ims-files/1.json')).json();
  return Object.fromEntries(Object.entries(files).map(([hash, { data }]) => [hash, data]));
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
function getSetting(page, name) {
  return page.locator('cit-widget-settings cit-setting-row').filter({
    hasText: name,
  }).locator('input');
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
async function createWidget(page, name) {
  await page.getByRole('button', {
    name: 'New widget',
  }).click();
  await page.locator(':popover-open').getByText(name).click();
}

test.describe('Widgets', () => {
  /** @type {string[]} */
  let pageErrors;

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.goto('/');
    await openCollection(page, 'filled');
    await expect(page.locator('cit-tile [tile]:not([folder])')).toHaveCount(1);
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });

  test('a changed widget is saved as a new one and the old one stays', async ({ page }) => {
    await page.locator('cit-tile [tile]:not([folder])').click();
    await page.locator('cit-images-toolbar').getByText('Create widget').click();
    await page.locator('cit-images-toolbar button[type="gallery"]').click();
    let save = page.locator('[main-controls] button:visible').filter({
      hasText: 'Save',
    });
    await save.click();
    await expect(save).toBeDisabled();
    let [[firstHash, first]] = Object.entries(await getSaved(page));
    expect(first.cdnIdList).toEqual(['cdn-root.png']);
    expect(first.urlTemplate).toContain('https://filled.example.com/');
    expect(await (await page.request.get('/ims-files/0.json')).json()).toEqual({});

    await page.locator('cit-widget-card input').fill('Привіт');
    await expect(page.locator('cit-view-bar:visible')).toContainText('not saved');
    await save.click();
    await expect(save).toBeDisabled();
    let saved = await getSaved(page);
    expect(Object.keys(saved)).toHaveLength(2);
    expect(saved[firstHash]).toEqual(first);
    let code = await page.locator('cit-widget-panel pre').textContent();
    let json = Buffer.from(code.match(/base64,([^"]+)/)[1], 'base64').toString('utf8');
    expect(JSON.parse(json).captions).toEqual(['Привіт']);

    await page.keyboard.press('Escape');
    await expect(page.locator('cit-tile [tile][selected]')).toHaveCount(1);
    await page.locator('cit-widget-panel').getByRole('button', {
      name: 'Delete',
    }).click();
    await page.locator('cit-question [danger]').click();
    await expect.poll(async () => Object.keys(await getSaved(page))).toEqual([firstHash]);
  });

  test('changes are undone, and are not lost without a question', async ({ page }) => {
    await page.locator('cit-tabs').getByText('IMS Widgets').click();
    await createWidget(page, 'Gallery');
    await page.locator('cit-widget-strip').getByTitle('Add images').click();
    let picker = page.locator('cit-ui > cit-image-picker');
    let question = page.locator('cit-question');
    await picker.getByTitle('./store-filled/shoe/').dblclick();
    await picker.getByTitle('Select All').click();
    await picker.getByRole('button', {
      name: 'Add 2 images',
    }).click();
    let cards = page.locator('cit-widget-card');
    await expect(cards).toHaveCount(2);
    await cards.first().locator('[picture]').click();
    await page.keyboard.press('Delete');
    await expect(cards).toHaveCount(1);
    await getSetting(page, 'Slide time').focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(cards).toHaveCount(2);
    await page.keyboard.press('Escape');
    await question.getByText('Cancel').click();
    await expect(cards.first()).toBeVisible();
    await page.keyboard.press('Escape');
    await question.getByText('Close without saving').click();
    await expect(cards.first()).toBeHidden();
  });

  test('settings keep decimals and the focus while typing, and follow the JSON', async ({ page }) => {
    await page.locator('cit-tabs').getByText('IMS Widgets').click();
    await createWidget(page, 'Map');
    let latitude = getSetting(page, 'Latitude');
    await latitude.fill('');
    await latitude.pressSequentially('50.4501');
    await expect(latitude).toHaveValue('50.4501');
    await expect(latitude).toBeFocused();
    await page.locator('cit-widget-panel cit-tabs').getByText('JSON').click();
    let json = page.locator('cit-widget-panel cit-json textarea');
    let text = await json.inputValue();
    expect(JSON.parse(text).center[0]).toBe(50.4501);
    await json.fill(text.replace('50.4501', '50.4501.'));
    await expect(page.locator('cit-widget-panel cit-json [error-text]')).toBeVisible();
    await json.fill(text.replace('50.4501', '49.84'));
    await page.locator('cit-widget-panel cit-tabs').getByText('Settings').click();
    await expect(latitude).toHaveValue('49.84');
  });

  test('a map is saved with the place and zoom that it shows', async ({ page }) => {
    await page.route((url) => url.hostname !== 'localhost', (route) => route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
      },
      contentType: 'text/css',
      body: '.leaflet-pane { position: absolute; }',
    }));
    await page.locator('cit-tabs').getByText('IMS Widgets').click();
    await createWidget(page, 'Map');
    let map = page.locator('cit-widget-editor ims-map');
    await expect(map.locator('ims-map-toolbar')).toBeVisible();
    await map.evaluate((/** @type {any} */ el) => {
      el.setZoom(5);
      // One world further to the right, the saved longitude has to be in its usual range
      el.panTo(50.45, 390.52);
    });
    let read = () => map.evaluate((/** @type {any} */ el) => el.getAnchor({
      x: .5,
      y: .5,
    }).lat);
    await expect.poll(read).toBeCloseTo(50.45, 1);
    await page.getByRole('button', {
      name: 'Use the current view',
    }).click();
    await expect(getSetting(page, 'Latitude')).toHaveValue(/^50\.[45]/);
    await expect(getSetting(page, 'Longitude')).toHaveValue(/^30\.[45]/);
    await expect(getSetting(page, 'Zoom').first()).toHaveValue('5');
    // The map is loaded again with the new data
    await expect.poll(read).toBeCloseTo(50.45, 1);
  });

  test('YouTube gets the address of the page in the preview', async ({ page, context, baseURL }) => {
    /** @type {string[]} */
    let referrers = [];
    await context.route(/^https:\/\/(www\.youtube-nocookie|i\.ytimg)\.com\//, async (route) => {
      if (route.request().isNavigationRequest()) {
        referrers.push(await route.request().headerValue('referer'));
      }
      await route.fulfill({
        contentType: 'text/html',
        body: '',
      });
    });
    await page.locator('cit-tabs').getByText('IMS Widgets').click();
    await createWidget(page, 'Video');
    let link = getSetting(page, 'YouTube video');
    await link.fill('https://youtu.be/abcDEF12345?t=5');
    await link.press('Enter');
    let opened = context.waitForEvent('page');
    await page.locator('[title="Open in a New Tab"]:visible').click();
    let preview = await opened;
    await preview.locator('ims-video .cover').click();
    await expect(preview.locator('ims-video iframe')).toHaveAttribute('src', /embed\/abcDEF12345\?/);
    await expect.poll(() => referrers).toEqual([`${baseURL}/`]);
  });
});
