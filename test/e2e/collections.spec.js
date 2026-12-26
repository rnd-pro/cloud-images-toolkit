import { test, expect } from '@playwright/test';

test.describe('Second collection', () => {
  /** @type {string[]} */
  let pageErrors;

  /** @param {import('@playwright/test').Page} page */
  let getImages = (page) => page.locator('cit-tile [tile]:not([folder])');

  /** @param {import('@playwright/test').Page} page */
  let getFolders = (page) => page.locator('cit-tile [folder]');

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.goto('/');
    await page.locator('cit-left-panel img').click();
    await page.locator('cit-collection-item').nth(1).getByTitle('Activate Profile').click();
    await expect(getImages(page)).toHaveCount(1);
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });

  test('uses its own URLs and variants', async ({ page }) => {
    await expect(getImages(page).locator('img')).toHaveAttribute('src', 'https://filled.example.com/cdn-root.png/200');
    await getImages(page).click();
    await expect(page.locator('cit-images-toolbar button[variant]')).toHaveText(['200', '400', 'max']);
    let embedCode = page.locator('cit-images-toolbar pre code');
    await expect(embedCode).toContainText('https://filled.example.com/cdn-root.png/400 400w');
    await expect(embedCode).not.toContainText('maxpx');
  });

  test('shows image and selection info', async ({ page }) => {
    await getImages(page).click();
    await expect(page.locator('[status]')).toContainText('5 images');
    await expect(page.locator('[status]')).toContainText('1 selected');
    let info = page.locator('cit-images-toolbar info-row');
    await expect(info).toHaveText([
      'cdn-root.png',
      './store-filled/root.png',
      '2026-01-01',
      'root.png',
      'PNG',
      '100',
      '100',
      '1/1',
    ]);
    await expect(page.locator('body')).not.toContainText('{{');
  });

  test('saves meta data for images of a selected folder', async ({ page }) => {
    await getFolders(page).filter({
      hasText: 'shoe',
    }).click();
    await page.getByPlaceholder('Description (alt)').fill('A shoe');
    await page.getByRole('button', {
      name: 'Apply for selection',
    }).click();
    await expect.poll(async () => {
      let data = await (await page.request.get('/sync-data/1.json')).json();
      return data['./store-filled/shoe/2.png'].alt;
    }).toBe('A shoe');
  });

  test('opens a folder without files of similar folders', async ({ page }) => {
    await getFolders(page).filter({
      has: page.getByText('1', {
        exact: true,
      }).and(page.locator('[name] span')),
    }).dblclick();
    await expect(getImages(page)).toHaveText(['a.png']);
    await page.keyboard.press('Backspace');
    await expect(getFolders(page)).toHaveCount(3);
  });

  test('keeps the selection when a menu is closed with Escape', async ({ page }) => {
    await getImages(page).click();
    await page.getByTitle('Sort').click();
    let menuItem = page.locator('cit-menu-item').filter({
      hasText: 'Upload date',
    });
    await expect(menuItem).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuItem).toBeHidden();
    await expect(page.locator('[status]')).toContainText('1 selected');
    await page.keyboard.press('Escape');
    await expect(page.locator('[status]')).not.toContainText('1 selected');
  });

  test('creates IMS widgets from its own images in its own folder', async ({ page }) => {
    await getImages(page).click();
    await page.locator('cit-images-toolbar button[type="gallery"]').click();
    let composer = page.locator('cit-ims-composer');
    await expect(composer.locator('[ui-ctx="json"] code')).toContainText('cdn-root.png');
    await expect(composer.locator('[ui-ctx="json"] code')).toContainText('https://filled.example.com/');
    await composer.getByRole('button', {
      name: 'Save to IMS collection',
    }).click();
    await expect.poll(async () => {
      return Object.keys(await (await page.request.get('/ims-data/1.json')).json()).length;
    }).toBe(1);
    expect(await (await page.request.get('/ims-data/0.json')).json()).toEqual({});
  });

  test('accepts widget texts in any language', async ({ page }) => {
    let captions = await page.locator('cit-ims-composer').evaluate(async (composer) => {
      let { open, $ } = /** @type {any} */ (composer);
      open.call(composer, {
        imsType: 'gallery',
        captions: ['Привіт'],
      });
      return (await (await fetch($.imsDataUrl)).json()).captions;
    });
    expect(captions).toEqual(['Привіт']);
  });
});
