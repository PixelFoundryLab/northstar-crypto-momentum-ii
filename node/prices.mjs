// External reference prices. predicted.gg serves no quotes, so momentum and
// volatility come from Coinbase Exchange public 15-minute candles.

const COINBASE = "https://api.exchange.coinbase.com";

export async function candles15m(symbol, limit = 40) {
  const url = `${COINBASE}/products/${symbol}/candles?granularity=900`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} candles ${symbol}`);
  const rows = await res.json();
  // Coinbase rows: [time, low, high, open, close, volume], newest first.
  return rows
    .slice(0, limit)
    .map((r) => ({ time: r[0], close: Number(r[4]) }))
    .sort((a, b) => a.time - b.time);
}

export function logReturns(closes) {
  const out = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) out.push(Math.log(closes[i] / closes[i - 1]));
  }
  return out;
}

export function stdev(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}
