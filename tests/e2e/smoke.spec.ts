import { expect, requireLiveQuote, test } from './fixtures';

test('demo account opens the trading workspace and displays a live quote', async ({ trading }) => {
  await expect(trading.page).toHaveURL(/\/web\/trade(?:\/|$)/);
  await expect(trading.page.getByText('DEMO', { exact: true })).toBeVisible();
  await requireLiveQuote(trading);
  expect(await trading.quote('buy')).toBeGreaterThan(0);
  expect(await trading.quote('sell')).toBeGreaterThan(0);
  await expect(trading.page.getByText(/Open Positions \(/)).toBeVisible();
  await expect(trading.page.getByText(/Pending Orders \(/)).toBeVisible();
});

test('order form exposes the supported order types and size field', async ({ trading }) => {
  const types = await trading.orderTypeOptions();
  expect(types).toEqual(expect.arrayContaining(['Market', 'Limit', 'Stop']));
  await trading.chooseOrderType('Market');
  await expect(trading.page.locator('input[name="lotSize"]')).toBeVisible();
  await expect(trading.page.getByTestId('trade-button-order')).toBeVisible();
});
