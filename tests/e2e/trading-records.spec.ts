import { demoConfig, expect, requireCleanDemo, requireLiveQuote, test } from './fixtures';

test('transactions and order history views are reachable', async ({ trading }) => {
  await trading.ordersAndDealsTab();
  await expect(trading.page.getByText('Orders & Deals', { exact: true })).toBeVisible();
  await expect(trading.page.getByRole('table')).toBeVisible();

  await trading.positionsHistoryTab();
  await expect(trading.page.getByText('Positions History', { exact: true })).toBeVisible();
  await expect(trading.page.getByRole('table')).toBeVisible();
});

test('order notification panel is available', async ({ trading }) => {
  await trading.openNotifications();
  await expect(trading.page.getByText('Notifications', { exact: true })).toBeVisible();
  await expect(trading.page.getByText(/Notifications display for up to 30 days/)).toBeVisible();
});

test('bulk close control is available for open positions', async ({ trading }) => {
  await expect(trading.page.getByText('Bulk Close', { exact: true })).toBeVisible();
});

test('order, deal, open-position, and closed-position records agree on the instrument', async ({ trading }) => {
  await requireCleanDemo(trading);
  await requireLiveQuote(trading);
  const placed = await trading.placeMarket('buy');
  test.skip(!placed, 'The demo market is closed or market orders are unavailable.');
  await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
  const openRow = trading.positionRows().first();
  await expect(openRow).toContainText(demoConfig.symbol);

  await trading.ordersAndDealsTab();
  const dealRow = trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last();
  await expect(dealRow).toBeVisible({ timeout: 30_000 });

  await trading.openPositionsTab();
  await trading.closePositionRow(trading.positionRows().first());
  await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
  await trading.positionsHistoryTab();
  await expect(trading.page.getByRole('row').filter({ hasText: demoConfig.symbol }).last()).toBeVisible({ timeout: 30_000 });
});
