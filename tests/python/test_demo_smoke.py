import os
import re
from pathlib import Path

import pytest
from dotenv import load_dotenv
from playwright.sync_api import Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")


@pytest.fixture
def demo_page():
    account_id = os.getenv("DEMO_ACCOUNT_ID", "")
    password = os.getenv("DEMO_PASSWORD", "")
    if not account_id or not password:
        pytest.skip("Set DEMO_ACCOUNT_ID and DEMO_PASSWORD in the local .env file")

    base_url = os.getenv("DEMO_BASE_URL", "https://aqxtrader.aquariux.com")
    headless = os.getenv("HEADLESS", "true").lower() != "false"
    channel = os.getenv("PLAYWRIGHT_CHANNEL") or None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=headless, channel=channel)
        page = browser.new_page()
        page.goto(f"{base_url.rstrip('/')}/web/login", wait_until="domcontentloaded")
        page.get_by_placeholder("Enter your account ID").fill(account_id)
        page.get_by_placeholder("Enter your password").fill(password)
        page.get_by_role("button", name="Log In").click()
        expect(page).to_have_url(re.compile(r"/web/trade(?:/|$)"), timeout=30_000)
        yield page
        browser.close()


@pytest.mark.smoke
def test_demo_login_shows_quotes_and_account_records(demo_page: Page):
    expect(demo_page.get_by_text("DEMO", exact=True)).to_be_visible()
    expect(demo_page.get_by_test_id("trade-button-order-buy")).to_be_visible()
    expect(demo_page.get_by_test_id("trade-button-order-sell")).to_be_visible()
    expect(demo_page.get_by_text(re.compile(r"Open Positions \("))).to_be_visible()
    expect(demo_page.get_by_text(re.compile(r"Pending Orders \("))).to_be_visible()


@pytest.mark.smoke
def test_market_order_form_exposes_volume_and_protection_fields(demo_page: Page):
    expect(demo_page.locator('input[name="lotSize"]')).to_be_visible()
    expect(demo_page.locator('input[name="stopLoss"]')).to_be_attached()
    expect(demo_page.locator('input[name="takeProfit"]')).to_be_attached()
    expect(demo_page.get_by_test_id("trade-button-order")).to_be_visible()
