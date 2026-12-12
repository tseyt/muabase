# AGENTS.md — Muabase AI Agent Instructions

Welcome, AI coding agent! This repository is **Muabase**, a serverless, real-time Wasm-in-Database operating system built on `psibase` and memory-mapped `Triedent` storage.

## Quick Orientation

1. **Canonical Machine Context**: Read [`llms.txt`](./llms.txt) for the exact 14 Wasm service slugs, hardcoded mathematical invariants, dual-locale terminology disambiguation, and `@muabase/headless-sdk` patterns.
2. **Muabase MCP Server (12 Tools)**: Zero-dependency Model Context Protocol server at [`tools/muabase-mcp/bin/muabase-mcp.mjs`](./tools/muabase-mcp/bin/muabase-mcp.mjs) (pre-configured in [`.mcp.json`](./.mcp.json)). Use `muabase_list_services`, `muabase_get_invariants`, `muabase_scaffold_app`, `muabase_validate_action`, `muabase_query_graphql`, `muabase_call_action`, `muabase_compute_split`, `muabase_hash_evidence`, and `muabase_verify_merkle_proof`.
3. **Unified JSON-First CLI**: [`tools/muabase-cli/bin/muabase.mjs`](./tools/muabase-cli/bin/muabase.mjs) supports `init`, `doctor --json`, `services --json`, `query`, `call --dry-run`, `split`, `hash`, `mcp`, and `setup` with zero external dependencies.
4. **Agent Skills**: Reusable skills live under [`skills/`](./skills/):
   - `skills/muabase/SKILL.md` — Core Muabase architecture, slugs, invariants, and SDK.
   - `skills/muabase-studio/SKILL.md` — Muabase Studio (`packages/user/Studio/ui`) development & debugging.
   - `skills/muabase-humanitarian-waqf/SKILL.md` — `ZAKAT_TAMLIK_100` humanitarian corridors, `waqf`, and `muamalat` Tahkim escrow.
5. **One-Command Multi-Agent Setup**: See [`doc/AGENT_SETUP.md`](./doc/AGENT_SETUP.md) or run:
   ```bash
   node tools/muabase-cli/bin/muabase.mjs doctor --json
   node tools/muabase-cli/bin/muabase.mjs setup --target all --dry-run
   ```

## Hard Rules (Never Violate)

- **Never hallucinate Wasm service slugs**: Use only the 14 canonical slugs (`tokens`, `lease`, `staged-tx`, `eval`, `claims`, `takaful`, `ext-vault`, `netting`, `yields`, `auth-delg`, `cred`, `waqf`, `muamalat`, `branding`). Never use presentation terms (`ijarah`, `takaful`, `zakat_vault`) or legacy slugs (`claimcouncil`, `creditclear`, `tokenstream`, `mutualshield`, `auth-delegate`).
- **Exact integer units**: Never pass raw floats into `{ value }` or minor-unit cent fields.
- **Hardcoded invariants**: `tangibleRatioBps >= 5100`, `witnessQuorum >= 2`, `protocolFeeDeduction === 0` for `ZAKAT_TAMLIK_100`, 64-hex-char SHA-256 digests with zero PII on-chain, `charitySinkAccount` defaults to `"waqf-sadaqah"`.
- **Run drift & invariant tests before finishing**:
  ```bash
  node --test tools/test-quickstarts.mjs tools/test-muabase-mcp.mjs tools/test-checkpoint-anchor.mjs
  ```
