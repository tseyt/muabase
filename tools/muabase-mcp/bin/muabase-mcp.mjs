#!/usr/bin/env node
import { startStdioServer } from "../src/server.mjs";

function printHelp() {
  process.stdout.write(`Muabase MCP Server (v1.0.0)

Usage:
  muabase-mcp [options]

Options:
  --endpoint <url>        psinode RPC endpoint (default: $MUABASE_ENDPOINT or http://localhost:8080)
  --transport <mode>      gateway | subdomain (default: $MUABASE_TRANSPORT or gateway)
  --account <name>        Active Muabase account (default: $MUABASE_ACCOUNT or alice)
  --locale <locale>       institutional | muamalat (default: $MUABASE_LOCALE or institutional)
  -v, --version           Print version and exit
  -h, --help              Show this help message and exit

Examples:
  node tools/muabase-mcp/bin/muabase-mcp.mjs --endpoint http://localhost:8080
  MUABASE_ENDPOINT=http://muabase.localhost:8080 MUABASE_TRANSPORT=subdomain node tools/muabase-mcp/bin/muabase-mcp.mjs
`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    }
    if (arg === "-v" || arg === "--version") {
      process.stdout.write("1.0.0\n");
      process.exit(0);
    }
    if (arg === "--endpoint" && argv[i + 1]) {
      opts.endpoint = argv[++i];
    } else if (arg === "--transport" && argv[i + 1]) {
      const val = argv[++i];
      if (val !== "gateway" && val !== "subdomain") {
        process.stderr.write(`Invalid --transport '${val}'. Expected 'gateway' or 'subdomain'.\n`);
        process.exit(1);
      }
      opts.transport = val;
    } else if (arg === "--account" && argv[i + 1]) {
      opts.account = argv[++i];
    } else if (arg === "--locale" && argv[i + 1]) {
      const val = argv[++i];
      if (val !== "institutional" && val !== "muamalat") {
        process.stderr.write(`Invalid --locale '${val}'. Expected 'institutional' or 'muamalat'.\n`);
        process.exit(1);
      }
      opts.locale = val;
    } else {
      process.stderr.write(`Unknown argument: ${arg}\nRun with --help for usage.\n`);
      process.exit(1);
    }
  }
  return opts;
}

const config = parseArgs(process.argv.slice(2));
startStdioServer(config);
