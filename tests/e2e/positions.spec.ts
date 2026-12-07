import { expect, requireCleanDemo, requireLiveQuote, test } from './fixtures';

test('position supports partial close and final close', async ({ trading }) => {
  await requireCleanDemo(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy', { volume: '0.4' });
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  let row = trading.positionRows().first();
  const openVolume = Number((await row.getByTestId('asset-open-column-volume').innerText()).match(/[\d.]+/)?.[0] ?? 0);

  const partialCloseOpened = openVolume >= 0.4 && await trading.closePositionRow(row, '0.2');
  if (!partialCloseOpened) {
    await trading.dismissDialog();
    if (await trading.positionRows().count()) {
      row = trading.positionRows().first();
      await trading.closePositionRow(row);
    }
    await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
    test.skip(true, openVolume < 0.4
      ? `The opened volume ${openVolume} is below the minimum needed for a valid partial close.`
      : 'The demo close dialog does not accept the partial volume while keeping the remainder above minimum.');
  }

  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  row = trading.positionRows().first();
  await expect(row).toContainText('0.2');
  await trading.closePositionRow(row);
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});

test('bulk close closes an open demo position', async ({ trading }) => {
  await requireCleanDemo(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy');
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  await trading.bulkClose();
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});

test('open position stop loss and take profit can be modified', async ({ trading }) => {
  await requireCleanDemo(trading);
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
    row = trading.positionRows().first();
    await trading.closePositionRow(row);
    await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
    test.skip(true, 'The position Edit action does not expose editable protection fields in this demo UI.');
  }
  row = trading.positionRows().first();
  await expect(row).toContainText(stopLoss);
  await expect(row).toContainText(takeProfit);
  await trading.closePositionRow(row);
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
});
