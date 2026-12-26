import { test, expect } from '@playwright/test';

/** @param {import('@playwright/test').Page} page */
async function openConfig(page) {
  await page.goto('/');
  await page.locator('cit-left-panel img').click();
  let item = page.locator('cit-collection-item').nth(1);
  await item.getByTitle('Edit').click();
  return item;
}

/**
 * @param {import('@playwright/test').Locator} parent
 * @param {string} key
 */
function getField(parent, key) {
  return parent.locator('cit-data-field').filter({
    has: parent.page().locator(':scope > [key]', {
      hasText: new RegExp(`^${key}$`),
    }),
  });
}

test.describe('Data editor', () => {
  test('keeps the whole config after a change of a nested value', async ({ page }) => {
    let item = await openConfig(page);
    await expect(item.getByTitle('Save Changes')).toBeDisabled();
    await getField(getField(item, 'variants'), '0').locator('input').fill('250');
    await expect(item.getByTitle('Save Changes')).toBeEnabled();
    let config = await item.evaluate((el) => /** @type {any} */ (el).$.cfg);
    expect(config.name).toBe('filled');
    expect(config.variants).toEqual(['250', '400', 'max']);
  });

  test('adds and removes fields', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    let item = await openConfig(page);
    let variants = getField(item, 'variants');
    await variants.getByRole('button', {
      name: 'Add',
    }).click();
    await getField(variants, '3').locator('input').fill('800');
    await getField(variants, '0').getByTitle('Remove').click();
    let newField = item.locator('[new-field]').last();
    await newField.locator('input').fill('imsDataMinify');
    await newField.locator('select').selectOption('Boolean');
    await newField.getByRole('button').click();
    await getField(item, 'imsDataMinify').locator('input').check();
    let config = await item.evaluate((el) => /** @type {any} */ (el).$.cfg);
    expect(config.variants).toEqual(['400', 'max', '800']);
    expect(config.imsDataMinify).toBe(true);
  });

  test('keeps decimals and the focus while typing', async ({ page }) => {
    await page.goto('/');
    let composer = page.locator('cit-ims-composer');
    await composer.evaluate((el) => /** @type {any} */ (el).open({
      imsType: 'map',
      center: [50, 30],
    }));
    let latitude = getField(getField(composer, 'center'), '0').locator('input');
    await latitude.fill('50.4501');
    let json = composer.locator('[ui-ctx="json"] code');
    await expect(json).toContainText('50.4501');
    await expect(latitude).toBeFocused();
  });
});
