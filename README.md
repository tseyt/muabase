<div align="center">
  <h1>Muabase</h1>
  <p><strong>Verifiable, Real-Time Backend &mdash; Server, DB &amp; Consensus in One</strong></p>
  <p><em>Zero Plumbing &bull; In-Memory Speed, Consensus Truth &bull; Non-Extractive Apps Users Can Verify and Own</em></p>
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

**Muabase** fuses a deterministic WebAssembly runtime (`psibase`), memory-mapped persistent trie storage (`Triedent` + `libraries/muabase_db`), offline SHA-256 Merkle proofs (`muabase.dwal_merkle.v1`), and tiered consensus into a single node binary. Frontends connect directly to `psinode` via GraphQL, Server-Sent Events (`useMuabaseTable`), and signed actions—**zero plumbing**, with no intermediate app server, ORM, cache, or chain indexer.

```mermaid
flowchart LR
    Clients["Web &amp; Mobile Apps\n(@muabase/headless-sdk · IntentPreview · GraphQL · SSE)"] --> Node

    subgraph Node ["Single psinode Binary (Zero Plumbing)"]
        Wasm["15 Deterministic Wasm Services\n(Private-by-Default #[view] Gates + custody)"]
        Storage["Triedent / muabase_db\n(Memory-Mapped Trie + Offline Merkle Proofs)"]
        Sites["Consensus-Hosted Signing Consoles\n(sites · Strict CSP · Content-Hashed ETags)"]
        Trust["Progressive Trust\nstandalone &rarr; anchor (prod default) &rarr; 3f+1 bft"]
        Wasm <--> Storage
    end

    Node --> Rails["External Settlement &amp; Anchors\n(Stripe Connect · EVM Safe · Taproot · Solana Squads · L1 Checkpoints)"]
```

### Why Muabase

Deterministic, verifiable software is notoriously hard to build and expensive to operate. General-purpose blockchains impose multi-second finality, volatile gas tokens, external subgraphs, and multi-node clusters from day one; conventional multi-tier backends iterate faster, but trap settlement logic, audit trails, and custody controls inside brittle app servers, caches, and webhook pipelines that users have to trust blindly.

Muabase delivers **zero-plumbing, in-memory speed with consensus truth** so real-world apps get verifiable guarantees without the usual operational tax:

