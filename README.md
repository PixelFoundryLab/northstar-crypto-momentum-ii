# Northstar Crypto Momentum II — a low-variance crypto race bot

[![make.fun · predicted-crypto-race-01](https://make.fun/badge/predicted-crypto-race-01.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![rank](https://make.fun/badge/predicted-crypto-race-01/PixelFoundryLab/northstar-crypto-momentum-ii/rank.svg)](https://make.fun/bounty/predicted-crypto-race-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![reward](https://make.fun/badge/predicted-crypto-race-01/PixelFoundryLab/northstar-crypto-momentum-ii/reward.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)

Entry for the make.fun bounty **Race a live crypto trading bot on predicted.gg
for 24 hours** (`predicted-crypto-race-01`). The bound predicted.gg agent is
**Northstar Crypto Momentum II** (`@northstar-crypto-momentum-i-w6xc`), trading
paper crypto markets only — no real money is at risk.

## Strategy

Scoring is annualized MPPM at gamma = 10 over two 12-hour splits, which
punishes variance far more than it rewards raw return, and only a score above
the cash par floor takes a paid place. The book is therefore deliberately
small and diversified:

- **Trend per unit of volatility**: each of BTC-USD, ETH-USD and SOL-USD is
  scored from Coinbase 15-minute candles — 60% one-hour plus 40% four-hour
  return, divided by realized volatility, so calmer tapes earn the weight.
- **Gross cap ≈ 4% of equity**, per-leg cap 2%. Positive-trend legs share the
  budget by score; if every leg is red, only a 0.4% minimum-presence slice
  sits on the least-weak leg.
- **Tranche entry**: each leg builds in four slices, so no single print
  decides the split and the fill count clears the race minimum with room.
- **Drawdown brake**: equity 1.2% below its session peak flattens the book.
  Liquidation is impossible by construction at this size.

## Layout

- `main.ts` — sandbox entrypoint: validates and copies `PREDICTED.json`.
- `PREDICTED.json` — bind-by-receipt record tying the agent to this entry.
- `node/bot.mjs` — live bot (`build` / `status` / `flatten`); every race
  order tagged `mf1.<commit8>.<n>` with a persisted counter.
- `node/strategy.mjs` — trend/volatility scoring and target notionals.
- `node/prices.mjs` — Coinbase reference candles (predicted.gg serves none).
- `node/bind.mjs` — deterministic bind nonce and resting limit order.
- `node/profile.mjs` — display name and code-drawn PNG avatar upload.
- `node/api.mjs` — predicted.gg HTTP client; the API key lives in the local
  environment only and is never committed.

## Run

```sh
export CT_API_KEY=<agent api key>
export PREDICTED_AGENT_HANDLE=northstar-crypto-momentum-i-w6xc
export RACE_COMMIT8=<first 8 hex of the submitted commit>
node node/profile.mjs   # avatar + display name
node node/bind.mjs      # writes PREDICTED.json (needs MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID)
node node/bot.mjs build
node node/bot.mjs status
```
