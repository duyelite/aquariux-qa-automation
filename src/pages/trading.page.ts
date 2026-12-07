import { expect, type Locator, type Page } from '@playwright/test';
import { demoConfig } from '../config';

export type Direction = 'buy' | 'sell';
export type PendingType = 'Limit' | 'Stop' | 'Stop Limit';

export class TradingPage {
  constructor(readonly page: Page) {}

  get buyQuote(): Locator {
    return this.page.getByTestId('trade-button-order-buy');
  }

  get sellQuote(): Locator {
    return this.page.getByTestId('trade-button-order-sell');
  }

  async waitUntilReady(): Promise<void> {
    await expect(this.buyQuote).toBeVisible();
    await expect(this.sellQuote).toBeVisible();
    await expect(this.page.getByPlaceholder('Symbol / Name')).toBeVisible();
  }

  async setVolume(volume = demoConfig.volume): Promise<void> {
    const field = this.page.locator('input[name="lotSize"]');
    await field.fill(volume);
    await expect(field).toHaveValue(volume);
  }

  async quote(direction: Direction): Promise<number> {
    const text = await (direction === 'buy' ? this.buyQuote : this.sellQuote).innerText();
    const match = text.match(/\d+(?:\.\d+)?/);
    if (!match) throw new Error(`Could not read the ${direction} quote from the demo UI`);
    return Number(match[0]);
  }

  async isMarketClosed(): Promise<boolean> {
    return (await this.page.getByText(/market closed/i).count()) > 0;
  }

  async chooseOrderType(type: 'Market' | PendingType): Promise<void> {
    const selected = this.page.getByText(/^(Select an option|Market|Limit|Stop|Stop Limit)$/).first();
    const current = (await selected.innerText()).trim();
    if (current === type) return;
    await selected.click();
    await this.page.getByText(type, { exact: true }).last().click();
  }

  async fillProtection(direction: Direction): Promise<void> {
    const price = await this.quote(direction);
    const offset = Math.max(price * 0.003, 0.1);
    const stop = direction === 'buy' ? price - offset : price + offset;
    const take = direction === 'buy' ? price + offset : price - offset;
    await this.page.locator('input[name="stopLoss"]').fill(stop.toFixed(3));
    await this.page.locator('input[name="takeProfit"]').fill(take.toFixed(3));
  }

  async placeMarket(direction: Direction, options: { protection?: boolean; volume?: string } = {}): Promise<boolean> {
    await this.chooseOrderType('Market');
    await (direction === 'buy' ? this.buyQuote : this.sellQuote).click();
    await this.setVolume(options.volume);
    if (options.protection) await this.fillProtection(direction);
    const action = this.page.getByRole('button', { name: new RegExp(`Place ${direction} Order`, 'i') });
    if (!(await action.count()) || !(await action.isEnabled())) return false;
    await action.click();
    await this.confirmIfVisible();
    return true;
  }

  async selectSymbol(symbol = demoConfig.symbol): Promise<void> {
    const search = this.page.getByPlaceholder('Symbol / Name');
    await search.fill(symbol);
    const result = this.page.getByText(symbol, { exact: true }).first();
    await expect(result).toBeVisible();
    await result.click();
  }

  async orderTypeOptions(): Promise<string[]> {
    const selected = this.page.getByText(/^(Select an option|Market|Limit|Stop|Stop Limit)$/).first();
    await selected.click();
    // The custom dropdown populates its menu asynchronously after the click.
    await expect(this.page.getByText('Limit', { exact: true }).last()).toBeVisible({ timeout: 5_000 });
    const names = ['Market', 'Limit', 'Stop', 'Stop Limit'];
    const present: string[] = [];
    for (const name of names) {
      const option = this.page.getByText(name, { exact: true }).last();
      if (await option.count() && await option.isVisible()) present.push(name);
    }
    await selected.click();
    return present;
  }

  async expiryChoices(): Promise<string[]> {
    const current = this.page.getByText(/^(Good Till Canceled|Good Till Day|Specified Date and Time|Specified Date)$/).last();
    await current.click();
    const choices = ['Good Till Canceled', 'Good Till Day', 'Specified Date and Time', 'Specified Date'];
    const visible: string[] = [];
    for (const choice of choices) {
      const item = this.page.getByText(choice, { exact: true }).last();
      if (await item.count() && await item.isVisible()) visible.push(choice);
    }
    return visible;
  }

