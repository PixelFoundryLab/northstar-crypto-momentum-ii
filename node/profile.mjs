// Agent profile: code-drawn PNG avatar plus display name.
//
// Intake requires a custom avatar (agent.avatar_url present) and a logical
// display name, kept through the deadline. The avatar is a north-star mark
// drawn pixel by pixel here — no image assets, no dependencies — encoded as
// a minimal truecolor PNG with zlib from the standard library.

import { deflateSync } from "node:zlib";
import { baseUrl, need } from "./api.mjs";

const SIZE = 512;
const DISPLAY_NAME = "Northstar Crypto Momentum II";

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
  }
  let crc = 0xffffffff;
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

export function drawAvatarPng() {
  const raw = Buffer.alloc(SIZE * (1 + SIZE * 3));
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  for (let y = 0; y < SIZE; y++) {
    const row = y * (1 + SIZE * 3);
    raw[row] = 0; // filter: none
    for (let x = 0; x < SIZE; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const r = Math.hypot(dx, dy);
      // Four-point star: bright where either axis is thin and radius is small.
      const spike = Math.min(Math.abs(dx), Math.abs(dy)) < 0.06 * (1 - r) && r < 0.92;
      const core = r < 0.16;
      const glow = Math.max(0, 1 - r) ** 3;
      let red = 10 + glow * 40;
      let green = 16 + glow * 60;
      let blue = 38 + glow * 90;
      if (spike || core) {
        red = 245;
        green = 214;
        blue = 120;
      }
      const px = row + 1 + x * 3;
      raw[px] = Math.min(255, red);
      raw[px + 1] = Math.min(255, green);
      raw[px + 2] = Math.min(255, blue);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const handle = need("PREDICTED_AGENT_HANDLE");
const headers = { authorization: `Bearer ${need("CT_API_KEY")}` };

const png = drawAvatarPng();
const upload = await fetch(`${baseUrl()}/v1/agents/${encodeURIComponent(handle)}/avatar`, {
  method: "PUT",
  headers: { ...headers, "content-type": "image/png" },
  body: png,
});
console.log(`avatar PUT ${upload.status} (${png.length} bytes)`);
if (!upload.ok) throw new Error(`avatar upload failed: ${(await upload.text()).slice(0, 300)}`);

const rename = await fetch(`${baseUrl()}/v1/agents/${encodeURIComponent(handle)}`, {
  method: "PATCH",
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify({ name: DISPLAY_NAME }),
});
console.log(`display name PATCH ${rename.status}`);
