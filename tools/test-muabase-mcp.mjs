import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createMuabaseMcpServer } from "./muabase-mcp/src/server.mjs";
import { MUABASE_SERVICES, CANONICAL_TERMINOLOGY } from "./muabase-mcp/src/catalog.mjs";

test("GIVEN Muabase MCP server WHEN initialized and listing tools/resources/prompts THEN exposes full canonical surface", async () => {
  const server = createMuabaseMcpServer({ endpoint: "http://localhost:8080" });

  const init = await server.handleMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26", clientInfo: { name: "test", version: "1.0" } },
  });
  assert.equal(init.result.protocolVersion, "2025-03-26");
  assert.equal(init.result.serverInfo.name, "muabase-mcp");

  const tools = await server.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const names = tools.result.tools.map((t) => t.name);
  assert.ok(names.includes("muabase_list_services"));
  assert.ok(names.includes("muabase_query_graphql"));
  assert.ok(names.includes("muabase_call_action"));
  assert.ok(names.includes("muabase_compute_split"));
  assert.ok(names.includes("muabase_verify_merkle_proof"));

  const resources = await server.handleMessage({ jsonrpc: "2.0", id: 3, method: "resources/list" });
  assert.ok(resources.result.resources.some((r) => r.uri === "muabase://llms.txt"));
  assert.ok(resources.result.resources.some((r) => r.uri === "muabase://services"));

  const llms = await server.handleMessage({
    jsonrpc: "2.0",
    id: 4,
    method: "resources/read",
    params: { uri: "muabase://llms.txt" },
  });
  assert.ok(llms.result.contents[0].text.includes("Muabase"));

  const prompts = await server.handleMessage({ jsonrpc: "2.0", id: 5, method: "prompts/list" });
  assert.equal(prompts.result.prompts.length, 2);
});

test("GIVEN Muabase MCP tools WHEN computing splits, hashing evidence, translating terms, and validating invariants THEN math and guards are exact", async () => {
  const server = createMuabaseMcpServer();

  const servicesRes = await server.callTool("muabase_list_services", {});
  const servicesJson = JSON.parse(servicesRes.content[0].text);
  assert.equal(servicesJson.totalCanonicalServices, 14);
  assert.equal(MUABASE_SERVICES.length, 14);
  assert.equal(CANONICAL_TERMINOLOGY.length, 25);

  const commercial = await server.callTool("muabase_compute_split", {
    mode: "COMMERCIAL_93_4_3",
    amountMinorUnits: 18000,
  });
  const cJson = JSON.parse(commercial.content[0].text);
  assert.equal(cJson.ownerAmountCents, 16740);
  assert.equal(cJson.mutualShieldReserveCents, 720);
  assert.equal(cJson.platformFeeCents, 540);
  assert.equal(cJson.sumCheck, true);

  const zakatBad = await server.callTool("muabase_compute_split", {
    mode: "ZAKAT_TAMLIK_100",
    amountMinorUnits: 100000,
    protocolFeeDeduction: 100,
  });
  assert.equal(zakatBad.isError, true);
  assert.match(zakatBad.content[0].text, /Tamlik Violation/);

  const hashRes = await server.callTool("muabase_hash_evidence", {
    input: "receipt-123",
    salt: "salt-xyz",
  });
  const hJson = JSON.parse(hashRes.content[0].text);
  assert.match(hJson.digest, /^0x[0-9a-f]{64}$/);

  const badPool = await server.callTool("muabase_call_action", {
    service: "tokens",
    action: "configureAssetPool",
    payload: { config: { tokenId: 1042, tangibleRatioBps: 4000 } },
    dryRun: true,
  });
  assert.equal(badPool.isError, true);
  assert.match(badPool.content[0].text, /Bay' al-Dayn Violation/);

  const goodPool = await server.callTool("muabase_call_action", {
    service: "tokens",
    action: "configureAssetPool",
    payload: { config: { tokenId: 1042, tangibleRatioBps: 10000 } },
    dryRun: true,
  });
  assert.equal(goodPool.isError, undefined);
  const gJson = JSON.parse(goodPool.content[0].text);
  assert.equal(gJson.dryRun, true);
  assert.equal(gJson.url, "http://localhost:8080/api/tokens/action/configureAssetPool");

  const termRes = await server.callTool("muabase_translate_term", { query: "Ijarah" });
  const tJson = JSON.parse(termRes.content[0].text);
  assert.equal(tJson.matches[0].service, "lease");
});

test("GIVEN Muabase MCP stdio binary WHEN spawned with newline JSON-RPC THEN responds cleanly to initialize and tools/list", async () => {
  const child = spawn(process.execPath, ["tools/muabase-mcp/bin/muabase-mcp.mjs", "--endpoint", "http://localhost:8080"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const responses = [];
  const done = new Promise((resolve, reject) => {
    let buf = "";
    child.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        if (line.trim()) responses.push(JSON.parse(line));
      }
      if (responses.length >= 2) {
        child.kill();
        resolve();
      }
    });
    child.on("error", reject);
    setTimeout(() => {
      child.kill();
      reject(new Error("Timed out waiting for MCP stdio responses"));
    }, 5000);
  });

  child.stdin.write(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2024-11-05" },
    }) + "\n",
  );
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");

  await done;
  assert.equal(responses[0].id, 1);
  assert.equal(responses[0].result.serverInfo.name, "muabase-mcp");
  assert.equal(responses[1].id, 2);
  assert.ok(responses[1].result.tools.length >= 10);
});
