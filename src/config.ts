import 'dotenv/config';

export const demoConfig = {
  baseUrl: process.env.DEMO_BASE_URL ?? 'https://aqxtrader.aquariux.com',
  accountId: process.env.DEMO_ACCOUNT_ID ?? '',
  password: process.env.DEMO_PASSWORD ?? '',
  symbol: process.env.DEMO_SYMBOL ?? 'XTIUSD',
  volume: process.env.DEMO_VOLUME ?? '0.2',
};

export function missingCredentials(): string[] {
  return [
    !demoConfig.accountId && 'DEMO_ACCOUNT_ID',
    !demoConfig.password && 'DEMO_PASSWORD',
  ].filter((name): name is string => Boolean(name));
}
