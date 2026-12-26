import { test, expect } from '@playwright/test';

test.describe('Settings', () => {
  /** @type {string[]} */
  let pageErrors;

  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} id
   */
  let getField = (page, id) => page.locator(`cit-config-setting[field="${id}"]`);

  /** @param {import('@playwright/test').Page} page */
  let getSaveButton = (page) => page.locator('cit-settings footer').getByRole('button', {
    name: 'Save',
  });

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.goto('/');
    await page.getByTitle('Settings', {
      exact: true,
    }).click();
    await page.locator('cit-settings-collection').getByText('filled').click();
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });

  test('fields change only their values, and a returned value is not a change', async ({ page }) => {
    await expect(getSaveButton(page)).toBeDisabled();
    let sizes = getField(page, 'variants');
    await sizes.getByTitle('Remove').first().click();
    await sizes.locator('input').fill('800, 1200');
    await sizes.locator('input').press('Enter');
    await getField(page, 'allowAgentDelete').locator('input').check();
    await page.locator('cit-settings').getByText('JSON').click();
    let json = page.locator('cit-json:visible textarea');
    let config = JSON.parse(await json.inputValue());
    expect(config.variants).toEqual(['400', 'max', '800', '1200']);
    expect(config.allowAgentDelete).toBe(true);
    expect(config.name).toBe('filled');

    await json.fill(JSON.stringify({
      ...config,
      variants: ['200', '400', 'max'],
    }));
    await page.locator('cit-settings [tab="settings"]').click();
    await expect(sizes.locator('cit-chip')).toHaveCount(3);
    await expect(getSaveButton(page)).toBeEnabled();
    await getField(page, 'allowAgentDelete').locator('input').uncheck();
    await expect(getSaveButton(page)).toBeDisabled();
  });

  test('the reason of a wrong value is shown at its field', async ({ page }) => {
    await getField(page, 'apiKeyPath').locator('input').fill('./NO_KEY');
    // Another collection is shown while the wrong one is saved
    await page.locator('cit-settings-collection').getByText('empty').click();
    await getSaveButton(page).click();
    await expect(getField(page, 'apiKeyPath')).toContainText('File not found');
    await expect(getField(page, 'name').locator('input')).toHaveValue('filled');
    await getField(page, 'apiKeyPath').locator('input').fill('./API_KEY');
    await expect(getField(page, 'apiKeyPath')).not.toContainText('File not found');
    await expect(getSaveButton(page)).toBeDisabled();
  });

  test('changes are not lost without a question', async ({ page }) => {
    let dialog = page.locator('cit-settings dialog');
    await getField(page, 'name').locator('input').fill('new');
    await page.keyboard.press('Escape');
    await page.locator('cit-question').getByText('Cancel').click();
    await expect(getField(page, 'name').locator('input')).toHaveValue('new');
    await page.keyboard.press('Escape');
    await page.locator('cit-question').getByText('Close without saving').click();
    await expect(dialog).toBeHidden();
    await page.locator('cit-collection-menu button').first().click();
    await page.locator(':popover-open').getByText('Settings').click();
    await expect(getField(page, 'name').locator('input')).toHaveValue('empty');
  });
});
