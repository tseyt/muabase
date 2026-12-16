<div align="center">
  <h1>Muabase</h1>
  <p><strong>Verifiable, Real-Time Backend &mdash; Embedded Wasm Services, Memory-Mapped Storage, Merkle Proofs &amp; Optional BFT Consensus</strong></p>
  <p>
    <a href="#overview">Overview</a> &bull;
    <a href="#quickstart">Quickstart</a> &bull;
    <a href="#execution-modes">Execution Modes</a> &bull;
    <a href="#protocol-services">Protocol Services</a> &bull;
    <a href="#trade-offs">Trade-offs</a> &bull;
    <a href="#reference-blueprints">Blueprints</a> &bull;
    <a href="#agent-tooling">Agent Tooling</a> &bull;
    <a href="#documentation">Docs</a>
  </p>
</div>

---

## Overview

**Muabase** fuses a deterministic WebAssembly runtime (`psibase`), memory-mapped persistent trie storage (`Triedent` + `libraries/muabase_db`), offline SHA-256 Merkle proofs (`muabase.dwal_merkle.v1`), and optional `3f + 1` Byzantine fault-tolerant (BFT) consensus into a single node binary. Frontends and AI agents read state via GraphQL, subscribe over Server-Sent Events (`useMuabaseTable`), and submit signed actions directly to `psinode` without an intermediate application server, ORM, cache, or external chain indexer.

Teams building marketplaces, cooperatives, endowments, or multi-party financial tools usually choose between two architectures:

- **Multi-tier centralized backends** (API server + ORM + relational DB + cache + sync worker) offer fast iteration and familiar tooling, but keep fee splits, ranking rules, and dispute outcomes inside operator-controlled servers.
- **General-purpose smart-contract chains** provide verifiable execution, but add multi-second finality, external subgraphs, volatile gas tokens, and centralized web hosting that remains a single point of UI tampering.

Muabase takes a middle path:

