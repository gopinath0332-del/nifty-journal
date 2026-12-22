# Nifty Journal

A private journal for Nifty options trades. It reads the trades that nifty-strike-engine saves in the Firestore collection `nifty`, shows how they performed, and lets you correct them.

- **Overview**: net P&L, any position still open, its curve, and a month-by-month table
- **Calendar**: P&L per day; click a day to open its trade
- **Trades**: the list, with filters; each trade can be edited and have a note, and a trade the engine missed can be added by hand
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

## Deploy to GitHub Pages

Every push to `main` runs the tests, builds the site and publishes it (`.github/workflows/deploy.yml`). Set it up once, before the first push of the workflow:

1. **Firestore rules**: allow only your own account. The page is public, so the rules are what protect your trades.
2. **Repo secrets**: add the `FIREBASE_*` settings from `.env` (`gh secret set -f .env` adds them all).
3. **Pages**: in the repo, Settings > Pages > Source: GitHub Actions.
4. **Sign-in**: in Firebase, Authentication > Settings > Authorized domains, add `<your-user>.github.io`.

To publish again without a push, use Actions > Deploy to GitHub Pages > Run workflow.

## Good to know

- The Firebase web settings are visible in the published page. That is normal; they identify the project and do not grant access.
- Saving overwrites the trade in Firestore. There is no undo or history.
- nifty-strike-engine reads closed trades back for its position-size advice, so a trade you add counts there too.
- A trade opened today and not yet closed cannot be edited, because the engine may still be managing it.
- Drawdown % assumes ₹1,00,000 starting capital (`STARTING_CAPITAL` in `src/utils/calculations.js`).
- Slippage is an estimate of 1 point per trade unless the engine saved the quoted prices.
