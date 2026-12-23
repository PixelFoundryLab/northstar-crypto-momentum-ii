// Low-variance momentum sizing for an MPPM(gamma=10) race.
//
// Gamma 10 punishes variance roughly five times harder than it rewards mean
// return, and only a score above the cash par floor (MPPM > 0) takes a paid
// place. The book therefore stays tiny: at most ~4% of equity gross across
// BTC/ETH/SOL, each leg scored by trend strength per unit of realized
// volatility. A leg with no positive trend gets no weight; if the whole tape
// is red, only a minimum-presence slice sits on the least-weak leg so the
// fill gate is met without renting downside variance.

import { candles15m, logReturns, stdev } from "./prices.mjs";

export const SYMBOLS = ["BTC-USD", "ETH-USD", "SOL-USD"];
export const GROSS_CAP = 0.04; // fraction of equity, all legs combined
export const LEG_CAP = 0.02; // fraction of equity, single symbol
export const PRESENCE = 0.004; // minimum-presence slice when nothing trends up
export const TRANCHES = 4; // slices per leg: no single print decides the day
export const BRAKE = 0.012; // flatten if equity falls this far below its peak
// Entry is late in this window (the first 12-hour split is already gone), so
// the remaining split carries the whole score: keep gross exposure at the
// low end and let tranche entries average the entry price instead of
// chasing momentum with size.

export async function scoreLeg(symbol) {
  const bars = await candles15m(symbol);
  const closes = bars.map((b) => b.close);
  const last = closes[closes.length - 1];
  const hourAgo = closes[Math.max(0, closes.length - 5)];
  const fourHoursAgo = closes[0];
  const trend = 0.6 * (last / hourAgo - 1) + 0.4 * (last / fourHoursAgo - 1);
  const vol = stdev(logReturns(closes)) || 1e-6;
  return { symbol, last, trend, vol, score: trend / vol };
}

export async function targetNotionals(equity) {
  const legs = [];
  for (const symbol of SYMBOLS) legs.push(await scoreLeg(symbol));
  const targets = new Map(SYMBOLS.map((s) => [s, 0]));
  const positive = legs.filter((l) => l.trend > 0);
  if (positive.length === 0) {
    const leastWeak = [...legs].sort((a, b) => b.trend - a.trend)[0];
    targets.set(leastWeak.symbol, equity * PRESENCE);
    return { legs, targets };
  }
  const totalScore = positive.reduce((a, l) => a + Math.max(l.score, 0), 0) || 1;
  for (const leg of positive) {
    const share = Math.max(leg.score, 0) / totalScore;
    targets.set(leg.symbol, Math.min(equity * GROSS_CAP * share, equity * LEG_CAP));
  }
  return { legs, targets };
}
