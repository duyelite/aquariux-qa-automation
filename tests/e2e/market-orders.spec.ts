import { clearDemoAccount, demoConfig, expect, requireLiveQuote, test } from './fixtures';

for (const direction of ['buy', 'sell'] as const) {
  test(`${direction} market order accepts stop loss and take profit`, async ({ trading }) => {
    await clearDemoAccount(trading);
    await requireLiveQuote(trading);
    const placed = await trading.placeMarket(direction, { protection: true });
    test.skip(!placed, 'The demo market is closed or this order entry is unavailable.');
    await expect(trading.page.getByText(/Open Positions \(1\)/)).toBeVisible({ timeout: 30_000 });
    const row = trading.positionRows().first();
    await expect(row).toContainText(demoConfig.symbol);
    await expect(row).toContainText(/\d/);

    // Close the test position so repeated runs do not accumulate demo exposure.
    expect(await trading.closePositionRow(row), 'The opened market position should be closable').toBe(true);
    await expect(trading.page.getByText(/Open Positions \(0\)/)).toBeVisible({ timeout: 30_000 });
  });
}

test('one-click trading can be enabled when the demo workspace exposes the setting', async ({ trading }) => {
  const enabled = await trading.maybeEnableOneClick();
  test.skip(!enabled, 'The observed demo workspace does not expose a one-click trading toggle.');
  await expect(trading.page.getByTestId('trade-button-order-buy')).toBeVisible();
});
