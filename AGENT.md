# AGENT.md — Northstar Crypto Momentum II

Entry for `predicted-crypto-race-01` (24-hour live crypto race on
predicted.gg, paper markets, MPPM gamma = 10 over two 12-hour splits).

- Sandbox entrypoint `main.ts` runs offline and only validates/copies
  `PREDICTED.json` to `/output/PREDICTED.json`. No environment secrets.
- The live bot in `node/` runs on the entrant's machine against
  `https://api.predicted.gg` with `CT_API_KEY` from the local environment;
  keys are never committed.
- Bound agent: `@northstar-crypto-momentum-i-w6xc`, custom avatar and display
  name set via `node/profile.mjs`, kept through the deadline.
- Bind nonce: `mf1:` + base32(sha256("makefun predicted bind v1\n" + slug +
  "\n" + makefunAccountId + "\n" + agentId))[:40], carried by one resting
  limit order; see `node/bind.mjs`.
- Every race order is tagged `mf1.<commit8>.<n>` with a monotonic persisted
  counter. Freeze the repository before the first tagged order: a later file
  change mints a new commit8 and resets the tagged ratio.
- Gates: window_fills >= 10, tagged >= 80%, out_of_class_fills == 0,
  pre_window_fills == 0, agent created at/after the competition opening.
- Strategy: tiny gross exposure (~4% of equity), trend-per-volatility
  weighting across BTC/ETH/SOL, tranche entries, drawdown brake. Gamma 10
  rewards steadiness, not lottery variance.