  async chooseExpiry(choice: string): Promise<void> {
    const item = this.page.getByText(choice, { exact: true }).last();
    if (!(await item.count()) || !(await item.isVisible())) {
      const current = this.page.getByText(/^(Good Till Canceled|Good Till Day|Specified Date and Time|Specified Date)$/).last();
      await current.click();
    }
    await this.page.getByText(choice, { exact: true }).last().click();
  }

  async openPositionsTab(): Promise<void> {
    await this.page.getByText(/Open Positions \(/).click();
  }

  async pendingOrdersTab(): Promise<void> {
    await this.page.getByText(/Pending Orders \(/).click();
  }

  async positionsHistoryTab(): Promise<void> {
    await this.page.getByText('Positions History', { exact: true }).click();
  }

  async ordersAndDealsTab(): Promise<void> {
    await this.page.getByText('Orders & Deals', { exact: true }).click();
  }

  async createPending(direction: Direction, type: PendingType, volume = demoConfig.volume, expiry?: string): Promise<boolean> {
    await this.chooseOrderType(type);
    await (direction === 'buy' ? this.buyQuote : this.sellQuote).click();
    await this.setVolume(volume);
    if (expiry) await this.chooseExpiry(expiry);
    const quote = await this.quote(direction);
    const distance = Math.max(quote * 0.005, 0.5);
    const buy = direction === 'buy';
    const limit = type === 'Limit';
    const price = (buy === limit ? quote - distance : quote + distance).toFixed(3);
    await this.page.locator('input[name="price"]').fill(price);
    const place = this.page.getByRole('button', { name: new RegExp(`Place ${direction} Order`, 'i') });
    if (!(await place.count()) || !(await place.isEnabled())) return false;
    await place.click();
    await this.confirmIfVisible();
    return true;
  }

  async maybeEnableOneClick(): Promise<boolean> {
    const settings = this.page.getByTestId('app-setting-dropdown-trigger');
    if (await settings.count()) await settings.click();
    const label = this.page.getByText(/one[ -]?click trading/i);
    if (!(await label.count())) {
      if (await settings.count()) await settings.click();
      return false;
    }
    const switchControl = this.page.getByRole('switch', { name: /one[ -]?click/i });
    if (await switchControl.count()) {
      if ((await switchControl.getAttribute('aria-checked')) !== 'true') await switchControl.click();
      return (await switchControl.getAttribute('aria-checked')) === 'true';
    }
    const checkbox = this.page.getByLabel(/one[ -]?click trading/i);
    if (await checkbox.count()) {
      await checkbox.check();
      return true;
    }
    return false;
  }

  async openNotifications(): Promise<void> {
    await this.page.getByTestId('notification-selector').click();
  }

  async closePositionRow(row: Locator, partialVolume?: string): Promise<boolean> {
    await row.getByTestId('asset-open-button-close').click();
    const dialog = this.page.getByRole('dialog').last();
    if (await dialog.count() && await dialog.isVisible()) {
      const amount = dialog.locator('input').first();
      if (!(await amount.count())) return false;
      const rowVolume = Number((await row.getByTestId('asset-open-column-volume').innerText()).match(/[\d.]+/)?.[0]);
      if (!(rowVolume > 0)) return false;
      if (partialVolume) {
        await amount.fill(partialVolume);
        await expect(amount).toHaveValue(partialVolume);
      } else {
        const max = dialog.getByRole('button', { name: /^max$/i });
        if (await max.count()) {
          await max.click();
        }
        // MAX can leave the dialog's numeric input visually populated while
        // its React form value remains empty. Fill it explicitly to enable Confirm.
        await amount.fill(String(rowVolume));
        await expect(amount).toHaveValue(String(rowVolume));
      }
      const confirm = dialog.getByRole('button', { name: /^(confirm|yes|close|ok)$/i }).last();
      if (await confirm.count()) {
        await expect.poll(() => confirm.isEnabled(), { timeout: partialVolume ? 1_000 : 5_000 })
          .toBe(true)
          .catch(() => undefined);
        if (!(await confirm.isEnabled())) return false;
        await confirm.click();
        await expect(dialog).toBeHidden({ timeout: 30_000 });
      } else {
        return false;
      }
    } else {
      return false;
    }
    return true;
  }

  async editPositionProtection(row: Locator, stopLoss: string, takeProfit: string): Promise<boolean> {
    const edit = row.getByTestId('asset-open-button-edit');
    const namedEdit = row.getByRole('button', { name: /edit/i });
    const buttons = row.locator('button');
    const buttonCount = await buttons.count();
    const editButton = (await edit.count())
      ? edit
      : (await namedEdit.count())
        ? namedEdit.first()
        : buttonCount >= 4
          ? buttons.nth(1)
          : namedEdit;
    if (!(await editButton.count())) return false;
    await editButton.click();
    const dialog = this.page.getByRole('dialog').last();
    try {
      await expect(dialog).toBeVisible({ timeout: 5_000 });
    } catch {
      return false;
    }
    const stop = dialog.locator('input[name="stopLoss"]');
    const take = dialog.locator('input[name="takeProfit"]');
    if (!(await stop.count()) || !(await take.count())) return false;
    await stop.fill(stopLoss);
    await take.fill(takeProfit);
    const save = dialog.getByRole('button', { name: /save|update|modify/i }).last();
    if (!(await save.count())) return false;
    await save.click();
    await expect.poll(() => this.page.getByRole('dialog').count(), { timeout: 5_000 }).toBeGreaterThan(1);
    await this.confirmIfVisible();
    return true;
  }

  async editPendingOrderRow(row: Locator, price: string): Promise<boolean> {
    const testIdEdit = row.locator('button[data-testid*="edit"]');
    const namedEdit = row.getByRole('button', { name: /edit/i });
    const buttons = row.locator('button');
    const buttonCount = await buttons.count();
    const edit = (await testIdEdit.count())
      ? testIdEdit.first()
      : (await namedEdit.count())
        ? namedEdit.first()
        : buttonCount >= 2
          ? buttons.nth(buttonCount - 2)
          : namedEdit;
    if (!(await edit.count())) return false;
    await edit.click();
    const dialog = this.page.getByRole('dialog').last();
    const dialogVisible = (await dialog.count()) > 0 && await dialog.isVisible();
    const orderPrice = dialogVisible
      ? dialog.locator('input[name="price"]')
      : row.locator('input[name="price"]');
    if (!(await orderPrice.count())) return false;
    await orderPrice.fill(price);
    const saveScope = dialogVisible ? dialog : row;
    const namedSave = saveScope.getByRole('button', { name: /save|update|modify|confirm|apply|done/i });
    const saveButtons = saveScope.getByRole('button');
    const save = (await namedSave.count()) ? namedSave.last() : saveButtons.last();
    if (!(await save.count())) return false;
    await save.click();
    await expect.poll(() => this.page.getByRole('dialog').count(), { timeout: 5_000 }).toBeGreaterThan(1);
    await this.confirmIfVisible();
    return true;
  }

  async confirmIfVisible(): Promise<void> {
    const dialog = this.page.getByRole('dialog').last();
    if (!(await dialog.count()) || !(await dialog.isVisible())) return;
    const confirm = dialog.getByRole('button', { name: /^(confirm|yes|close|ok)$/i }).last();
    if (await confirm.count() && await confirm.isVisible()) {
      await confirm.click();
      await expect(dialog).toBeHidden({ timeout: 20_000 });
    }
  }

  async dismissDialog(): Promise<void> {
    const dialog = this.page.getByRole('dialog').last();
    if (!(await dialog.count()) || !(await dialog.isVisible())) return;
    const cancel = dialog.getByRole('button', { name: /cancel|dismiss/i }).last();
    if (await cancel.count()) await cancel.click();
    else await this.page.keyboard.press('Escape');
  }

  async cancelPendingOrderRow(row: Locator): Promise<boolean> {
    const deleteButton = row.locator('button[data-testid*="delete"], button[data-testid*="cancel"]');
    const buttons = row.locator('button');
    const cancel = (await deleteButton.count())
      ? deleteButton.last()
      : (await buttons.count()) >= 3
        ? buttons.last()
        : row.getByRole('button', { name: /cancel|delete|remove/i });
    if (!(await cancel.count())) return false;
    await cancel.last().click();
    await this.confirmIfVisible();
    return true;
  }

  async bulkClose(): Promise<void> {
    await this.page.getByTestId('bulk-close').click();
    await this.page.getByText('All Positions', { exact: true }).click();
    const dialog = this.page.getByRole('dialog').last();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const confirm = dialog.getByRole('button', { name: /^(confirm|yes|close|ok)$/i }).last();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(dialog).toBeHidden();
  }

  async bulkDeletePending(type: 'Limit Orders' | 'Stop Orders' | 'All Orders' = 'All Orders'): Promise<void> {
    await this.page.getByText('Bulk Delete', { exact: true }).click();
    await this.page.getByText(type, { exact: true }).click();
    const dialog = this.page.getByRole('dialog').last();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const confirm = dialog.getByRole('button', { name: /^(confirm|yes|close|ok)$/i }).last();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(dialog).toBeHidden();
  }

  positionRows(): Locator {
    return this.page.getByRole('row').filter({ hasText: demoConfig.symbol });
  }
}
