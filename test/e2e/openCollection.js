/**
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
export async function openCollection(page, name) {
  await page.locator('cit-collection-menu button').first().click();
  await page.locator(':popover-open').getByText(name).click();
}

export default openCollection;
