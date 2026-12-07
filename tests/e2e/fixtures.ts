import { test as base, expect, type Page } from '@playwright/test';
import { demoConfig, missingCredentials } from '../../src/config';
import { LoginPage } from '../../src/pages/login.page';
import { TradingPage } from '../../src/pages/trading.page';

type Fixtures = { trading: TradingPage };

export const test = base.extend<Fixtures>({
  trading: async ({ page }, use) => {
    const missing = missingCredentials();
    test.skip(missing.length > 0, `Set local demo credentials: ${missing.join(', ')}`);
    const login = new LoginPage(page);
    await login.open();
    await login.signIn();
    const trading = new TradingPage(page);
    await trading.waitUntilReady();
    await use(trading);
  },
});

export { expect, demoConfig, type Page };

export async function requireLiveQuote(trading: TradingPage): Promise<void> {
  const value = await trading.quote('buy');
  test.skip(value <= 0, 'The demo market-data feed did not provide a usable quote in this environment.');
}

export async function clearDemoAccount(trading: TradingPage): Promise<void> {
  await expect(trading.page.getByText('DEMO', { exact: true })).toBeVisible();
  const openTab = trading.page.getByTestId('tab-asset-order-type-open-positions');
  const pendingTab = trading.page.getByTestId('tab-asset-order-type-pending-orders');
  await expect(openTab).toBeVisible();
  await expect(pendingTab).toBeVisible();

  const openRows = trading.page.getByTestId('asset-open-column-volume');
  const pendingRows = trading.page.getByRole('row').filter({
    hasText: /\b(?:BUY|SELL)\s+(?:LIMIT|STOP)(?:\s+LIMIT)?\b/i,
  });
  const readState = async (tab: typeof openTab, rows: typeof openRows, emptyText: RegExp) => {
    const text = await tab.innerText();
    const headerCount = Number(text.match(/\((\d+)\)/)?.[1]);
    expect(Number.isFinite(headerCount), `Could not read record count from: ${text}`).toBe(true);
    const rowCount = await rows.count();
    const emptyVisible = await trading.page.getByText(emptyText).isVisible().catch(() => false);
    return {
      count: Math.max(headerCount, rowCount),
      ready: headerCount > 0 || rowCount > 0 || emptyVisible,
    };
  };

  const waitForLoadedState = async (tab: typeof openTab, rows: typeof openRows, emptyText: RegExp) => {
    let state = { count: 0, ready: false };
    let previous = '';
    let stablePolls = 0;
    await expect.poll(async () => {
      state = await readState(tab, rows, emptyText);
      const current = `${state.count}:${state.ready}`;
      stablePolls = current === previous ? stablePolls + 1 : 0;
      previous = current;
      return state.ready && stablePolls >= 2 ? current : '';
    }, { timeout: 20_000, intervals: [500, 1_000] }).not.toBe('');
    return state;
  };

  // Bulk actions handle up to 30 records at a time; repeat if the account has more.
  await trading.openPositionsTab();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const before = await waitForLoadedState(openTab, openRows, /you have no open positions/i);
    if (before.count === 0) break;
    await trading.openPositionsTab();
    await trading.bulkClose();
    await expect.poll(async () => (await readState(openTab, openRows, /you have no open positions/i)).count, { timeout: 30_000 }).toBeLessThan(before.count);
  }
  await expect.poll(async () => (await readState(openTab, openRows, /you have no open positions/i)).count, { timeout: 10_000 }).toBe(0);

  await trading.pendingOrdersTab();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const before = await waitForLoadedState(pendingTab, pendingRows, /no pending orders/i);
    if (before.count === 0) break;
    await trading.pendingOrdersTab();
    await trading.bulkDeletePending('All Orders');
    await expect.poll(async () => (await readState(pendingTab, pendingRows, /no pending orders/i)).count, { timeout: 30_000 }).toBeLessThan(before.count);
  }
  await expect.poll(async () => (await readState(pendingTab, pendingRows, /no pending orders/i)).count, { timeout: 10_000 }).toBe(0);

  await trading.selectSymbol(demoConfig.symbol);
  // Leave the grid on positions so position scenarios can locate the record
  // immediately after submitting a market order.
  await trading.openPositionsTab();
}
