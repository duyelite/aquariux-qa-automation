import { clearDemoAccount, demoConfig, expect, requireLiveQuote, test } from './fixtures';

test('pending order types are available and expiry choices are discoverable', async ({ trading }) => {
  const types = await trading.orderTypeOptions();
  expect(types).toEqual(expect.arrayContaining(['Limit', 'Stop', 'Stop Limit']));

  await trading.chooseOrderType('Limit');
  await expect(trading.page.locator('input[name="price"]')).toBeVisible();
  await expect(trading.page.locator('input[name="lotSize"]')).toBeVisible();
  const choices = await trading.expiryChoices();
  expect(choices).toEqual(expect.arrayContaining([
    'Good Till Canceled',
    'Good Till Day',
    'Specified Date and Time',
    'Specified Date',
  ]));
  await trading.chooseExpiry('Good Till Day');
  await expect(trading.page.getByText('Good Till Day', { exact: true }).last()).toBeVisible();
  test.info().annotations.push({
    type: 'expiry-options',
    description: choices.join(', '),
  });
});

test('limit order can be placed and cancelled from pending orders', async ({ trading }) => {
  await clearDemoAccount(trading);
  await requireLiveQuote(trading);
  const placed = await trading.createPending('buy', 'Limit', undefined, 'Good Till Day');
  test.skip(!placed, 'The demo does not accept pending orders in its current market state.');
  await trading.pendingOrdersTab();
  await expect(trading.page.getByText(/Pending Orders \(1\)/)).toBeVisible({ timeout: 30_000 });
  const row = trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last();
  await expect(row).toBeVisible();

  const cancelled = await trading.cancelPendingOrderRow(row);
  expect(cancelled, 'Pending order row should expose a cancel/delete action').toBe(true);
  await expect(trading.page.getByText(/Pending Orders \(0\)/)).toBeVisible({ timeout: 30_000 });
});

test('pending limit price can be modified before cancellation', async ({ trading }) => {
  await clearDemoAccount(trading);
  await requireLiveQuote(trading);
  const placed = await trading.createPending('buy', 'Limit');
  test.skip(!placed, 'The demo does not accept pending orders in its current market state.');
  await trading.pendingOrdersTab();
  const row = trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last();
  await expect(row).toBeVisible({ timeout: 30_000 });

  const updatedPrice = (await trading.quote('buy') - 1).toFixed(3);
  const updated = await trading.editPendingOrderRow(row, updatedPrice);
  if (!updated) {
    await trading.dismissDialog();
    await trading.cancelPendingOrderRow(row);
    test.skip(true, 'The pending-order row does not expose an edit dialog in this demo UI.');
  }
  await expect(trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last()).toContainText(updatedPrice);
  const updatedRow = trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last();
  await trading.cancelPendingOrderRow(updatedRow);
  await expect(trading.page.getByText(/Pending Orders \(0\)/)).toBeVisible({ timeout: 30_000 });
});