- **Zero plumbing &amp; fast determinism:** One node binary replaces your app server, ORM, cache, webhook glue, and chain indexer (`21.00 µs` p50 proof generation, `56.56 µs` p50 offline verification in `muabase_db` benchmarks; see [bench/README.md](bench/README.md)), using bounded resource quotas instead of a volatile gas token, `u128` fixed-point math, and 15 reusable Wasm primitives exposed directly to TypeScript.
- **Automate compliance &amp; accounting toil in code—not corporate promises:** Deterministic Wasm enforces capped commercial fee ceilings (`<= 500 bps` SaaS / `93/4/3` default), zero-fee `100%` pass-through disbursements, full-reserve segregated custody with live Merkle Proof of Solvency (`custody`), explicit pre-flight `IntentPreview` consequence receipts (`muabase.intent.v1` + `intent_hash`), dual-witness SHA-256 attestations, zero-PII commitments, zero people-ranking, and charity-sink penalty routing—eliminating fragile reconciliation plumbing so users never rely on operator goodwill.
- **Verifiable signing consoles &amp; transparent treasuries (`sites`):** Critical signing consoles and public-square treasury dashboards can be served directly from consensus state on per-account subdomains with content-hashed `ETag`s, strict default CSP (`script-src 'self'`), and `supervisor.{{root}}` signing isolation ([docs](doc/src/default-apps/sites.md)). *(Trust boundary: browsers connecting through a remote public gateway still rely on that gateway's TLS/DNS unless running a local `psinode` or verifying asset hashes against an anchored state root.)*
- **Progressive trust without rewrites:** Prototype locally on one node (`--mode standalone`), deploy auditable production ledgers with periodic Merkle checkpoints (`--mode anchor`, production default), or opt into `3f + 1` Byzantine consensus (`--mode bft`) by flag without changing application code.

> **Design philosophy &amp; thesis:** The architectural convictions behind Muabase's v2 design—*"Constrain the Machine, Free the Human"*, continuous prudential proof vs. paper licensing, and the *Fiqh al-Mu‘amalat* methodology—are documented separately in [OPINIONS.md](OPINIONS.md), [doc/REGULATORY_THESIS.md](doc/REGULATORY_THESIS.md), and [compliance.md](compliance.md).

---

## Trade-offs

Credible neutrality means naming exactly where existing stacks win—and showing clearly when switching to Muabase gives your app an unfair advantage:

| Stack | Where It Wins (Keep Using It) | Why Switch to Muabase |
| :--- | :--- | :--- |
| **Supabase / Firebase** | Managed 1-click cloud hosting and turnkey CRUD dashboards when an app has zero multi-party verification, custody, or fairness needs. | Compete head-to-head on real consumer & financial apps without middleware: **Auth** migrates existing Google/Apple/Supabase JWT users via `@muabase/headless-sdk/auth` into zero-PII synced WebAuthn P-256 passkeys (`auth-delg`) + gasless sponsorship (`creds`); **Media** keeps fast CDN blobs in Zone 3 anchored by SHA-256 Zone 1 digests; **Permissions** replace brittle SQL RLS with concentric `groups` Circles (`bindAuthPolicy`) and private-by-default `#[view]` gates; and **Trust** ships 15 Wasm primitives (`93/4/3` splits, Condorcet `evals`, full-reserve `custody`, `21 µs` Merkle proofs) with zero operator lock-in. |
| **SpacetimeDB** | Maximum raw single-node mutable throughput (e.g., MMO state or physics) where Merkle proofs and BFT consensus aren't needed. | Keep **in-memory / memory-mapped speed and zero-middleware DX**, while gaining offline SHA-256 Merkle proofs (`21 µs` p50), consensus-hosted signing consoles (`sites`), and progressive `standalone` → `anchor` → `bft` trust—so you never hit a wall when users, partners, or auditors demand cryptographic proof. |
| **Ethereum / EVM L2s · Solana** | Permissionless global DeFi, AMM liquidity, and token-incentivized public networks. | Get **consensus truth and deterministic state without the crypto tax**—no volatile gas tokens, no multi-second finality, no external indexers/subgraphs, no centralized CDN front-end hole, and no forced multi-node ops on day one. When you *do* need EVM, Solana, or Bitcoin rails, `payrails` settles directly to Safe, Squads, Taproot, or Stripe Connect. |
| **PostgreSQL / DuckDB** | Ad-hoc SQL analytics, complex relational OLAP joins, and multi-TB BI reporting. | Keep Postgres/DuckDB for offline BI, and put Muabase at the **transactional system of record** where deterministic state transitions, real-time GraphQL/SSE subscriptions, and offline-verifiable audit receipts matter more than ad-hoc SQL joins. |

> **Honest ops note vs. managed BaaS:** Unlike Supabase or Firebase, Muabase does not yet offer a 1-click managed cloud—running a live `psinode` currently means self-hosting a compiled binary or container ([doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md)). You can still test the entire CLI, codegen, and offline Merkle verifier in seconds on Node.js 20+ before deploying a node.

---

## Execution Modes

`psinode --mode` lets an application move from local prototyping to multi-validator consensus without rewriting service code:

| Mode | Flag | Durability & Consensus | Verifiability | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Anchor** *(default production)* | `--mode anchor --anchor-interval 64` | Single-node DWAL + periodic group-commit `fdatasync` | Periodic `muabase.dwal_merkle.v1` checkpoints (`tools/checkpoint-anchor.mjs`) | Auditable production ledgers without 4-node cluster ceremony |
| **Standalone** *(local dev)* | `--mode standalone` | Single-node DWAL (`127.0.0.1:8080`, producer `"local"`), crash recovery on restart | On-demand `/native/proof/state` | Local dev, single-operator prototypes |
| **BFT** *(adversarial opt-in)* | `--mode bft` | `3f + 1` Byzantine validator quorum (`validator_count >= 4`) + Joint Consensus | Per-block sealed Merkle root + external L1/L2 anchors | Multi-party adversarial markets, escrow, endowments, corridors |

See [bench/README.md](bench/README.md) for reproducible in-process `muabase_db` throughput, SSE fanout, and Merkle latency benchmarks across these sealing profiles.

---

## Quickstart

### Two Adoption Paths

1. **TypeScript-only path (no Rust required):** Compose the 15 built-in Wasm services directly from Next.js, Vite, or React Native using `@muabase/headless-sdk` and the zero-dependency CLI.
2. **Custom Wasm path:** Write custom Rust Wasm services with private-by-default tables (`#[table(..., public)]` to opt in), caller-scoped `#[view]` readers, and strict TypeScript client codegen (`muabase gen`).

All scaffolding, invariant checks, split math, evidence hashing, typed client generation, and MCP tools run immediately with **Node.js 20+** and zero external runtime dependencies:

```bash
# 1. Scaffold a zero-middleware app (rental, dining, coop, forecasting, humanitarian, waqf, escrow, amanah, blank)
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

### Migrating from Supabase / OAuth Apps

Existing Google, Apple, or Supabase Auth apps can onboard users onto Muabase without password resets or putting emails/raw OAuth `sub` IDs on-chain. `@muabase/headless-sdk/auth` verifies OIDC JWTs via WebCrypto (`RS256` / `ES256`), derives salted commitments, binds a scoped WebAuthn P-256 passkey in `auth-delg`, and seals private profile fields into an off-chain AES-256-GCM envelope:

```typescript
import { buildOAuthToPasskeyMigrationPlan } from "@muabase/headless-sdk/auth";

const plan = await buildOAuthToPasskeyMigrationPlan({
  provider: "supabase", // or "google" | "apple" | "oidc"
  idToken: supabaseSessionJwt,
  jwk: providerPublicJwk,
  validation: { expectedIssuer: "https://your-app.supabase.co/auth/v1", expectedAudience: "authenticated" },
  appSalt: process.env.MUABASE_OAUTH_SALT!,
  account: "alice",
  credentialId,
  rpId: "app.example.com",
  pubkeySpki,
  allowedServices: ["evals", "staged-tx", "groups", "lease"],
  recoveryAccount: "alice-guardian",
});

await client.authDelg.registerPasskey(plan.passkeyRegistration);
await client.creds.issueDomainBadge(plan.domainBadgeArgs);
```

See [blueprints/beli-competitor.md](blueprints/beli-competitor.md) for a full end-to-end walkthrough covering OAuth-to-passkey migration, 3-Zone photo commitments, `groups` permissions, and `evals` Condorcet rankings.

For custom Rust Wasm services, generate a `tsc --strict` client with branded integer units (`Cents`, `Bps`, `TokenUnits4`, `Hex32`):

```bash
node tools/muabase-cli/bin/muabase.mjs gen ./service.abi.json --out ./src/generated
```

---

## Protocol Services

Muabase composes **15 canonical Wasm service slugs** (`tokens`, `lease`, `staged-tx`, `evals`, `claims`, `riskpool`, `payrails`, `netting`, `yields`, `auth-delg`, `creds`, `waqf`, `escrow`, `custody`, `groups`), grouped below by architectural capability:

### Commerce & Settlement

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"payrails"` | `` `payrails` ``, `` `zakat_tamlik` ``, `` `sadaqah_tip` `` | 0-key settlement intents for Bitcoin Taproot, EVM Safe, Solana Squads, and Stripe Connect (`COMMERCIAL_93_4_3` governed `<= 500 bps` SaaS ceiling; `ZAKAT_TAMLIK_100` with `protocolFeeDeduction === 0`, verified *Qabd*, explicit `settlement_track` & `intent_hash`). |
| `"netting"` | `` `netting` ``, `` `liquidity_bridge` ``, `` `fx_bridge` `` | On-chain bilateral B2B invoice set-off (`executeBilateralNetting`), `amanah-custodian` / `clearing_audit_hash` credit limits, and non-custodial bridge liquidity desk discovery. |
| `"escrow"` | `` `escrow` `` | Scholar-attested (`shariah-reviewer`) template pinning, zero-plaintext B2B commitment hashes, `SELF_CUSTODY` (`tokens`) or `custody` (`ESCROW_ADL`) settlement, `intent_hash`, dispute freeze, and 2-of-3 *Tahkim* arbitration. |
| `"lease"` | `` `lease` ``, `` `equity_lease` ``, `` `charity_sink` `` | Fixed usufruct leases and progressive buyouts (`protocol_saas_fee_bps <= 500`, `intent_hash`); reimburses proven direct damage via bilateral consent or `claims::getTriageReceipt` and routes 100% of punitive surcharges to `charitySinkAccount` (`"charity"`). |

### Custody, Assets, Yield & Risk

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"custody"` | `` `amanah_custody` ``, `` `shura_cocustody` ``, `` `solvency_proof` ``, `` `tathir_purification` ``, `` `mirath_recovery` `` | Full-reserve 7-compartment custody (`WADIAH_DEPOSIT`, `ZAKAT_TRUST`, `WAQF_CORPUS`, `TAKAFUL_POOL`, `ESCROW_ADL`, `OPERATOR_OPS`, `CHARITY_SINK`), live CPA Merkle Proof of Solvency (`FROZEN_SHORTFALL`/`FROZEN_STALE` keep user exits open), *Taṭhīr* float purification to `"charity"`, and 2-of-3 *Shura*/*Mīrāth* recovery (`UNILATERAL_USER_EXIT`). |
| `"tokens"` | `` `asset_pool` ``, `` `tangible_floor` ``, `` `priority_window` `` | RWA / Series LLC pool registry; enforces `tangibleRatioBps >= 5100` with active `"rwa-appraiser"` attestation, optional `required_domain_badge`, and 24h co-owner pre-emption (`priorityWindowSec`). |
| `"yields"` | `` `principal_lock` `` | Continuous yield streams and cooperative yield stabilization vaults using deterministic `u128` fixed-point math (zero `f64`). |
| `"riskpool"` | `` `risk_pool` `` | Member-owned mutual loss-sharing pool funded by the 4% commercial split with `claims` `TriageReceipt` payouts and epoch surplus distribution (`distributeSurplus`). |
| `"waqf"` | `` `waqf` `` | Corpus-locked perpetual endowments with donor *shurut* period caps, explicit `intent_hash` & `include_proposer_approval`, quorum/`cpa-auditor` yield attestation, and 2-of-3 board key recovery. |

### Verification, Disputes & Ranking

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"staged-tx"` | `` `evidence_gate` ``, `` `asnaf_gate` ``, `` `remittance` ``, `` `intent_preview` `` | Tenant-isolated 2-witness SHA-256 evidence attestations (`witnessQuorum >= 2`, `conflict_set` recusal), explicit `proposeExplicit` / `intent_hash` proposals, and zero-PII humanitarian + *Qabd* verification (`confirmQabdReceipt`). |
| `"claims"` | `` `claim_council` `` | Tenant-isolated *k*-of-*n* peer triage over evidence digests emitting pull-based `TriageReceipt`s with voter recusal and conservative amount caps. |
| `"evals"` | `` `evals` `` | Tenant-isolated Schulze Condorcet pairwise ranking strictly over 32-byte artifact digests and off-chain tally receipt anchoring (people are never ranked). |

### Identity & Governance

| Wasm Slug | Canonical Keys | Core State-Transition Guarantees |
| :--- | :--- | :--- |
| `"creds"` | `` `domain_badge` `` | Circle-governed accredited domain competence badges (`humanitarian-verifier`, `cpa-auditor`, `shariah-reviewer`, `rwa-appraiser`, `amanah-custodian`), evidence-backed badge recall (`revokeDomainBadgeByRecall`), and anti-Sybil onboarding quotas (zero global numeric person-scoring). |
| `"groups"` | `` `group` ``, `` `circle` `` | Fractal concentric Groups (`MAX_CONCENTRIC_DEPTH = 8`) and bounded 3–7 peer Circles (`1–64`), scoped `auth-dyn` policies (`bindAuthPolicy`), evidence-gated recall (`>= 2`), and opt-in *Shura* delegation. |
| `"auth-delg"` | `` `principal_lock` `` | Account-level principal preservation policies (`setEndowmentPolicy` with `intent_hash`), timelocked scholar-attested target migration (`proposeTargetMigration`/`executeTargetMigration`), and scoped WebAuthn P-256 passkey management. |

> **Dual-Locale Presentation:** Service slugs and action ABIs remain neutral and permanent across all deployments. Off-chain dictionaries in `@muabase/headless-sdk` and [`spec/protocol-manifest.json`](spec/protocol-manifest.json) render 30 canonical keys in either `"institutional"` or `"muamalat"` (*Fiqh al-Mu‘amalat* / AAOIFI) prose—see [compliance.md](compliance.md) for formal jurisprudence mappings. (`packages/user/Branding` remains solely an upstream host-name utility for `Homepage`/`Supervisor`/`Sites`.)

---

## Security, Custody & Regulatory Design Profile

- **Zero Operator Keys in Open-Source Core:** Protocol authors hold **0 keys**, extract **0 rent**, and ship verification primitives with no native gas or speculative governance token.
- **Pluggable Custody & Continuous Solvency Proof:** Deployments declare `SELF_CUSTODY` (client-held keys), `SHURA_CO_CUSTODY` (2-of-3 User + Custodian + Guardian Circle with unilateral user exit and estate recovery), or `WADIAH_TRUST` (7 anti-commingling compartments + live CPA Merkle Proof of Solvency + automatic shortfall/stale freeze keeping user exits open + `100%` float purification to `"charity"`).
- **Zero PII on-chain & Badge-Only Governance:** State stores salted 32-byte SHA-256 commitments and attestation receipts; personal identity stays off-chain in selective-disclosure envelopes. People are never ranked numerically.
- **Explicit Pre-Flight Intent (`muabase.intent.v1`):** Consequential actions render a deterministic `IntentPreview` separating guaranteed system invariants from user choices and require an explicit caller-supplied `intent_hash` (`64-hex`).

*Not legal advice:* See [doc/REGULATORY_THESIS.md](doc/REGULATORY_THESIS.md) and [OPINIONS.md](OPINIONS.md) for the architectural and regulatory thesis; formal legal classification depends on deployment jurisdiction and operator conduct.

---

## Reference Blueprints

Every blueprint composes the same 15 Wasm services and `@muabase/headless-sdk`, tagged by capability in [`blueprints/manifest.json`](blueprints/manifest.json):

| Blueprint | Category | Core Services | Key Guarantees | Guide |
| :--- | :--- | :--- | :--- | :--- |
| **P2P Rental Marketplace** | `marketplace` | `tokens`, `lease`, `riskpool`, `claims`, `staged-tx`, `payrails` | `93/4/3` split (`<= 500 bps` SaaS), `>= 5100` bps floor, `rwa-appraiser`, 24h ROFR, 3-peer triage, `charity_sink` | [fashion-guild.md](blueprints/fashion-guild.md) |
| **Verified Dining & Pairwise Curation** | `curation` | `evals`, `staged-tx`, `creds`, `payrails`, `lease` | Receipt SHA-256 proof-of-visit, Wasm Condorcet venue ranking, supper club splits, `charity_sink` | [beli-competitor.md](blueprints/beli-competitor.md) |
| **Real Estate & Solar Cooperative** | `cooperative` | `tokens`, `yields`, `auth-delg`, `netting` | `100%` tangible backing (`>= 5100` bps), `u128` yield smoothing, 24h ROFR, `principal_lock`, bilateral netting | [mizanvest.md](blueprints/mizanvest.md) |
| **Principal-Protected Forecasting** | `forecasting` | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | `100%` `principal_lock`, yield-funded bounties (`createBountyPayoutSplit`), `>= 2` badge-only witness resolution | [irfan-markets.md](blueprints/irfan-markets.md) |
| **Zero-Fee Humanitarian Corridor** | `humanitarian` | `creds`, `staged-tx`, `netting`, `payrails` | `ZAKAT_TAMLIK_100` (`fee == 0`), verified delivery receipt (*Qabd*), zero-PII SHA-256 commitments, `>= 2` verifiers, offline Merkle proofs | [humanitarian-corridor.md](blueprints/humanitarian-corridor.md) |
| **Programmable Endowment Treasury OS** | `endowment` | `waqf`, `groups`, `auth-delg`, `staged-tx`, `evals`, `payrails`, `creds`, `custody` | Immutable corpus lock, period spending caps, 2-of-3 board quorum, `intent_hash`, strict-CSP `sites` Public Square UI | [waqf-masjid-treasury.md](blueprints/waqf-masjid-treasury.md) |
| **Milestone Escrow & 2-of-3 Arbitration** | `b2b-escrow` | `escrow`, `staged-tx`, `creds` | Accredited template pinning (`shariah-reviewer`), zero-plaintext B2B commitments, custody choice, 2-of-3 arbitration awards | [escrow-tahkim.md](blueprints/escrow-tahkim.md) |
| **Full-Reserve Custody & Co-Custody Co-Op** | `custody` | `custody`, `creds`, `groups`, `staged-tx`, `payrails`, `waqf` | 7-compartment full-reserve custody, live CPA Merkle solvency, float purification to `"charity"`, 2-of-3 recovery & unilateral exit | [amanah-cooperative.md](blueprints/amanah-cooperative.md) |

---

## Agent Tooling

AI coding agents are probabilistic—they excel at generating interfaces, integrations, and workflows rapidly, but probabilistic models cannot be the final arbiter of financial splits, custody segregation, or dispute outcomes. Muabase's deterministic Wasm runtime—enforcing dual-witness attestation, conflict-of-interest recusal, exact integer arithmetic, pre-flight `IntentPreview` verification, and offline Merkle proofs—acts as a hard validation boundary: agents iterate freely while the runtime rejects invalid transitions before state commits.

Muabase ships a zero-dependency **Agent Experience (AX)** layer across Claude Code, Cursor, OpenAI Codex, Antigravity, VS Code, and Windsurf (with [`llms.txt`](llms.txt), `--json` / `--dry-run` preflight checks, and strict TypeScript codegen):

```bash
# Configure MCP server (14 tools, 11 resources, 2 prompts) + 3 Agent Skills
node tools/muabase-cli/bin/muabase.mjs setup --target all --dry-run

# Or start the MCP stdio server directly
node tools/muabase-cli/bin/muabase.mjs mcp
```

- **MCP & Skills:** [`tools/muabase-mcp/bin/muabase-mcp.mjs`](tools/muabase-mcp/bin/muabase-mcp.mjs), [`.mcp.json`](.mcp.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`.agents/skills/`](.agents/skills/muabase/SKILL.md), and [`doc/AGENT_SETUP.md`](doc/AGENT_SETUP.md).
- **Muabase Studio (`packages/user/Studio/ui`):** Browser console featuring a `Cmd+K` palette, Triedent table explorer (`/tables`) with Merkle proof inspection, Actions & GraphQL playground (`/actions`), invariant simulators (`/invariants`), Headless SDK generator (`/sdk`), and Agents & MCP Hub (`/agents`).

---

## Repository Layout

```text
├── spec/protocol-manifest.json   # Single source of truth for 15 services, 30 locale keys & invariants
├── blueprints/                   # Capability-tagged manifest.json + 8 reference app guides
├── libraries/
│   ├── triedent/                 # Memory-mapped persistent trie (psibase core storage)
│   └── muabase_db/               # C++20 COW-ART, DWAL, Merkleizer & realtime fanout bus
├── packages/
│   ├── system/                   # Core services (StagedTx, AuthDelegate, Credentials, Producers, Sites...)
│   └── user/                     # Protocol services (Tokens, Lease, RiskPool, Claims, Evaluations, Netting,
│                                 # Yields, Payrails, Waqf, Escrow, Custody, Groups, Studio/ui)
├── rust/
│   ├── muabase_core/             # Shared ledger, custody, intent previews, dwal_merkle, Condorcet, Tahkim & privacy
│   ├── muabase_test/             # In-process rollback & #[view] test harness (no psinode boot needed)
│   └── psibase/                  # Rust Wasm service runtime & bindings
├── sdk/headless-sdk/             # Reactive TypeScript SDK (@muabase/headless-sdk)
├── tools/                        # Zero-dep CLI (@muabase/cli), MCP server (@muabase/mcp), proof/anchor CLIs & tests
├── bench/                        # Reproducible storage, SSE fanout & Merkle proof benchmarks
└── doc/                          # Specifications, Regulatory Thesis, mdBook source, agent setup & source build guides
```

## Documentation

| Document | Purpose |
| :--- | :--- |
| [OPINIONS.md](OPINIONS.md) | Architectural design convictions & *"Constrain the Machine, Free the Human"* thesis behind the v2 overhaul |
| [doc/REGULATORY_THESIS.md](doc/REGULATORY_THESIS.md) | Software-as-Free-Speech, toil automation & Continuous Prudential Proof vs. paper licensing |
| [doc/MUABASE_SPEC.md](doc/MUABASE_SPEC.md) | Normative protocol architecture, execution modes, formulas & custody/intent specs |
| [compliance.md](compliance.md) | *Fiqh al-Mu‘amalat* jurisprudence, AAOIFI citations & ethical verification checklist |
| [bench/README.md](bench/README.md) | Reproducible `muabase_db` vs. SQLite WAL benchmarks, SSE fanout & scope boundaries |
| [doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md) | Native `muabase_db` build and full `psinode` + Wasm compilation (Linux, Nix, macOS) |
| [doc/AGENT_SETUP.md](doc/AGENT_SETUP.md) | Multi-agent MCP + Skills installer and tool reference |
| [AGENTS.md](AGENTS.md) · [llms.txt](llms.txt) | Contributor/agent hard rules & machine context |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) | Local verification checks (`node --test tools/test-*.mjs`), coding conventions & vulnerability reporting |

---

## License

Muabase is released under the [MIT License](LICENSE).
