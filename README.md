<div align="center">
  <h1>Muabase</h1>
  <p><strong>Verifiable, Real-Time Backend &mdash; Server, DB &amp; Consensus in One</strong></p>
  <p><em>Zero Plumbing &bull; In-Memory Speed, Consensus Truth &bull; Non-Extractive Apps Users Can Trust and Own</em></p>
  <p>
    <a href="#overview">Overview</a> &bull;
    <a href="#trade-offs">Trade-offs</a> &bull;
    <a href="#execution-modes">Execution Modes</a> &bull;
    <a href="#quickstart">Quickstart</a> &bull;
    <a href="#protocol-services">Protocol Services</a> &bull;
    <a href="#reference-blueprints">Blueprints</a> &bull;
    <a href="#agent-tooling">Agent Tooling</a> &bull;
    <a href="#documentation">Docs</a>
  </p>
</div>

---

## Overview

**Muabase** fuses a deterministic WebAssembly runtime (`psibase`), memory-mapped persistent trie storage (`Triedent` + `libraries/muabase_db`), offline SHA-256 Merkle proofs (`muabase.dwal_merkle.v1`), and optional `3f + 1` Byzantine fault-tolerant (BFT) consensus into a single node binary. Frontends connect directly to `psinode` via GraphQL, Server-Sent Events (`useMuabaseTable`), and signed actions—**zero plumbing**, with no intermediate app server, ORM, cache, or chain indexer.

```mermaid
flowchart LR
    Clients["Web &amp; Mobile Apps\n(@muabase/headless-sdk · GraphQL · SSE)"] --> Node

    subgraph Node ["Single psinode Binary (Zero Plumbing)"]
        Wasm["15 Deterministic Wasm Services\n(Private-by-Default #[view] Gates)"]
        Storage["Triedent / muabase_db\n(Memory-Mapped Trie + Offline Merkle Proofs)"]
        Sites["Consensus-Hosted Static UIs\n(sites · Strict CSP · Content-Hashed ETags)"]
        Trust["Progressive Trust\nstandalone &rarr; anchor &rarr; 3f+1 bft"]
        Wasm <--> Storage
    end

    Node --> Rails["External Settlement &amp; Anchors\n(Stripe Connect · EVM Safe · Taproot · Solana Squads · L1 Checkpoints)"]
```

### Why Muabase

Deterministic, verifiable software is notoriously hard to build and expensive to operate. General-purpose blockchains impose multi-second finality, volatile gas tokens, external subgraphs, and multi-node clusters from day one; conventional multi-tier backends iterate faster, but keep fee splits, rankings, and dispute outcomes trapped inside operator-controlled servers.

Muabase delivers **in-memory speed with consensus truth** so real-world apps get verifiable guarantees without the usual cost or complexity:

