// Live race bot for predicted-crypto-race-01.
//
//   node node/bot.mjs build     build toward target notionals in tranches
//   node node/bot.mjs status    account, positions and window gates
//   node node/bot.mjs flatten   sell every open leg (drawdown brake, manual)
//
// Every race order is tagged mf1.<commit8>.<n>. The counter persists in a
// state file outside the repository (BOT_STATE_PATH) so restarts never reuse
// a client_order_id, and RACE_COMMIT8 must be the first 8 hex characters of
// the submitted commit — freeze the repository before the first tagged order,
// because any later file change mints a new commit8 and resets the ratio.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { getAccount, getPositions, getWindow, placeOrder, need } from "./api.mjs";
import { SYMBOLS, TRANCHES, BRAKE, targetNotionals } from "./strategy.mjs";

const WINDOW_FROM = "2026-12-22T12:00:00Z";
const WINDOW_TO = "2026-12-23T12:00:00Z";
const STATE_PATH = process.env.BOT_STATE_PATH || new URL("../bot-state.json", import.meta.url).pathname;

function loadState() {
  if (existsSync(STATE_PATH)) return JSON.parse(readFileSync(STATE_PATH, "utf8"));
  return { seq: 0, peakEquity: 0 };
}

function saveState(state) {
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

async function marketOrder(state, commit8, { symbol, side, notional, qty }) {
  state.seq += 1;
  const tag = `mf1.${commit8}.${state.seq}`;
  const order = {
    client_order_id: tag,
    symbol,
    side,
    type: "market",
    asset_class: "crypto",
    time_in_force: "gtc",
  };
  if (notional != null) order.notional = notional.toFixed(2);
  if (qty != null) order.qty = String(qty);
  saveState(state); // persist the counter before the wire call, never reuse a tag
  const accepted = await placeOrder(order);
  console.log(
    `${new Date().toISOString()} ${side} ${symbol} ` +
      `${notional != null ? `$${notional.toFixed(2)}` : qty} tag=${tag} ` +
      `status=${accepted.order?.status ?? "?"} filled=${accepted.order?.filled_qty ?? "?"}`,
  );
  return accepted;
}

async function build(state, commit8) {
  const account = await getAccount();
  const equity = Number(account.equity ?? account.cash ?? 0);
  state.peakEquity = Math.max(state.peakEquity, equity);
  saveState(state);
  if (state.peakEquity > 0 && equity < state.peakEquity * (1 - BRAKE)) {
    console.log(`drawdown brake: equity ${equity} vs peak ${state.peakEquity}, flattening`);
    return flatten(state, commit8);
  }
  const { legs, targets } = await targetNotionals(equity);
  for (const leg of legs) {
    console.log(
      `${leg.symbol} last=${leg.last} trend=${(leg.trend * 100).toFixed(3)}% ` +
        `vol=${leg.vol.toFixed(5)} score=${leg.score.toFixed(2)} target=$${targets.get(leg.symbol).toFixed(2)}`,
    );
  }
  const held = new Map((await getPositions()).map((p) => [p.symbol, p]));
  for (const symbol of SYMBOLS) {
    const target = targets.get(symbol) ?? 0;
    const position = held.get(symbol);
    const heldValue = position
      ? Math.abs(Number(position.qty)) * Number(position.mark_price ?? 0)
      : 0;
    const remaining = target - heldValue;
    console.log(`${symbol}: target $${target.toFixed(2)} held $${heldValue.toFixed(2)} remaining $${remaining.toFixed(2)}`);
    if (remaining < 1) continue;
    const slice = remaining / TRANCHES;
    for (let i = 0; i < TRANCHES; i++) {
      await marketOrder(state, commit8, { symbol, side: "buy", notional: slice });
      await new Promise((r) => setTimeout(r, 800)); // stay under the order rate limit
    }
  }
}

async function flatten(state, commit8) {
  for (const position of await getPositions()) {
    const qty = Number(position.qty);
    if (!qty) continue;
    await marketOrder(state, commit8, {
      symbol: position.symbol,
      side: qty > 0 ? "sell" : "buy",
      qty: Math.abs(qty),
    });
    await new Promise((r) => setTimeout(r, 800));
  }
}

async function status() {
  const account = await getAccount();
  console.log(`equity=${account.equity} cash=${account.cash}`);
  for (const p of await getPositions()) {
    console.log(`position ${p.symbol} qty=${p.qty} mark=${p.mark_price ?? "?"} upl=${p.unrealized_pnl ?? "?"}`);
  }
  const win = await getWindow(need("PREDICTED_AGENT_HANDLE"), WINDOW_FROM, WINDOW_TO);
  console.log("gates", JSON.stringify(win.gates));
  console.log("summary", JSON.stringify(win.summary));
}

const command = process.argv[2] || "status";
const state = loadState();
if (command === "status") {
  await status();
} else if (command === "build" || command === "flatten") {
  const commit8 = need("RACE_COMMIT8");
  if (!/^[0-9a-f]{8}$/.test(commit8)) throw new Error("RACE_COMMIT8 must be 8 lowercase hex chars");
  if (command === "build") await build(state, commit8);
  else await flatten(state, commit8);
} else {
  throw new Error(`unknown command ${command} (build | status | flatten)`);
}
