# Aquariux demo trading automation

Playwright automation for the Aquariux demo trading platform. The project includes a TypeScript end-to-end suite and a Python smoke suite, with credentials read from local environment variables.

## Scope

- Demo login and market workspace readiness
- Buy and sell market orders with stop loss and take profit
- Market order flow with one-click trading enabled, when the demo UI exposes that setting
- Pending order types, expiry, edit, and cancellation
- Open position checks, partial close, and full close
- Bulk close and pending-order deletion
- Transactions, notifications, order history, and record consistency checks
- Environment and market availability notes

## Requirements

- Node.js 20+
- Python 3.11+
- A Playwright browser installation
- A demo account at <https://aqxtrader.aquariux.com>

## Setup

1. Copy `.env.example` to `.env` and fill in the demo credentials locally.
2. Install JavaScript dependencies and the browser:

   ```powershell
   pnpm install
   pnpm exec playwright install chromium
   ```

3. Install Python dependencies and its browser:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   playwright install chromium
   ```

GitHub Actions uses the same pnpm lockfile as local development. Add repository secrets named `DEMO_ACCOUNT_ID` and `DEMO_PASSWORD` to run authenticated demo tests in CI; without them, account-dependent tests are skipped.

## Run

TypeScript end-to-end suite:

```powershell
pnpm test
```

Python smoke suite:

```powershell
pytest -q
```

Before each test that places or edits trades, the suite verifies the account is marked `DEMO` and clears all existing open positions and pending orders. This also removes demo trades placed manually. The trading tests then use the observed minimum order size and attempt to close or cancel each record they create. They never deposit or withdraw funds. A market closure or unavailable demo feature is reported as a skip with context.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DEMO_BASE_URL` | `https://aqxtrader.aquariux.com` | Demo web trader base URL |
| `DEMO_ACCOUNT_ID` | none | Demo account ID |
| `DEMO_PASSWORD` | none | Demo account password |
| `DEMO_SYMBOL` | `XTIUSD` | Instrument used by order tests |
| `DEMO_VOLUME` | `0.2` | Minimum observed volume used for tests |
| `HEADLESS` | `true` | Set `false` to watch a test run |
| `PLAYWRIGHT_CHANNEL` | bundled Chromium | Optional installed browser channel, such as `chrome` |

## Notes and limitations

- The demo frontend is a dynamic React application with limited semantic labels. Tests prefer its observed `data-testid` values and stable field names/placeholders, and centralize those selectors in page objects.
- Available symbols, order types, market hours, fills, and expiry choices are controlled by the demo server and can change. Tests check the visible state and skip only when the environment reports that a requested action is unavailable.
- The one-click setting is optional in the observed workspace; the suite looks for it and records a skip if the account/demo UI does not expose it.
- The account is demo-only and displays virtual funds. No real-money operation is part of this project.
