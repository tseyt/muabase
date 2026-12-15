# @muabase/cli

Zero-dependency, JSON-first CLI for humans and AI agents building on **Muabase**.

## Quick Start

```bash
# Scaffold a zero-middleware Muabase app (rental, dining, coop, forecasting, humanitarian, waqf, escrow, blank)
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template rental --json

# Check Node, psinode connectivity, MCP handshake, and agent configs
node tools/muabase-cli/bin/muabase.mjs doctor --json

# List all 14 canonical Wasm services
node tools/muabase-cli/bin/muabase.mjs services --json

# Start the MCP stdio server
node tools/muabase-cli/bin/muabase.mjs mcp
```
