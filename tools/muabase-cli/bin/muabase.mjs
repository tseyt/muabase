#!/usr/bin/env node
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname, basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MUABASE_SERVICES,
  CANONICAL_TERMINOLOGY,
  MUABASE_INVARIANTS,
} from "../../muabase-mcp/src/catalog.mjs";
import {
  sha256Hex,
  computeCommercialSplitCents,
  computeZakatTamlikSplit,
  validateActionPayload,
} from "../../muabase-mcp/src/invariants.mjs";
import { createMuabaseMcpServer, startStdioServer } from "../../muabase-mcp/src/server.mjs";
import { verifyMcpServer } from "../../muabase-agent-setup.mjs";
import { SCAFFOLD_TEMPLATES, writeScaffoldToDisk } from "../src/scaffold.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "../../..");
const MCP_BIN = resolve(REPO_ROOT, "tools/muabase-mcp/bin/muabase-mcp.mjs");

function printHelp() {
  process.stdout.write(`Muabase CLI (v1.0.0) — Zero-Dependency Human & AI Agent Interface

Usage:
  muabase <command> [options]

Commands:
  init <dir>              Scaffold a zero-middleware Muabase app (with .mcp.json + AGENTS.md + tests)
                          --template <${Object.keys(SCAFFOLD_TEMPLATES).join("|")}> (default: rental)
                          --endpoint <url>  --transport <gateway|subdomain>  --locale <institutional|muamalat>
  doctor                  Check Node, psinode connectivity, MCP handshake, and installed agent configs
  services                List all 14 canonical Wasm services, Triedent tables, and actions
  invariants              Print hardcoded mathematical invariants and unit conventions
  translate [query]       Translate institutional <-> muamalat <-> canonical Wasm service slug
  query <service> <gql>   Run a GraphQL query against psinode Triedent tables
  call <svc> <act> <json> Pre-flight validate invariants and dispatch a Wasm action (--dry-run supported)
  split                   Exact integer split math (--mode COMMERCIAL_93_4_3|ZAKAT_TAMLIK_100 --amount <int>)
  hash <text>             Compute 32-byte 0x-prefixed SHA-256 Ricardian / zero-PII digest (--salt <str>)
  mcp                     Start the Muabase MCP stdio server
  setup                   Configure MCP + Agent Skills for Claude, Cursor, Codex, Antigravity, VS Code, Windsurf

Global Flags:
  --json                  Emit pure machine-readable JSON (ideal for AI agents)
  --endpoint <url>        psinode RPC endpoint (default: $MUABASE_ENDPOINT or http://localhost:8080)
  --transport <mode>      gateway | subdomain (default: gateway)
  --account <name>        Active account (default: alice)
  --locale <locale>       institutional | muamalat (default: institutional)
  -v, --version           Print version
  -h, --help              Show help
`);
}

function parseFlags(argv) {
  const positionals = [];
  const flags = {
    json: false,
    dryRun: false,
    endpoint: process.env.MUABASE_ENDPOINT || "http://localhost:8080",
    transport: process.env.MUABASE_TRANSPORT || "gateway",
    account: process.env.MUABASE_ACCOUNT || "alice",
    locale: process.env.MUABASE_LOCALE || "institutional",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") flags.json = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "-h" || a === "--help") flags.help = true;
    else if (a === "-v" || a === "--version") flags.version = true;
    else if (a.startsWith("--") && argv[i + 1] !== undefined) {
      const key = a.slice(2);
      flags[key] = argv[++i];
    } else if (a.startsWith("--")) {
      flags[a.slice(2)] = true;
    } else {
      positionals.push(a);
    }
  }
  return { positionals, flags };
}

function emit(data, asJson, humanLines) {
  if (asJson) {
    process.stdout.write(JSON.stringify(data, null, 2) + "\n");
  } else if (humanLines) {
    process.stdout.write(humanLines.join("\n") + "\n");
  } else {
    process.stdout.write(JSON.stringify(data, null, 2) + "\n");
  }
}

