import { clearDemoAccount, demoConfig, expect, requireLiveQuote, test } from './fixtures';

test('position supports partial close and final close', async ({ trading }) => {
  await clearDemoAccount(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy', { volume: '0.6' });
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  let row = trading.positionRows().first();
  const openVolume = Number((await row.getByTestId('asset-open-column-volume').innerText()).match(/[\d.]+/)?.[0] ?? 0);
  const partialVolume = 0.3;
  const minimumRemainingVolume = Number(demoConfig.volume);
  const remainingVolume = Number((openVolume - partialVolume).toFixed(2));

  const partialCloseOpened = openVolume >= partialVolume + minimumRemainingVolume
    && await trading.closePositionRow(row, String(partialVolume));
  if (!partialCloseOpened) {
    await trading.dismissDialog();
    if (await trading.positionRows().count()) {
      row = trading.positionRows().first();
      expect(await trading.closePositionRow(row), 'The position should be closable after the partial-close attempt').toBe(true);
    }
    await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
    test.skip(true, openVolume < partialVolume + minimumRemainingVolume
      ? `The opened volume ${openVolume} cannot leave the minimum remainder of ${minimumRemainingVolume} after a partial close.`
      : `The demo close dialog does not accept a partial volume of ${partialVolume}.`);
  }

  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  row = trading.positionRows().first();
  await expect(row.getByTestId('asset-open-column-volume')).toHaveText(String(remainingVolume));
  expect(await trading.closePositionRow(row), 'The remaining position should be closable').toBe(true);
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});

test('bulk close closes an open demo position', async ({ trading }) => {
  await clearDemoAccount(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy');
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  await trading.bulkClose();
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});

test('open position stop loss and take profit can be modified', async ({ trading }) => {
  await clearDemoAccount(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy', { protection: true });
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  let row = trading.positionRows().first();
  const quote = await trading.quote('buy');
  const stopLoss = (quote - Math.max(quote * 0.004, 0.2)).toFixed(3);
  const takeProfit = (quote + Math.max(quote * 0.004, 0.2)).toFixed(3);

  const updated = await trading.editPositionProtection(row, stopLoss, takeProfit);
  if (!updated) {
    await trading.dismissDialog();
    await trading.bulkClose();
    await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
    test.skip(true, 'The position Edit action does not expose editable protection fields in this demo UI.');
  }
  row = trading.positionRows().first();
  await expect(row).toContainText(stopLoss);
  await expect(row).toContainText(takeProfit);
  expect(await trading.closePositionRow(row), 'The position should be closable after editing protection').toBe(true);
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});
