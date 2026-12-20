# Guide for AI tools

Vue 3 + Vite + Pinia + Firebase, plain JavaScript and CSS. No backend.

- `src/backend/firebase.js` is the only file that talks to Firebase. `demo.js` exports the same functions with made-up trades. `@backend` picks one by Vite mode; keep both in step.
- `src/stores/journal.js` holds the one Firestore subscription. All pages use `yearTrades` or `closed`, so the year filter applies everywhere.
- `src/utils/` has the maths and form logic without Vue. Any change there needs a test in `tests/`.

## Rules

- The GitHub repo is public. Never add real trades, keys, `.env` or anything from `docs/design/`. Tests and demo data use made-up trades.
- Never write to the live `nifty` collection while testing. Use `npm run demo`.
- nifty-strike-engine writes these documents. Keep its field names and its ISO time strings with `+05:30`; they are not Firestore Timestamps.
- `pnl` is already net of charges, and slippage is already in the prices. Never deduct either again.
- Show a success message only after Firestore confirms the save. On failure, keep the form and its edits.
- Money uses Indian grouping through `rs()` in `src/utils/formatters.js`.
- `pnl` null: opened today means still running; an earlier day means the exit was never recorded.

## Design

Soft and rounded, light by default, with a dark theme. Overview shows only the essentials. Calendar cells show only P&L. The trades list shows P&L %, not prices. No up/down symbols or unlabelled mini bars.