async function runDoctor(flags) {
  const home = homedir();
  const mcpCheck = await verifyMcpServer({
    endpoint: flags.endpoint,
    transport: flags.transport,
  }).catch((err) => ({ ok: false, error: err.message }));

  let nodeHealth = { connected: false, endpoint: flags.endpoint };
  const t0 = performance.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${flags.endpoint.replace(/\/$/, "")}/common/thisservice`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    nodeHealth = {
      connected: res.ok,
      status: res.status,
      endpoint: flags.endpoint,
      latencyMs: Number((performance.now() - t0).toFixed(2)),
    };
  } catch {
    nodeHealth = {
      connected: false,
      endpoint: flags.endpoint,
      mode: "offline-sandbox-ready",
    };
  }

  const agents = {
    repoMcpJson: existsSync(join(REPO_ROOT, ".mcp.json")),
    claudePlugin: existsSync(join(REPO_ROOT, ".claude-plugin", "plugin.json")),
    agentsMd: existsSync(join(REPO_ROOT, "AGENTS.md")),
    llmsTxt: existsSync(join(REPO_ROOT, "llms.txt")),
    skillsCount: ["muabase", "muabase-studio", "muabase-humanitarian-waqf"].filter((s) =>
      existsSync(join(REPO_ROOT, "skills", s, "SKILL.md")),
    ).length,
    detectedConfigs: {
      claude: existsSync(join(home, ".claude.json")),
      cursor: existsSync(join(home, ".cursor", "mcp.json")),
      codex: existsSync(join(home, ".codex", "config.toml")),
      antigravity: existsSync(join(home, ".gemini", "antigravity", "mcp_config.json")),
      vscode: existsSync(join(REPO_ROOT, ".vscode", "mcp.json")),
    },
  };

  const report = {
    ok: Boolean(mcpCheck.ok),
    nodeVersion: process.version,
    canonicalServices: MUABASE_SERVICES.length,
    canonicalTerminologyKeys: CANONICAL_TERMINOLOGY.length,
    mcp: mcpCheck,
    psinode: nodeHealth,
    agents,
  };

  emit(report, flags.json, [
    `Muabase Doctor`,
    `  Node.js:          ${report.nodeVersion}`,
    `  Canonical Catalog:${report.canonicalServices} Wasm services, ${report.canonicalTerminologyKeys} dual-locale keys`,
    `  MCP Server:       ${mcpCheck.ok ? `OK (${mcpCheck.serverInfo?.name}@${mcpCheck.serverInfo?.version}, ${mcpCheck.toolCount} tools)` : `ERROR (${mcpCheck.error})`}`,
    `  psinode RPC:      ${nodeHealth.connected ? `LIVE at ${nodeHealth.endpoint} (${nodeHealth.latencyMs} ms)` : `Offline (${nodeHealth.endpoint}) — offline catalog & sandbox ready`}`,
    `  Repo Agent Files: .mcp.json=${agents.repoMcpJson}, plugin=${agents.claudePlugin}, AGENTS.md=${agents.agentsMd}, skills=${agents.skillsCount}/3`,
  ]);
}

async function main() {
  const { positionals, flags } = parseFlags(process.argv.slice(2));
  const [cmd, ...rest] = positionals;

  if (flags.version) {
    process.stdout.write("1.0.0\n");
    return;
  }
  if (!cmd || flags.help) {
    printHelp();
    return;
  }

  switch (cmd) {
    case "init": {
      const targetDir = rest[0] || "./my-muabase-app";
      const template = flags.template || "rental";
      const appName = flags.name || basename(resolve(targetDir));
      const res = writeScaffoldToDisk(targetDir, {
        appName,
        template,
        endpoint: flags.endpoint,
        transport: flags.transport,
        locale: flags.locale,
        account: flags.account,
        mcpBinPath: MCP_BIN,
      });
      emit(
        {
          ok: true,
          appName: res.appName,
          template: res.template.id,
          directory: res.directory,
          files: Object.keys(res.files),
        },
        flags.json,
        [
          `Scaffolded Muabase app '${res.appName}' (${res.template.title}) in ${res.directory}`,
          `Files (${res.fileCount}): ${Object.keys(res.files).join(", ")}`,
          `Next: cd ${targetDir} && node --test test/invariants.test.mjs`,
        ],
      );
      return;
    }

    case "doctor":
      await runDoctor(flags);
      return;

    case "services":
      emit(
        { count: MUABASE_SERVICES.length, services: MUABASE_SERVICES },
        flags.json,
        MUABASE_SERVICES.map(
          (s) => `${s.slug.padEnd(12)} tables=[${s.tables.join(",")}]  actions=${s.actions.length}`,
        ),
      );
      return;

    case "invariants":
      emit(MUABASE_INVARIANTS, flags.json);
      return;

    case "translate": {
      const q = (rest[0] || "").toLowerCase();
      const matches = q
        ? CANONICAL_TERMINOLOGY.filter(
            (t) =>
              t.key.toLowerCase().includes(q) ||
              t.institutional.toLowerCase().includes(q) ||
              t.muamalat.toLowerCase().includes(q) ||
              t.service.toLowerCase().includes(q),
          )
        : CANONICAL_TERMINOLOGY;
      emit(
        { query: rest[0] || null, count: matches.length, matches },
        flags.json,
        matches.map(
          (m) => `${m.key.padEnd(22)} -> "${m.service}" | ${m.institutional} | ${m.muamalat}`,
        ),
      );
      return;
    }

    case "split": {
      const mode = flags.mode || "COMMERCIAL_93_4_3";
      const amount = Number(flags.amount);
      const res =
        mode === "ZAKAT_TAMLIK_100"
          ? computeZakatTamlikSplit(amount, Number(flags.tip || 0), Number(flags.fee || 0))
          : computeCommercialSplitCents(amount);
      emit(res, flags.json);
      return;
    }

    case "hash": {
      const input = rest.join(" ");
      if (!input) {
        throw new Error("Usage: muabase hash <text> [--salt <salt>] [--json]");
      }
      const raw = flags.salt ? `${flags.salt}:${input}` : input;
      const digest = sha256Hex(raw, true);
      emit({ algorithm: "SHA-256", salted: Boolean(flags.salt), digest }, flags.json, [digest]);
      return;
    }

    case "query": {
      const [service, query] = rest;
      if (!service || !query) {
        throw new Error("Usage: muabase query <service> <graphql> [--json]");
      }
      const srv = createMuabaseMcpServer({
        endpoint: flags.endpoint,
        transport: flags.transport,
        account: flags.account,
        locale: flags.locale,
      });
      const out = await srv.callTool("muabase_query_graphql", { service, query });
      const parsed = JSON.parse(out.content[0].text);
      if (out.isError) {
        process.stderr.write(JSON.stringify(parsed, null, 2) + "\n");
        process.exit(1);
      }
      emit(parsed, true);
      return;
    }

    case "call": {
      const [service, action, payloadStr] = rest;
      if (!service || !action || !payloadStr) {
        throw new Error("Usage: muabase call <service> <action> '<json>' [--dry-run] [--json]");
      }
      const payload = JSON.parse(payloadStr);
      const validation = validateActionPayload(service, action, payload);
      if (!validation.valid) {
        process.stderr.write(JSON.stringify({ ok: false, ...validation }, null, 2) + "\n");
        process.exit(1);
      }
      const srv = createMuabaseMcpServer({
        endpoint: flags.endpoint,
        transport: flags.transport,
        account: flags.account,
        locale: flags.locale,
      });
      const out = await srv.callTool("muabase_call_action", {
        service,
        action,
        payload,
        dryRun: flags.dryRun,
      });
      const parsed = JSON.parse(out.content[0].text);
      if (out.isError) {
        process.stderr.write(JSON.stringify(parsed, null, 2) + "\n");
        process.exit(1);
      }
      emit(parsed, true);
      return;
    }

    case "mcp":
      startStdioServer({
        endpoint: flags.endpoint,
        transport: flags.transport,
        account: flags.account,
        locale: flags.locale,
      });
      return;

    case "setup": {
      const { spawnSync } = await import("node:child_process");
      const setupScript = resolve(REPO_ROOT, "tools/muabase-agent-setup.mjs");
      const forward = process.argv.slice(3);
      const r = spawnSync(process.execPath, [setupScript, ...forward], { stdio: "inherit" });
      process.exit(r.status ?? 0);
      return;
    }

    default:
      throw new Error(`Unknown command '${cmd}'. Run 'muabase --help' for usage.`);
  }
}

main().catch((err) => {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exit(1);
});
