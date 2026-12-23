// Sandbox entrypoint for predicted-crypto-race-01.
// The sealed scorer reads the bound agent's signed window from predicted.gg;
// this program only has to hand it a valid PREDICTED.json, byte-identical on
// every run. Validate the bind shape first so a malformed file fails loudly
// here instead of silently scoring zero at grading time.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const NONCE = /^mf1:[a-z2-7]{40}$/;

function loadBind(path: string): string {
  const raw = readFileSync(path, "utf8");
  if (Buffer.byteLength(raw, "utf8") > 16384) {
    throw new Error("PREDICTED.json exceeds the 16 KiB bind-file cap");
  }
  const doc = JSON.parse(raw);
  const nonce = doc?.order?.client_order_id;
  if (typeof nonce !== "string" || !NONCE.test(nonce)) {
    throw new Error("bind order client_order_id is not an mf1: nonce");
  }
  if (!doc?.receipt?.signature) {
    throw new Error("bind receipt carries no signature");
  }
  if (!doc?.handle && !doc?.receipt?.agent_id) {
    throw new Error("bind file names neither a handle nor an agent_id");
  }
  return raw;
}

const bind = loadBind("/bot/PREDICTED.json");
mkdirSync("/output", { recursive: true });
writeFileSync("/output/PREDICTED.json", bind);
console.log("PREDICTED.json copied to /output");
