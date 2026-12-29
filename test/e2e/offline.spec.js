import { test, expect } from '@playwright/test';
import version from 'immersive-media-spots/lib/version.js';

const IMAGE = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="red"/></svg>';

/**
 * @param {import('@playwright/test').Page} page
 * @param {any} data
 */
async function openWidget(page, data) {
  await page.locator('cit-ui').evaluate(async (ui, srcData) => {
    let { $ } = /** @type {any} */ (ui);
    if (!$.isWidgetOpen) {
      await $.onWidgetCreate(srcData.imsType);
    }
    $.onWidgetChange(srcData);
  }, data);
}

test.describe('Without third-party servers', () => {
  test('the dashboard and new widgets use only local files', async ({ page, baseURL }) => {
    /** @type {string[]} */
    let externalRequests = [];
    await page.route((url) => url.protocol === 'http:' || url.protocol === 'https:', (route) => {
      let url = route.request().url();
      if (url.startsWith(baseURL)) {
        return route.continue();
      }
      externalRequests.push(url);
      return route.abort();
    });
    await page.goto('/');
    await expect(page.locator('cit-left-panel [title="connected"]')).toBeAttached();
    for (let imsType of ['gallery', 'diff', 'spinner', 'pano', 'video', 'audio', 'model', 'map']) {
      await openWidget(page, {
        imsType,
        version,
        srcList: [IMAGE, IMAGE],
        tileUrl: IMAGE,
      });
      await expect(page.locator(`ims-viewer ims-${imsType}`)).toBeAttached();
      expect(await page.evaluate((tag) => !!customElements.get(tag), `ims-${imsType}`)).toBe(true);
    }
    await expect(page.locator('ims-map .leaflet-tile-loaded').first()).toBeAttached();
    expect(externalRequests).toEqual([]);
    let isIconFontLoaded = await page.evaluate(() => document.fonts.check('300 24px "Material Symbols Outlined"', 'close'));
    expect(isIconFontLoaded).toBe(true);
  });

  test('a widget of another version is previewed with that version', async ({ page }) => {
    /** @type {string[]} */
    let widgetRequests = [];
    await page.route('https://cdn.jsdelivr.net/**', (route) => {
      widgetRequests.push(route.request().url());
      return route.abort();
    });
    await page.goto('/');
    await openWidget(page, {
      imsType: 'gallery',
      version: '1.3.4',
      srcList: [IMAGE],
    });
    await expect.poll(() => widgetRequests).toEqual(['https://cdn.jsdelivr.net/npm/immersive-media-spots@1.3.4/gallery/+esm']);
  });
});
