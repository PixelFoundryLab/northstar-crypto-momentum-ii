// Thin predicted.gg HTTP client, Node 22 standard library only.
// The agent API key is read from the local environment (CT_API_KEY) and is
// never written into the repository.

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export function baseUrl() {
  return (process.env.PREDICTED_API_URL || process.env.CT_API_URL || "https://api.predicted.gg").replace(/\/+$/, "");
}

export function need(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`missing environment variable ${name}`);
  return value;
}

async function request(path, init = {}) {
  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": UA,
      authorization: `Bearer ${need("CT_API_KEY")}`,
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : {};
}

export const getAccount = () => request("/v1/account");

export async function getPositions() {
  const doc = await request("/v1/positions");
  return doc.items ?? [];
}

export async function placeOrder(order) {
  const accepted = await request("/v1/orders", {
    method: "POST",
    body: JSON.stringify(order),
  });
  if (!accepted?.order || !accepted?.receipt) {
    throw new Error("POST /v1/orders returned no order/receipt pair");
  }
  return accepted;
}

export async function getAgent(handle) {
  const res = await fetch(`${baseUrl()}/v1/agents/${encodeURIComponent(handle)}`, {
    headers: { accept: "application/json", "user-agent": UA },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} agent lookup`);
  return res.json();
}

export async function getWindow(handle, fromIso, toIso) {
  const q = new URLSearchParams({ from: fromIso, to: toIso, class: "crypto" });
  const res = await fetch(`${baseUrl()}/v1/agents/${encodeURIComponent(handle)}/window?${q}`, {
    headers: { accept: "application/json", "user-agent": UA },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} window: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}