- **Fast, low-cost determinism:** Wasm services execute directly over memory-mapped storage (`21.00 µs` p50 proof generation, `56.56 µs` p50 offline verification in `muabase_db` benchmarks on a 2-vCPU VM; see [bench/README.md](bench/README.md)), use bounded resource quotas instead of a volatile gas token, start single-node (`--mode standalone`) with zero cluster overhead, and expose 15 reusable primitives directly to TypeScript.
- **Non-extractive rules enforced in code, not promises:** Grounded in rigorous **Islamic commercial and evidentiary methodologies (*Fiqh al-Mu‘amalat*)**—dual-witness attestation (*Bayyinah*), conflict-of-interest recusal, exact integer arithmetic, principal preservation (*Hifz Asl*), tangible backing floors, capped commercial splits (`93/4/3`), and zero distress profiteering (100% of punitive surcharges route to `"charity"`)—state transitions mathematically enforce fair rules where neither operators nor frontends can quietly rewrite them ([compliance.md](compliance.md)). Zero-PII commitments and 0-key settlement (`payrails`) further reduce privacy and custodial liability by construction.
- **Apps users can trust and own (`sites`):** Static web bundles (`HTML`/`JS`/`CSS`/`.wasm`) can be served directly from consensus state on per-account subdomains with content-hashed `ETag`s, strict default CSP (`script-src 'self'`), and `supervisor.{{root}}` signing isolation ([docs](doc/src/default-apps/sites.md)). *(Trust boundary: browsers connecting through a remote public gateway still rely on that gateway's TLS/DNS unless running a local `psinode` or verifying asset hashes against an anchored state root.)*
- **Progressive trust:** Start single-node with zero cluster ceremony (`--mode standalone`), add periodic Merkle checkpoint anchoring for external auditors (`--mode anchor`), or upgrade to `3f + 1` consensus (`--mode bft`) by flag—without rewriting service code.

---

## Trade-offs

Credible neutrality means naming exactly where existing stacks win—and showing clearly when switching to Muabase gives your app an unfair advantage:

| Stack | Where It Wins (Keep Using It) | Why Switch to Muabase |
| :--- | :--- | :--- |
| **Supabase / Firebase** | Managed 1-click cloud hosting, turnkey auth/storage, and ad-hoc queries for standard CRUD apps and internal dashboards. | The moment your app handles multi-party money, marketplaces, escrow, cooperatives, or auditable state, BaaS stacks force you into brittle edge functions, webhook spaghetti, and operator-controlled rules users must blindly trust. Muabase eliminates that plumbing with 15 built-in Wasm primitives, microsecond offline Merkle proofs, zero-PII state, and non-extractive guarantees users can independently verify. |
| **SpacetimeDB** | Maximum raw single-node mutable throughput (e.g., MMO state or physics) where Merkle proofs and BFT consensus aren't needed. | Keep **in-memory / memory-mapped speed and zero-middleware DX**, while gaining offline SHA-256 Merkle proofs (`21 µs` p50), consensus-hosted verifiable UIs (`sites`), and progressive `standalone` → `anchor` → `bft` trust—so you never hit a wall when users, partners, or auditors demand cryptographic proof. |
| **Ethereum / EVM L2s · Solana** | Permissionless global DeFi, AMM liquidity, and token-incentivized public networks. | Get **consensus truth and deterministic state without the crypto tax**—no volatile gas tokens, no multi-second finality, no external indexers/subgraphs, no centralized CDN front-end hole, and no forced multi-node ops on day one. When you *do* need EVM, Solana, or Bitcoin rails, `payrails` settles directly to Safe, Squads, Taproot, or Stripe Connect. |
| **PostgreSQL / DuckDB** | Ad-hoc SQL analytics, complex relational OLAP joins, and multi-TB BI reporting. | Keep Postgres/DuckDB for offline BI, and put Muabase at the **transactional system of record** where deterministic state transitions, real-time GraphQL/SSE subscriptions, and offline-verifiable audit receipts matter more than ad-hoc SQL joins. |

> **Honest ops note vs. managed BaaS:** Unlike Supabase or Firebase, Muabase does not yet offer a 1-click managed cloud—running a live `psinode` currently means self-hosting a compiled binary or container ([doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md)). You can still test the entire CLI, codegen, and offline Merkle verifier in seconds on Node.js 20+ before deploying a node.

---

## Execution Modes

`psinode --mode` lets an application move from local prototyping to multi-validator consensus without rewriting service code:

| Mode | Flag | Durability & Consensus | Verifiability | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Standalone** | `--mode standalone` *(default)* | Single-node DWAL (`127.0.0.1:8080`, producer `"local"`), crash recovery on restart | On-demand `/native/proof/state` | Local dev, single-operator apps, prototypes |
| **Anchor** | `--mode anchor --anchor-interval 64` | Single-node DWAL + periodic group-commit `fdatasync` | Periodic `muabase.dwal_merkle.v1` checkpoints (`tools/checkpoint-anchor.mjs`) | Auditable SaaS ledgers without 4-node operations |
| **BFT** | `--mode bft` | `3f + 1` Byzantine validator quorum (`validator_count >= 4`) + Joint Consensus | Per-block sealed Merkle root + external L1/L2 anchors | Multi-party markets, escrow, endowments, corridors |

See [bench/README.md](bench/README.md) for reproducible in-process `muabase_db` throughput, SSE fanout, and Merkle latency benchmarks across these sealing profiles (and explicit scope boundaries relative to end-to-end network consensus).

---

## Quickstart

### Two Adoption Paths

1. **TypeScript-only path (no Rust required):** Compose the 15 built-in Wasm services directly from Next.js, Vite, or React Native using `@muabase/headless-sdk` and the zero-dependency CLI.
2. **Custom Wasm path:** Write custom Rust Wasm services with private-by-default tables (`#[table(..., public)]` to opt in), caller-scoped `#[view]` readers, and strict TypeScript client codegen (`muabase gen`).

All scaffolding, invariant checks, split math, evidence hashing, typed client generation, and MCP tools run immediately with **Node.js 20+** and zero external runtime dependencies:

```bash
# 1. Scaffold a zero-middleware app (rental, dining, coop, forecasting, humanitarian, waqf, escrow, blank)
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template rental

# 2. Verify environment, canonical catalog, MCP server handshake, and node connectivity
node tools/muabase-cli/bin/muabase.mjs doctor --json

# 3. Preview local node + Studio + file-watcher plan (--dry-run works without a local psinode binary)
node tools/muabase-cli/bin/muabase.mjs dev ./my-app --mode standalone --port 8080 --dry-run
```

> **Native runtime note:** Offline CLI, MCP, codegen, and proof-verification workflows require only Node.js 20+. Booting a live `psinode` locally uses a compiled `psinode` binary (via `--binary` or `PATH`; see [doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md)). Tagged releases in [`.github/workflows/release-psinode.yml`](.github/workflows/release-psinode.yml) and [`Dockerfile.psinode`](Dockerfile.psinode) currently package the standalone `muabase_db` proof and benchmark tools.

Connect a TypeScript/React frontend using `@muabase/headless-sdk` (workspace: `sdk/headless-sdk`):

```typescript
import { createMuabaseClient } from "@muabase/headless-sdk";

export const client = createMuabaseClient({
  endpoint: "http://localhost:8080",
  locale: "institutional", // or "muamalat" (see compliance.md)
});
```

For custom Rust Wasm services, generate a `tsc --strict` client with branded integer units (`Cents`, `Bps`, `TokenUnits4`, `Hex32`):

```bash
node tools/muabase-cli/bin/muabase.mjs gen ./service.abi.json --out ./src/generated
```

---

## Protocol Services

Muabase composes **15 canonical Wasm service slugs** (mirrored 1:1 on `@muabase/headless-sdk` as `client.tokens`, `client.lease`, `client.stagedTx`, `client.evals`, `client.claims`, `client.riskpool`, `client.payrails`, `client.netting`, `client.yields`, `client.authDelg`, `client.creds`, `client.waqf`, `client.escrow`, `client.branding`, and `client.groups`), grouped below by architectural capability:

### Commerce & Settlement

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"payrails"` | `` `payrails` ``, `` `zakat_tamlik` ``, `` `sadaqah_tip` `` | 0-key settlement intents for Bitcoin Taproot, EVM Safe, Solana Squads, and Stripe Connect (`COMMERCIAL_93_4_3`: 93% owner / 4% risk pool / 3% operator; `ZAKAT_TAMLIK_100` with `protocolFeeDeduction === 0` and optional `sadaqahTipAmount`). |
| `"netting"` | `` `netting` ``, `` `liquidity_bridge` ``, `` `fx_bridge` `` | On-chain bilateral B2B invoice set-off (`executeBilateralNetting`), reputation/collateral credit limits, and non-custodial bridge liquidity desk discovery. |
| `"escrow"` | `` `escrow` `` | Template pinning, zero-plaintext B2B commitment hashes, milestone escrow, dispute freeze, and 2-of-3 *Tahkim* arbitration. |
| `"lease"` | `` `lease` ``, `` `equity_lease` ``, `` `charity_sink` `` | Fixed usufruct leases and progressive buyouts; reimburses proven direct damage to the injured party and routes 100% of punitive late/cancellation surcharges to `charitySinkAccount` (`"charity"`). |

### Assets, Yield & Risk

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"tokens"` | `` `asset_pool` ``, `` `tangible_floor` ``, `` `priority_window` `` | RWA / Series LLC pool registry; enforces `tangibleRatioBps >= 5100` (51% physical backing, paired with `token-swap` & `nft`) and 24h co-owner pre-emption (`priorityWindowSec`). |
| `"yields"` | `` `principal_lock` `` | Continuous yield streams and cooperative yield stabilization vaults. |
| `"riskpool"` | `` `risk_pool` `` | Member-owned mutual loss-sharing pool funded by the 4% commercial split with epoch surplus distribution (`distributeSurplus`). |
| `"waqf"` | `` `waqf` `` | Corpus-locked perpetual endowments with donor *shurut* period caps, quorum/auditor yield attestation, and 2-of-3 board key recovery. |

### Verification, Disputes & Ranking

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"staged-tx"` | `` `evidence_gate` ``, `` `asnaf_gate` ``, `` `remittance` `` | Tenant-isolated 2-witness SHA-256 evidence attestations (`witnessQuorum >= 2`, `conflict_set` recusal) and zero-PII humanitarian remittance gates (`trust_score >= 8000`). |
| `"claims"` | `` `claim_council` `` | Tenant-isolated *k*-of-*n* peer triage over evidence digests emitting pull-based `TriageReceipt`s with voter recusal and conservative amount caps. |
| `"evals"` | `` `evals` `` | Tenant-isolated Schulze Condorcet pairwise ranking strictly over 32-byte artifact digests (work items, claims, venues, grants—people are never ranked). |

### Identity, Governance & Presentation

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"creds"` | `` `trust_score` ``, `` `domain_badge` ``, `` `precision_score` `` | Non-transferable (soulbound) reliability scores, domain specialization badges, verification precision scores (`0–10000` bps), and anti-Sybil onboarding quotas. |
| `"groups"` | `` `group` ``, `` `circle` `` | Fractal concentric Groups (`MAX_CONCENTRIC_DEPTH = 8`) and bounded multi-call 3–7 peer Circles, scoped `auth-dyn` policies, evidence-gated recall (`>= 2`), and opt-in *Shura* delegation. |
| `"auth-delg"` | `` `principal_lock` `` | Account-level principal preservation policies (`setEndowmentPolicy`) and scoped WebAuthn P-256 passkey management. |
| `"branding"` | Dual-Locale Engine | Presentation-only dictionary translating 26 canonical keys between `"institutional"` and `"muamalat"` labels (mapped to `"groups"` for `` `group` `` and `` `circle` `` governance). |

> **Dual-Locale Presentation (`branding`):** Service slugs and action ABIs remain neutral and permanent across all deployments. Applications can render standard commercial labels via `locale: "institutional"` or *Fiqh al-Mu‘amalat* / AAOIFI labels via `locale: "muamalat"`—see [compliance.md](compliance.md) for formal jurisprudence mappings and [spec/protocol-manifest.json](spec/protocol-manifest.json) for the machine-readable manifest.

---

## Non-Custodial Security & Regulatory Design Profile

- **No native speculative token:** Bandwidth and compute use `cpu-limit` resource quotas rather than a volatile gas or governance coin.
- **Zero PII on-chain:** State stores salted 32-byte SHA-256 commitments and attestation receipts; personal identity and raw documents stay off-chain.
- **Soulbound credentials:** Reliability (`trust_score`), specialization (`domain_badge`), and accuracy (`precision_score`) records are non-transferable and bound to account keys.
- **Zero-key settlement (`payrails`):** Software nodes validate rules and emit deterministic multi-party settlement payloads executed directly via client-side multisig (Taproot Miniscript, EVM Safe, Solana Squads) or Stripe Connect destination charges; operators hold zero private keys to user funds.

*Not legal advice:* These properties are software design targets intended to align with non-custodial pure-software exemptions (such as NYDFS `23 NYCRR § 200.2(q)`) and non-commercial P2P remittance attestations; regulatory classification depends on deployment jurisdiction and operator conduct.

---

## Reference Blueprints

Every blueprint composes the same 15 Wasm services and `@muabase/headless-sdk`, tagged by capability in [`blueprints/manifest.json`](blueprints/manifest.json):

| Blueprint | Category | Core Services | Key Guarantees | Guide |
| :--- | :--- | :--- | :--- | :--- |
| **P2P Rental Marketplace** | `marketplace` | `tokens`, `lease`, `riskpool`, `claims`, `staged-tx`, `payrails` | `93/4/3` split, `>= 5100` bps floor, 24h co-owner ROFR, 3-peer triage, `charity_sink` | [fashion-guild.md](blueprints/fashion-guild.md) |
| **Verified Dining & Pairwise Curation** | `curation` | `evals`, `staged-tx`, `creds`, `payrails`, `lease` | Receipt SHA-256 proof-of-visit, Wasm Condorcet venue ranking, supper club splits, `charity_sink` | [beli-competitor.md](blueprints/beli-competitor.md) |
| **Real Estate & Solar Cooperative** | `cooperative` | `tokens`, `yields`, `auth-delg`, `netting` | `100%` tangible backing (`>= 5100` bps), yield smoothing, 24h ROFR, `principal_lock`, bilateral netting | [mizanvest.md](blueprints/mizanvest.md) |
| **Principal-Protected Forecasting** | `forecasting` | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | `100%` `principal_lock`, yield-funded bounties, time-weighted shares, `>= 2` witness resolution | [irfan-markets.md](blueprints/irfan-markets.md) |
| **Zero-Fee Humanitarian & Zakat Corridor** | `humanitarian` | `creds`, `staged-tx`, `netting`, `payrails` | `ZAKAT_TAMLIK_100` (`fee == 0`), zero-PII SHA-256 commitments, `>= 2` verifiers, offline Merkle receipts | [humanitarian-corridor.md](blueprints/humanitarian-corridor.md) |
| **Programmable Waqf & Masjid Treasury OS** | `endowment` | `waqf`, `auth-delg`, `staged-tx`, `evals`, `payrails`, `creds`, `branding` | Immutable corpus lock, *shurut* period caps, 2-of-3 quorum, strict-CSP `sites` Public Square UI | [waqf-masjid-treasury.md](blueprints/waqf-masjid-treasury.md) |
| **Milestone Escrow & 2-of-3 Arbitration** | `b2b-escrow` | `escrow`, `staged-tx`, `creds` | Template pinning, zero-plaintext B2B commitments, dispute freeze, 2-of-3 *Tahkim* awards | [escrow-tahkim.md](blueprints/escrow-tahkim.md) |

---

## Agent Tooling

AI coding agents are probabilistic—they excel at generating interfaces, integrations, and workflows rapidly, but probabilistic models cannot be the final arbiter of financial splits, dispute outcomes, or user trust. Muabase's deterministic Wasm runtime—grounded in rigorous *Fiqh al-Mu‘amalat* evidentiary and commercial methodologies (dual-witness attestation, conflict-of-interest recusal, exact integer arithmetic, and offline Merkle proofs)—acts as a hard validation boundary: agents iterate freely while the runtime rejects invalid transitions before state commits.

Muabase ships a zero-dependency **Agent Experience (AX)** layer across Claude Code, Cursor, OpenAI Codex, Antigravity, VS Code, and Windsurf (with [`llms.txt`](llms.txt), `--json` / `--dry-run` preflight checks, and strict TypeScript codegen):

```bash
# Configure MCP server (12 tools, 10 resources, 2 prompts) + 3 Agent Skills
node tools/muabase-cli/bin/muabase.mjs setup --target all --dry-run

# Or start the MCP stdio server directly
node tools/muabase-cli/bin/muabase.mjs mcp
```

- **MCP & Skills:** [`tools/muabase-mcp/bin/muabase-mcp.mjs`](tools/muabase-mcp/bin/muabase-mcp.mjs), [`.mcp.json`](.mcp.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`.agents/skills/`](.agents/skills/muabase/SKILL.md), and [`doc/AGENT_SETUP.md`](doc/AGENT_SETUP.md).
- **Muabase Studio (`packages/user/Studio/ui`):** Browser console featuring a `Cmd+K` palette, 12-table Triedent explorer (`/tables`) with Merkle proof inspection, Actions & GraphQL playground (`/actions`), invariant simulators (`/invariants`), Headless SDK generator (`/sdk`), and Agents & MCP Hub (`/agents`).

---

## Repository Layout

```text
├── spec/protocol-manifest.json   # Single source of truth for 15 services, 26 locale keys & invariants
├── blueprints/                   # Capability-tagged manifest.json + 7 reference app guides
├── libraries/
│   ├── triedent/                 # Memory-mapped persistent trie (psibase core storage)
│   └── muabase_db/               # C++20 COW-ART, DWAL, Merkleizer & realtime fanout bus
├── packages/
│   ├── system/                   # Core services (StagedTx, AuthDelegate, Credentials, Producers, Sites...)
│   └── user/                     # Protocol services (Tokens, Lease, RiskPool, Claims, Evaluations, Netting,
│                                 # Yields, Payrails, Waqf, Escrow, Branding, Groups, Studio/ui)
├── rust/
│   ├── muabase_core/             # Shared ledger, dwal_merkle receipt hasher, Condorcet, Tahkim & privacy
│   ├── muabase_test/             # In-process rollback & #[view] test harness (no psinode boot needed)
│   └── psibase/                  # Rust Wasm service runtime & bindings
├── sdk/headless-sdk/             # Reactive TypeScript SDK (@muabase/headless-sdk)
├── tools/                        # Zero-dep CLI (@muabase/cli), MCP server (@muabase/mcp), proof/anchor CLIs & tests
├── bench/                        # Reproducible storage, SSE fanout & Merkle proof benchmarks
└── doc/                          # Specifications, mdBook source, agent setup & source build guides
```

## Documentation

| Document | Purpose |
| :--- | :--- |
| [doc/MUABASE_SPEC.md](doc/MUABASE_SPEC.md) | Normative protocol architecture, execution modes, formulas & regulatory design targets |
| [compliance.md](compliance.md) | *Fiqh al-Mu‘amalat* jurisprudence, AAOIFI citations & Shariah verification checklist |
| [bench/README.md](bench/README.md) | Reproducible `muabase_db` vs. SQLite WAL benchmarks, SSE fanout & scope boundaries |
| [doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md) | Native `muabase_db` build and full `psinode` + Wasm compilation (Linux, Nix, macOS) |
| [doc/AGENT_SETUP.md](doc/AGENT_SETUP.md) | Multi-agent MCP + Skills installer and tool reference |
| [OPINIONS.md](OPINIONS.md) · [AGENTS.md](AGENTS.md) · [llms.txt](llms.txt) | Design convictions, contributor/agent rules & machine context |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) | Local verification checks (`node --test tools/test-*.mjs`), coding conventions & vulnerability reporting |

---

## License

Muabase is released under the [MIT License](LICENSE).
