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

export async function requireCleanDemo(trading: TradingPage): Promise<void> {
  const openText = await trading.page.getByTestId('tab-asset-order-type-open-positions').innerText();
  const pendingText = await trading.page.getByTestId('tab-asset-order-type-pending-orders').innerText();
  const openCount = Number(openText.match(/\((\d+)\)/)?.[1] ?? 0);
  const pendingCount = Number(pendingText.match(/\((\d+)\)/)?.[1] ?? 0);
  test.skip(
    openCount > 0 || pendingCount > 0,
    'The demo account has existing open positions or pending orders; tests leave those records untouched.',
  );
}
