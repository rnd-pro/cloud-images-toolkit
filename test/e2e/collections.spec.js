import { test, expect } from '@playwright/test';
import { openCollection } from './openCollection.js';

test.use({
  timezoneId: 'UTC',
});

test.describe('Second collection', () => {
  /** @type {string[]} */
  let pageErrors;

  /** @param {import('@playwright/test').Page} page */
  let getImages = (page) => page.locator('cit-tile [tile]:not([folder])');

  /** @param {import('@playwright/test').Page} page */
  let getFolders = (page) => page.locator('cit-tile [folder]');

  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} name
   */
  let getImage = async (page, name) => {
    let data = await (await page.request.get('/sync-data/1.json')).json();
    return data[`./store-filled/${name}`];
  };

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.goto('/');
    await openCollection(page, 'filled');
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
    await expect(page.locator('cit-images-toolbar cit-fact b')).toHaveText([
      'root.png',
      '1 January 2026',
      '100 x 100, 1/1',
      'PNG',
      'cdn-root.png',
    ]);
    await expect(page.locator('body')).not.toContainText('{{');
  });

  test('saves meta data for images of a selected folder', async ({ page }) => {
    await getFolders(page).filter({
      hasText: 'shoe',
    }).click();
    await page.getByPlaceholder('Description for 2 images').fill('A shoe');
    await page.locator('cit-images-toolbar').getByPlaceholder('Add tag').fill('left, right');
    await page.keyboard.press('Enter');
    await page.getByRole('button', {
      name: 'Apply to selection',
    }).click();
    await expect.poll(() => getImage(page, 'shoe/2.png')).toMatchObject({
      alt: 'A shoe',
      tags: ['left', 'right'],
    });
  });

  test('saves the typed description for the image that was selected', async ({ page }) => {
    await page.getByTitle('./store-filled/11/').dblclick();
    await getImages(page).click();
    await page.getByPlaceholder('Description').fill('Only this image');
    await page.locator('[viewport] cit-image-grid').click({
      position: {
        x: 5,
        y: 5,
      },
    });
    await expect(page.locator('[status]')).not.toContainText('1 selected');
    await expect.poll(() => getImage(page, '11/b.png')).toMatchObject({
      alt: 'Only this image',
    });
    await getImages(page).click();
    await page.getByPlaceholder('Description').fill('');
    await page.keyboard.press('Enter');
    await expect.poll(() => getImage(page, '11/b.png')).toMatchObject({
      alt: '',
    });
  });

  test('keeps the typed description when the data is updated', async ({ page }) => {
    await getImages(page).click();
    await page.getByPlaceholder('Description').pressSequentially('Not saved');
    let update = page.waitForResponse('**/sync-data/1.json');
    await page.evaluate(() => {
      let otherPage = new WebSocket(`ws://${window.location.host}`);
      otherPage.onopen = () => otherPage.send(JSON.stringify({
        cmd: 'EDIT',
        data: {
          update: {},
        },
      }));
    });
    await (await update).finished();
    await expect(page.getByPlaceholder('Description')).toHaveValue('Not saved');
  });

  test('replaces only the confirmed images', async ({ page }) => {
    /** @type {string[]} */
    let savedFiles = [];
    await page.route('**/local-images/**', async (route) => {
      savedFiles.push(new URL(route.request().url()).search);
      await route.fulfill({
        status: 204,
      });
    });
    let replaceDialog = page.locator('cit-replace-dialog dialog');
    let chooseFiles = () => page.locator('input[type="file"][multiple]').setInputFiles(['1.png', '2.PNG'].map((name) => ({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(''),
    })));

    await page.getByTitle('./store-filled/shoe/').dblclick();
    await chooseFiles();
    await expect(replaceDialog).toContainText('2 files are already in shoe');
    await page.keyboard.press('Escape');
    await expect(replaceDialog).toBeHidden();
    expect(savedFiles).toEqual([]);

    await chooseFiles();
    await replaceDialog.getByRole('checkbox').first().uncheck();
    await replaceDialog.getByRole('button', {
      name: 'Replace 1 image',
    }).click();
    await expect.poll(() => savedFiles).toEqual(['?path=.%2Fstore-filled%2Fshoe%2F2.png&replace=1']);

    await chooseFiles();
    await replaceDialog.getByRole('button', {
      name: 'Keep both',
    }).click();
    await expect.poll(() => savedFiles.slice(1).sort()).toEqual([
      '?path=.%2Fstore-filled%2Fshoe%2F1-2.png',
      '?path=.%2Fstore-filled%2Fshoe%2F2-2.png',
    ]);
  });

  test('opens a folder without files of similar folders', async ({ page }) => {
    await getFolders(page).filter({
      has: page.getByText('1', {
        exact: true,
      }).and(page.locator('[name] span')),
    }).dblclick();
    await expect(getImages(page).locator('[name] span')).toHaveText(['a.png']);
    await page.keyboard.press('Backspace');
    await expect(getFolders(page)).toHaveCount(3);
  });

  test('keeps the selection when a menu is closed with Escape', async ({ page }) => {
    await getImages(page).click();
    await page.locator('cit-view-bar:visible').getByTitle('Sort').click();
    let menuItem = page.locator(':popover-open cit-menu-item').filter({
      hasText: 'Upload date',
    });
    await expect(menuItem).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuItem).toBeHidden();
    await expect(page.locator('[status]')).toContainText('1 selected');
    await page.keyboard.press('Escape');
    await expect(page.locator('[status]')).not.toContainText('1 selected');
  });

  test('a folder is opened before its tile loads the pictures', async ({ page }) => {
    let folder = page.getByTitle('./store-filled/shoe/');
    await folder.hover();
    // The tile waits a little longer after the pointer enters it
    await page.waitForTimeout(80);
    await folder.dblclick();
    await expect(getImages(page)).toHaveCount(2);
    await page.waitForTimeout(200);
    expect(pageErrors).toEqual([]);
  });

  test('opens an image and selects the last viewed one after it', async ({ page }) => {
    await page.getByTitle('./store-filled/shoe/').dblclick();
    await getImages(page).first().dblclick();
    let imageName = page.locator('cit-view-bar:visible cit-crumb').last();
    await expect(imageName).toHaveText('1.png');
    await expect(page.locator('cit-timeline')).toContainText('Image 1 of 2');
    await page.keyboard.press('ArrowRight');
    await expect(imageName).toHaveText('2.png');
    await page.keyboard.press('Escape');
    await expect(page.locator('cit-tile [selected]')).toHaveAttribute('title', './store-filled/shoe/2.png');
  });

  test('zooms and plays images that are missing on the CDN', async ({ page }) => {
    await page.route('https://filled.example.com/**', (route) => route.abort());
    await page.getByTitle('./store-filled/shoe/').dblclick();
    await getImages(page).first().dblclick();
    await expect(page.locator('cit-image-viewer [broken]')).toBeVisible();
    await page.getByTitle('Zoom In').click();
    await page.locator('cit-timeline').getByTitle('Play').click();
    await expect(page.locator('cit-timeline')).toContainText('pause');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('cit-timeline')).toContainText('play_arrow');
  });

  test('shows an opened image when its missing CDN copy is replaced', async ({ page }) => {
    await page.route('https://filled.example.com/**', (route) => route.abort());
    await page.route('https://filled.example.com/new-copy/**', (route) => route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"></svg>',
    }));
    await page.getByTitle('./store-filled/shoe/').dblclick();
    await getImages(page).first().dblclick();
    await expect(page.locator('cit-image-viewer [broken]')).toBeVisible();
    await page.locator('cit-ui').evaluate((/** @type {any} */ ui) => {
      let { images, openedId } = ui.$;
      ui.$.images = {
        ...images,
        [openedId]: {
          ...images[openedId],
          cdnId: 'new-copy',
        },
      };
    });
    await expect(page.locator('cit-image-viewer [picture] img')).toBeVisible();
    await expect(page.locator('cit-image-viewer [broken]')).toBeHidden();
  });
});
