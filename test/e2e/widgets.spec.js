import { test, expect } from '@playwright/test';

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
  return page.locator('cit-widget-setting').filter({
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

  /** @type {string[]} */
  let dialogs;

  let isAccepted = true;

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    dialogs = [];
    isAccepted = true;
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      return isAccepted ? dialog.accept() : dialog.dismiss();
    });
    await page.goto('/');
    await page.locator('cit-left-panel img').click();
    await page.locator('cit-collection-item').nth(1).getByTitle('Activate Profile').click();
    await expect(page.locator('cit-tile [tile]:not([folder])')).toHaveCount(1);
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });

  test('a changed widget is saved as a new one and the old one stays', async ({ page }) => {
    await page.locator('cit-tile [tile]:not([folder])').click();
    await page.getByText('Create widget').click();
    await page.locator('cit-images-toolbar button[type="gallery"]').click();
    let save = page.locator('[main-controls] button').filter({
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
    await page.getByRole('button', {
      name: 'Delete',
    }).click();
    await expect.poll(async () => Object.keys(await getSaved(page))).toEqual([firstHash]);
  });

  test('changes are undone, and are not lost without a question', async ({ page }) => {
    await page.locator('cit-tabs').getByText('IMS Widgets').click();
    await createWidget(page, 'Gallery');
    await page.locator('cit-widget-strip').getByTitle('Add images').click();
    let picker = page.locator('cit-image-picker');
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
    isAccepted = false;
    await page.keyboard.press('Escape');
    await expect(cards.first()).toBeVisible();
    expect(dialogs).toHaveLength(1);
    isAccepted = true;
    await page.keyboard.press('Escape');
    await expect(cards.first()).toBeHidden();
    expect(dialogs).toHaveLength(2);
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
    let json = page.locator('cit-widget-json textarea');
    let text = await json.inputValue();
    expect(JSON.parse(text).center[0]).toBe(50.4501);
    await json.fill(text.replace('50.4501', '50.4501.'));
    await expect(page.locator('cit-widget-json [error-text]')).toBeVisible();
    await json.fill(text.replace('50.4501', '49.84'));
    await page.locator('cit-widget-panel cit-tabs').getByText('Settings').click();
    await expect(latitude).toHaveValue('49.84');
  });
});
