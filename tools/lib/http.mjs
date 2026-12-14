/**
 * Shared zero-dependency HTTP helpers for Muabase CLI, MCP server, and anchor tools.
 */

export async function fetchJsonWithTiming(url, options = {}, fetchImpl = globalThis.fetch) {
  const t0 = performance.now();
  const res = await fetchImpl(url, options);
  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }
  return { ok: res.ok, status: res.status, elapsedMs, text, parsed };
}

export async function fetchStateProof(endpoint, { db = "service", keyHex, keyUtf8 } = {}, fetchImpl = globalThis.fetch) {
  const base = endpoint.replace(/\/$/, "");
  const url = `${base}/native/proof/state`;
  const payload = {
    db,
    ...(keyHex ? { keyHex } : { keyUtf8 }),
  };
  const res = await fetchJsonWithTiming(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    fetchImpl,
  );
  if (!res.ok) {
    const err = new Error(`State proof HTTP ${res.status} from ${url}`);
    err.status = res.status;
    err.url = url;
    err.body = res.text;
    throw err;
  }
  return { url, elapsedMs: res.elapsedMs, data: res.parsed };
}

export async function checkNodeHealth(endpoint, { timeoutMs = 0, fetchImpl = globalThis.fetch } = {}) {
  const ep = endpoint.replace(/\/$/, "");
  const url = `${ep}/common/thisservice`;
  const t0 = performance.now();
  let timer;
  try {
    const init = { method: "GET" };
    if (timeoutMs > 0) {
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), timeoutMs);
      init.signal = controller.signal;
    }
    const res = await fetchImpl(url, init);
    return {
      connected: res.ok,
      status: res.status,
      endpoint: ep,
      latencyMs: Number((performance.now() - t0).toFixed(2)),
    };
  } catch (err) {
    return {
      connected: false,
      endpoint: ep,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
