---
name: muabase-studio
description: Inspect Triedent tables, test Wasm reducers, simulate commercial invariants, and connect AI agents through Muabase Studio (packages/user/Studio/ui). Use when developing, previewing, or debugging with Muabase Studio.
---

# Muabase Studio Skill

Muabase Studio (`packages/user/Studio/ui`) is the browser-based developer console for Muabase — providing real-time Triedent table inspection, schema & Merkle state proof verification, Wasm action & GraphQL playground, commercial invariant simulators, Headless SDK generation, and an Agents & MCP Hub.

## Key Capabilities in Studio

- **Command Palette (`Cmd+K` / `Ctrl+K`)**: Jump directly to any Triedent table, Wasm service action, GraphQL query, invariant simulator, or agent setup tab.
- **Table Explorer (`/tables`)**: Browse all 12 core Triedent tables with sorting, filtering, JSON/CSV export, Schema view, Live Subscription snippet copy, and Slide-over Row Inspector with `muabase.dwal_merkle.v1` state proof checks.
- **Actions & GraphQL Playground (`/actions`)**: Switch between schema-driven Form Mode and JSON Mode for every canonical action, test live GraphQL queries against `psinode` (with graceful local sandbox fallback), and export Headless SDK TypeScript, `curl`, or MCP JSON calls.
- **Invariants Studio (`/invariants`)**: Interactive simulators for `COMMERCIAL_93_4_3`, `ZAKAT_TAMLIK_100` zero-fee humanitarian splits, `>= 5100 bps` tangible asset floors, Dual-Witness SHA-256 gates, and Schulze Condorcet tournaments.
- **Agents & MCP Hub (`/agents`)**: 1-click setup snippets for Claude Code, Cursor, Codex, Antigravity, Windsurf, and VS Code, plus an interactive MCP Tool Tester.

## Running Studio Locally

```bash
cd packages/user/Studio/ui
yarn dev
```

Always verify canonical service slugs with `node --test tools/test-quickstarts.mjs` after editing Studio files.
