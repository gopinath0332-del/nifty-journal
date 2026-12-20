# Nifty Journal

A private journal for Nifty options trades. It reads the trades that nifty-strike-engine saves in the Firestore collection `nifty`, shows how they performed, and lets you correct them.

- **Overview**: net P&L, its curve, and a month-by-month table
- **Calendar**: P&L per day; click a day to open its trade
- **Trades**: the list, with filters; each trade can be edited and have a note
- **Analysis**: monthly curve, drawdown, Sharpe, streaks, strategies, charges and slippage

The year at the top applies to every page.

## Run it

Needs Node 22 or newer.

```bash
npm install
```

Try it with made-up trades (no Firebase, nothing is saved):

```bash
npm run demo
```

To see your own trades, copy `.env.example` to `.env`, fill in the Firebase web app settings, then:

```bash
npm run dev
```

In Firebase, turn on Google sign-in and make sure the security rules let your account read and write `nifty`. Anyone the rules allow can read your trades, so limit them to your own account.

```bash
npm test
```

```bash
npm run build
```

`dist/` is a static site and works from any folder or host. Add its address in Firebase under Authentication > Settings > Authorized domains.

## Good to know

- Saving overwrites the trade in Firestore. There is no undo or history.
- A trade opened today and not yet closed cannot be edited, because the engine may still be managing it.
- Drawdown % assumes ₹1,00,000 starting capital (`STARTING_CAPITAL` in `src/utils/calculations.js`).
- Slippage is an estimate of 1 point per trade unless the engine saved the quoted prices.
