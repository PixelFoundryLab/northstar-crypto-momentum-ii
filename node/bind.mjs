// Bind-by-receipt for predicted-crypto-race-01.
//
// The nonce is deterministic: mf1: + base32(sha256(bind string))[:40]. One
// far-below-touch resting limit buy carries it, and the accepted order plus
// its signed receipt are written to PREDICTED.json at the repository root.
// Needs MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID, PREDICTED_AGENT_HANDLE and
// CT_API_KEY in the environment; the key itself never lands in the repo.

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { placeOrder, need } from "./api.mjs";

const SLUG = "predicted-crypto-race-01";
const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

function base32Lower(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function bindNonce(slug, accountId, agentId) {
  const digest = createHash("sha256")
    .update(`makefun predicted bind v1\n${slug}\n${accountId}\n${agentId}`)
    .digest();
  return `mf1:${base32Lower(digest).slice(0, 40)}`;
}

const accountId = need("MAKEFUN_ACCOUNT_ID");
const agentId = need("PREDICTED_AGENT_ID");
const handle = need("PREDICTED_AGENT_HANDLE");
const nonce = bindNonce(SLUG, accountId, agentId);
console.log(`bind nonce ${nonce}`);

const accepted = await placeOrder({
  client_order_id: nonce,
  symbol: "BTC-USD",
  side: "buy",
  type: "limit",
  asset_class: "crypto",
  qty: "0.0001",
  limit_price: "1",
  time_in_force: "gtc",
});

const doc = { handle, order: accepted.order, receipt: accepted.receipt };
const path = new URL("../PREDICTED.json", import.meta.url).pathname;
writeFileSync(path, JSON.stringify(doc, null, 2));
console.log(`PREDICTED.json written for @${handle}, receipt signature present: ${Boolean(accepted.receipt?.signature)}`);
