#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync, cpSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const MCP_BIN = resolve(REPO_ROOT, "tools/muabase-mcp/bin/muabase-mcp.mjs");
const SKILLS_DIR = resolve(REPO_ROOT, "skills");

const VALID_TARGETS = ["all", "claude", "cursor", "codex", "antigravity", "vscode", "windsurf"];

function printHelp() {
  process.stdout.write(`Muabase Multi-Agent Setup CLI (MCP + Skills + Verification)

Usage:
  node tools/muabase-agent-setup.mjs [options]

Options:
  --target <name>       Target agent: ${VALID_TARGETS.join(" | ")} (default: all)
  --endpoint <url>      psinode endpoint (default: http://localhost:8080)
  --transport <mode>    gateway | subdomain (default: gateway)
  --account <name>      Default Muabase account (default: alice)
  --locale <locale>     institutional | muamalat (default: institutional)
  --dry-run             Print planned changes without writing files
  --verify              Verify the Muabase MCP server stdio handshake
  -h, --help            Show this help message and exit
`);
}

export function parseArgs(argv) {
  const opts = {
    target: "all",
    endpoint: "http://localhost:8080",
    transport: "gateway",
    account: "alice",
    locale: "institutional",
    dryRun: false,
    verify: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--dry-run") {
      opts.dryRun = true;
    } else if (a === "--verify") {
      opts.verify = true;
    } else if (a === "--target" && argv[i + 1]) {
      opts.target = argv[++i];
      if (!VALID_TARGETS.includes(opts.target)) {
        throw new Error(`Invalid --target '${opts.target}'. Expected one of: ${VALID_TARGETS.join(", ")}`);
      }
    } else if (a === "--endpoint" && argv[i + 1]) {
      opts.endpoint = argv[++i];
    } else if (a === "--transport" && argv[i + 1]) {
      opts.transport = argv[++i];
    } else if (a === "--account" && argv[i + 1]) {
      opts.account = argv[++i];
    } else if (a === "--locale" && argv[i + 1]) {
      opts.locale = argv[++i];
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

export function buildMcpEntry(opts) {
  return {
    command: "node",
    args: [MCP_BIN],
    env: {
      MUABASE_ENDPOINT: opts.endpoint,
      MUABASE_TRANSPORT: opts.transport,
      MUABASE_ACCOUNT: opts.account,
      MUABASE_LOCALE: opts.locale,
    },
  };
}

export function buildCodexTomlBlock(opts) {
  return [
    "# BEGIN MUABASE MCP",
    "[mcp_servers.muabase]",
    'command = "node"',
    `args = ["${MCP_BIN.replace(/\\/g, "\\\\")}"]`,
    "",
    "[mcp_servers.muabase.env]",
    `MUABASE_ENDPOINT = "${opts.endpoint}"`,
    `MUABASE_TRANSPORT = "${opts.transport}"`,
    `MUABASE_ACCOUNT = "${opts.account}"`,
    `MUABASE_LOCALE = "${opts.locale}"`,
    "# END MUABASE MCP",
  ].join("\n");
}

function mergeJsonMcpFile(filePath, rootKey, serverConfig, dryRun) {
  let existing = {};
  if (existsSync(filePath)) {
    try {
      existing = JSON.parse(readFileSync(filePath, "utf8"));
    } catch {
      existing = {};
    }
  }
  existing[rootKey] = {
    ...(existing[rootKey] || {}),
    muabase: serverConfig,
  };
  const rendered = JSON.stringify(existing, null, 2) + "\n";
  if (dryRun) {
    process.stdout.write(`[dry-run] Would write MCP config -> ${filePath}\n`);
    return { path: filePath, action: "dry-run" };
  }
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, rendered, "utf8");
  process.stdout.write(`[ok] Updated MCP config -> ${filePath}\n`);
  return { path: filePath, action: "written" };
}

function installSkillsTo(destDir, dryRun) {
  const skillNames = ["muabase", "muabase-studio", "muabase-humanitarian-waqf"];
  for (const name of skillNames) {
    const src = join(SKILLS_DIR, name);
    const dst = join(destDir, name);
    if (!existsSync(src)) continue;
    if (dryRun) {
      process.stdout.write(`[dry-run] Would install skill '${name}' -> ${dst}\n`);
    } else {
      mkdirSync(destDir, { recursive: true });
      cpSync(src, dst, { recursive: true });
      process.stdout.write(`[ok] Installed skill '${name}' -> ${dst}\n`);
    }
  }
}

export async function verifyMcpServer(opts) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [MCP_BIN, "--endpoint", opts.endpoint, "--transport", opts.transport], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let buf = "";
    const responses = [];
    const timer = setTimeout(() => {
      child.kill();
      rejectPromise(new Error("MCP verification timed out after 5s"));
    }, 5000);

    child.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        if (line.trim()) responses.push(JSON.parse(line));
      }
      if (responses.length >= 2) {
        clearTimeout(timer);
        child.kill();
        resolvePromise({
          ok: true,
          serverInfo: responses[0]?.result?.serverInfo,
          toolCount: responses[1]?.result?.tools?.length || 0,
        });
      }
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      rejectPromise(err);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }) + "\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");
  });
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }

  if (opts.verify) {
    const res = await verifyMcpServer(opts);
    process.stdout.write(
      `[verified] ${res.serverInfo?.name}@${res.serverInfo?.version} responding over stdio (${res.toolCount} tools ready)\n`,
    );
    return;
  }

  const home = homedir();
  const entry = buildMcpEntry(opts);
  const targets = opts.target === "all" ? ["claude", "cursor", "codex", "antigravity", "vscode", "windsurf"] : [opts.target];

  for (const t of targets) {
    if (t === "claude") {
      mergeJsonMcpFile(join(home, ".claude.json"), "mcpServers", entry, opts.dryRun);
      installSkillsTo(join(home, ".claude", "skills"), opts.dryRun);
    } else if (t === "cursor") {
      mergeJsonMcpFile(join(home, ".cursor", "mcp.json"), "mcpServers", entry, opts.dryRun);
      installSkillsTo(join(home, ".cursor", "skills"), opts.dryRun);
    } else if (t === "antigravity") {
      mergeJsonMcpFile(join(home, ".gemini", "antigravity", "mcp_config.json"), "mcpServers", entry, opts.dryRun);
      installSkillsTo(join(home, ".gemini", "antigravity", "skills"), opts.dryRun);
    } else if (t === "windsurf") {
      mergeJsonMcpFile(join(home, ".codeium", "windsurf", "mcp_config.json"), "mcpServers", entry, opts.dryRun);
    } else if (t === "vscode") {
      mergeJsonMcpFile(join(REPO_ROOT, ".vscode", "mcp.json"), "servers", { type: "stdio", ...entry }, opts.dryRun);
    } else if (t === "codex") {
      const codexConfig = join(home, ".codex", "config.toml");
      const block = buildCodexTomlBlock(opts);
      if (opts.dryRun) {
        process.stdout.write(`[dry-run] Would append Codex MCP block -> ${codexConfig}\n`);
      } else {
        mkdirSync(dirname(codexConfig), { recursive: true });
        let content = existsSync(codexConfig) ? readFileSync(codexConfig, "utf8") : "";
        const re = /# BEGIN MUABASE MCP[\s\S]*?# END MUABASE MCP/;
        content = re.test(content) ? content.replace(re, block) : `${content.trimEnd()}\n\n${block}\n`;
        writeFileSync(codexConfig, content, "utf8");
        process.stdout.write(`[ok] Updated Codex MCP config -> ${codexConfig}\n`);
      }
      installSkillsTo(join(home, ".codex", "skills"), opts.dryRun);
    }
  }

  const verify = await verifyMcpServer(opts);
  process.stdout.write(
    `[verified] ${verify.serverInfo?.name}@${verify.serverInfo?.version} stdio handshake OK (${verify.toolCount} tools).\n`,
  );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    process.stderr.write(`Setup failed: ${err.message}\n`);
    process.exit(1);
  });
}