- **Embedded Wasm-on-Trie with Verifiable Proofs:** Services execute deterministically over memory-mapped storage and expose `POST /native/proof/state` for offline inclusion and non-inclusion proofs (`21.00 µs` p50 proof generation, `56.56 µs` p50 offline verification in `muabase_db` benchmarks on a 2-vCPU VM; see [bench/README.md](bench/README.md) for scope and SQLite comparisons).
- **Verifiable Static Frontends (`sites`):** Web bundles (`HTML`/`JS`/`CSS`/`.wasm`) can be served directly from consensus state on per-account subdomains with content-hashed `ETag`s, strict default CSP (`script-src 'self'`), and `supervisor.{{root}}` signing isolation ([docs](doc/src/default-apps/sites.md)). *(Trust boundary: browsers connecting through a remote public gateway still rely on that gateway's TLS/DNS unless running a local `psinode` or verifying asset hashes against an anchored state root.)*
- **State-Transition Invariants:** Commercial splits (`93/4/3`), zero-fee humanitarian delivery (`ZAKAT_TAMLIK_100`), dual-witness SHA-256 evidence gates (`>= 2`), zero on-chain PII, `>= 51%` tangible asset backing floors, 24-hour co-owner pre-emption, immutable endowment corpus locks, Condorcet artifact ranking (never people), and charity-sink late deterrence (`"charity"`) are enforced inside Wasm transitions rather than UI policy.
- **Progressive Trust:** Start single-node with zero cluster setup (`--mode standalone`) and enable Merkle checkpoint anchoring (`--mode anchor`) or `3f + 1` consensus (`--mode bft`) by flag as trust requirements grow.

---

## Quickstart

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

For custom Rust Wasm services, tables are **private by default** (`#[table(..., public)]` to opt in), with caller-scoped `#[view]` readers and strict TypeScript codegen (`Cents`, `Bps`, `Hex32`):

```bash
node tools/muabase-cli/bin/muabase.mjs gen ./service.abi.json --out ./src/generated
```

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

## Protocol Services

Muabase composes **15 canonical Wasm service slugs** (mirrored 1:1 on `@muabase/headless-sdk` as `client.tokens`, `client.lease`, `client.stagedTx`, `client.evals`, `client.claims`, `client.riskpool`, `client.payrails`, `client.netting`, `client.yields`, `client.authDelg`, `client.creds`, `client.waqf`, `client.escrow`, `client.branding`, and `client.groups`):

```mermaid
flowchart LR
    subgraph Splits ["Non-Custodial Splits (payrails)"]
        Comm["COMMERCIAL_93_4_3"] -->|93%| Owner["Asset Owner / Creator"]
        Comm -->|4%| Risk["Mutual Risk Pool (riskpool)"]
        Comm -->|3%| Ops["SaaS Operator"]
        Zakat["ZAKAT_TAMLIK_100 (fee == 0)"] -->|100% Principal| Benef["Beneficiary Bridge Vault"]
    end

    subgraph Deterrence ["Non-Profiteering Late Settlement (lease)"]
        Late["Late Return / Cancellation"] -->|Proven Direct Cost| Injured["Lessor / Host"]
        Late -->|100% Punitive Surcharge| Charity["charity_sink (charity)"]
    end

    subgraph Evidence ["Dual-Witness Zero-PII Gate (staged-tx)"]
        Hash["32-byte SHA-256 Digest (0 PII)"] --> Quorum{"witnessQuorum >= 2\n(creds: trust_score + domain_badge)"}
        Quorum -->|Attested| Release["claims / escrow Release"]
    end
```

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"tokens"` | `` `asset_pool` ``, `` `tangible_floor` ``, `` `priority_window` `` | RWA pool registry; enforces `tangibleRatioBps >= 5100` (51% physical backing, paired with `token-swap` & `nft`) and 24h co-owner pre-emption (`priorityWindowSec`). |
| `"lease"` | `` `lease` ``, `` `equity_lease` ``, `` `charity_sink` `` | Fixed usufruct leases and progressive buyouts; reimburses proven direct damage and routes 100% of punitive surcharges to `charitySinkAccount` (`"charity"`). |
| `"staged-tx"` | `` `evidence_gate` ``, `` `asnaf_gate` ``, `` `remittance` `` | Tenant-isolated 2-witness SHA-256 evidence attestations (`witnessQuorum >= 2`, `conflict_set` recusal) and zero-PII humanitarian remittance gates (`trust_score >= 8000`). |
| `"evals"` | `` `evals` `` | Tenant-isolated Schulze Condorcet pairwise ranking strictly over 32-byte artifact digests (items, dishes, claims, grants—people are never ranked). |
| `"claims"` | `` `claim_council` `` | Tenant-isolated *k*-of-*n* peer triage over evidence digests emitting pull-based `TriageReceipt`s with recusal and conservative amount caps. |
| `"riskpool"` | `` `risk_pool` `` | Member-owned mutual loss-sharing pool funded by the 4% commercial split with epoch surplus distribution (`distributeSurplus`). |
| `"payrails"` | `` `payrails` ``, `` `zakat_tamlik` ``, `` `sadaqah_tip` `` | 0-key settlement intents for Bitcoin Taproot, EVM Safe, Solana Squads, and Stripe Connect (`COMMERCIAL_93_4_3`, `ZAKAT_TAMLIK_100` with `protocolFeeDeduction === 0`, optional `sadaqahTipAmount`). |
| `"netting"` | `` `netting` ``, `` `liquidity_bridge` ``, `` `fx_bridge` `` | On-chain bilateral invoice set-off (`executeBilateralNetting`), reputation/collateral credit limits, and non-custodial bridge liquidity desk discovery. |
| `"yields"` | `` `principal_lock` `` | Continuous yield streams and cooperative yield stabilization vaults. |
| `"auth-delg"` | `` `principal_lock` `` | Account-level principal preservation policies (`setEndowmentPolicy`) and scoped WebAuthn P-256 passkey management. |
| `"creds"` | `` `trust_score` ``, `` `domain_badge` ``, `` `precision_score` `` | Non-transferable (soulbound) reliability scores, domain specialization badges, verification precision scores (`0–10000` bps), and anti-Sybil onboarding quotas. |
| `"waqf"` | `` `waqf` `` | Corpus-locked perpetual endowments with donor *shurut* period caps, quorum/auditor yield attestation, and 2-of-3 board key recovery. |
| `"escrow"` | `` `escrow` `` | Scholar-attested template pinning, zero-plaintext B2B commitment hashes, milestone escrow, dispute freeze, and 2-of-3 *Tahkim* arbitration. |
| `"branding"` | Dual-Locale Engine | Presentation-only dictionary translating 26 canonical keys between `"institutional"` and `"muamalat"` labels (mapped to `"groups"` for `` `group` `` and `` `circle` `` governance). |
| `"groups"` | Governance & Deliberation | Fractal concentric Groups (`MAX_CONCENTRIC_DEPTH = 8`) and bounded multi-call 3–7 peer Circles (`group` / `circle`), scoped `auth-dyn` policies, evidence-gated recall (`>= 2`), and opt-in *Shura* delegation. |

> **Dual-Locale Presentation (`branding`):** Service slugs and action ABIs remain neutral and permanent across all deployments. Applications targeting *Fiqh al-Mu‘amalat* and AAOIFI standards can switch UI labels via `locale: "muamalat"`—see [compliance.md](compliance.md) for formal jurisprudence mappings and [spec/protocol-manifest.json](spec/protocol-manifest.json) for the machine-readable manifest.

---

## Non-Custodial Security & Regulatory Design Profile

- **No native speculative token:** Bandwidth and compute use `cpu-limit` resource quotas rather than a volatile gas or governance coin.
- **Soulbound credentials:** Reliability (`trust_score`), specialization (`domain_badge`), and accuracy (`precision_score`) records are non-transferable and bound to account keys.
- **Zero-key settlement (`payrails`):** Software nodes validate rules and emit deterministic multi-party settlement payloads executed directly via client-side multisig (Taproot Miniscript, EVM Safe, Solana Squads) or Stripe Connect destination charges; operators hold zero private keys to user funds.

*Not legal advice:* These properties are software design targets intended to align with non-custodial pure-software exemptions (such as NYDFS `23 NYCRR § 200.2(q)`) and non-commercial P2P remittance attestations; regulatory classification depends on deployment jurisdiction and operator conduct.

---

## Trade-offs

| If your primary workload is… | Prefer… | Rationale |
| :--- | :--- | :--- |
| **Maximum single-node mutable throughput** (e.g., MMO state or physics without BFT or Merkle proofs) | **SpacetimeDB** | Keeps tables in RAM with pipelined WAL and skips per-block Merkle sealing and BFT consensus. |
| **Ad-hoc SQL analytics, OLAP joins, or multi-TB BI** | **PostgreSQL / DuckDB** | Muabase exposes ordered trie tables via GraphQL and `#[view]` endpoints rather than a relational SQL planner. |
| **Permissionless global DeFi & AMM composability** | **Ethereum / EVM L2s** | Muabase has no native speculative token and targets non-custodial commercial, cooperative, and institutional workflows. |
| **Embedded Wasm + consensus invariants + offline Merkle proofs + on-chain UIs** | **Muabase** | Combines local memory-mapped storage speed (`bench/README.md`), `sites` subdomain hosting, and progressive `standalone` → `anchor` → `bft` trust. |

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

Muabase provides a zero-dependency **Agent Experience (AX)** layer across Claude Code, Cursor, OpenAI Codex, Antigravity, VS Code, and Windsurf:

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
