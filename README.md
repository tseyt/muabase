<div align="center">
  <h1>Muabase</h1>
  <p><strong>Verifiable Backend &mdash; Server, DB &amp; Consensus in One</strong></p>
  <p>
    <em>Zero Plumbing &bull; In-Memory Speed, Consensus Truth &bull; Built for Non-Extractive Apps Users Can Trust and Own</em>
  </p>
  <p>
    &bull;
    <a href="#overview">Overview</a> &bull;
    <a href="#when-not-to-use-muabase">Trade-offs</a> &bull;
    <a href="bench/README.md">Benchmarks</a> &bull;
    <a href="#core-capabilities-matrix">Capabilities Matrix</a> &bull;
    <a href="#hardcoded-commercial-invariants">Commercial Invariants</a> &bull;
    <a href="#institutional-architecture">Core Architecture</a> &bull;
    <a href="#regulatory-safe-harbor">Regulatory Design Profile</a> &bull;
    <a href="compliance.md">Ethical & Shariah Compliance</a> &bull;
    <a href="#quickstarts">Quickstart &amp; Apps</a> &bull;
    <a href="#build-from-source">Build & Run</a> &bull;
  </p>
</div>

---

## Overview

**Muabase** is a verifiable, real-time backend that fuses an application runtime, memory-mapped database (`Triedent` / `muabase_db`), and Byzantine fault-tolerant (BFT) consensus into a single process. It targets applications that want the operational simplicity of an embedded-logic database without giving up cryptographic state verification or consensus-enforced invariants.

By executing deterministic WebAssembly services directly over memory-mapped Trie storage, Muabase combines low-latency local storage reads and reactive table subscriptions with `3f + 1` BFT consensus, canonical SHA-256 Merkle state proofs (`muabase.dwal_merkle.v1`), and hardcoded fair-exchange invariants. Violations of commercial invariants fail state transition validation rather than relying solely on off-chain policy. (See [bench/README.md](bench/README.md) for reproducible storage & Merkle benchmarks and scope boundaries, and [compliance.md](compliance.md) for classical Islamic jurisprudence specifications.)

### Architectural Motivation: Multi-Tier Web2 vs. Smart-Contract Stacks

Teams building high-trust marketplaces, peer-to-peer rentals, auditable rankings, or multi-party financial workflows typically choose between two architectural extremes:

1. **Multi-Tier Centralized Stacks:** Combining an application server, ORM, relational database, cache, and real-time sync layer introduces server-to-DB round trips, operational overhead, and custodial/counterparty trust assumptions (where fee splits, ranking algorithms, and dispute resolution remain opaque to users).
2. **General-Purpose Smart-Contract Chains:** Public L1/L2 networks provide verifiable execution, but typically incur multi-second finality, external indexing infrastructure (subgraphs), volatile gas markets, and native speculative tokens.

### The Muabase Approach: Embedded Wasm + Verifiable State & Frontends

Muabase executes application logic directly inside `psinode` over memory-mapped Trie storage, exposing GraphQL queries, reactive Server-Sent Events (`useMuabaseTable`), and offline-verifiable Merkle proofs (`POST /native/proof/state`) directly to clients—either served from consensus state via the built-in [`sites`](doc/src/default-apps/sites.md) service or connected externally (Next.js, Vite, React Native, or autonomous agents) via `@muabase/headless-sdk` without an intermediate application server.

Instead of single-vertical templates, Muabase ships **composable canonical primitives** enforced at state transitions:
- **Verifiable On-Chain Frontends (`sites`):** Host static UI bundles (`HTML`/`JS`/`CSS`/`.wasm`) directly in consensus state on per-account subdomains (`<account>.<root>`) with content-hashed `ETag`s, a strict default Content-Security-Policy (`script-src 'self'`, blocking inline scripts, `eval`, and third-party CDNs), and a `supervisor.{{root}}` signing isolation boundary. This removes centralized CDN/Vercel frontend supply-chain tampering. *(Trust boundary: browsers hitting a remote public gateway still rely on TLS/DNS to that gateway unless running a local `psinode` or verifying served asset hashes against an anchored `muabase.dwal_merkle.v1` state root.)*
- **93% Creator & Owner Take-Home (`lease`, `mutual_shield`):** Deterministic 93% owner / 4% mutual protection reserve / 3% SaaS operator split enforced on-chain.
- **Dual-Witness Attestations & Disputes (`evidence_gate`):** Requires 2-witness quorums—co-signed by soulbound domain credentials (`domain_badge`) and reliability scores (`trust_score`)—to verify cryptographic photo or receipt hashes before attestations or payouts clear.
- **Deterministic Rankings (`evals`):** Ranks restaurants, bounties, and claims with deterministic Schulze Condorcet pairwise tournaments executed in WebAssembly (people are never ranked).
- **Non-Custodial Payouts (`external_vault`):** Operators hold **0 keys** to user funds. Settlement intents execute via client-side multisig (Bitcoin Taproot Miniscript, EVM Safe, Solana Squads) or Stripe Connect destination splits.
- **Non-Profiteering Late Deterrence (`charity_sink`):** Proven direct costs reimburse the injured party, while 100% of punitive late or cancellation surcharges route to a designated public charity sink account (`"charity"`).
- **Real-Asset Backing Floor (`tangible_floor` >= 51%):** Secondary trading of real-world asset shares at non-par automatically halts if tangible physical backing drops below 51%.
- **Immutable Endowment Locks (`principal_lock`):** Principal accounts reject outward consumption transfers at consensus—keeping the corpus invested while yield flows to beneficiaries.

---

<a name="when-not-to-use-muabase"></a>
## When NOT to Use Muabase (Architectural Trade-offs)

Muabase optimizes for **verifiable, multi-party state transitions with consensus-enforced invariants**. It is intentionally not the right tool for every workload:

| If your primary requirement is… | Prefer… | Why |
| :--- | :--- | :--- |
| **Maximum single-node mutable throughput** (e.g. MMO game state, real-time physics, 250k+ end-to-end TPS without BFT or state proofs) | **SpacetimeDB** | SpacetimeDB keeps tables in RAM with pipelined WAL and skips BFT consensus and Merkle state-root hashing. See [bench/README.md](bench/README.md) for scope and numbers. |
| **Ad-hoc SQL, complex OLAP joins, or multi-TB BI ecosystems** | **PostgreSQL / DuckDB** | Muabase uses ordered KV/Trie tables exposed via GraphQL rather than a full SQL planner or relational extension ecosystem. |
| **Permissionless global DeFi liquidity & EVM composability** | **Ethereum / EVM L2s** | Muabase has no native speculative token and is designed for non-custodial commercial/institutional apps rather than permissionless AMM composability. |
| **Embedded Wasm-in-DB + BFT consensus + offline Merkle proofs + on-chain verifiable UIs + consensus-enforced invariants** | **Muabase** | Combines local Trie storage performance (`~187k–332k` buffered DWAL TPS, `21 µs` p50 Merkle proof generation, `57 µs` p50 offline verification on a 2-vCPU VM), subdomain-isolated on-chain [`sites`](doc/src/default-apps/sites.md) frontends, and `3f + 1` BFT finality. |

### Tiered Execution Modes (`psinode --mode`)

Start single-node with zero cluster ceremony and upgrade durability/verifiability by flag as trust requirements grow:

| Mode | Command Flag | Consensus / Durability | Verifiability | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Standalone** | `--mode standalone` *(default)* | Single-node DWAL (`127.0.0.1:8080`, auto-producer `"local"`), instant crash recovery | On-demand `/native/proof/state` | Local dev, single-merchant apps, prototyping |
| **Anchor** | `--mode anchor --anchor-interval 64` | Single-node DWAL + group-commit sync | Periodic `muabase.dwal_merkle.v1` Merkle checkpoints (`tools/checkpoint-anchor.mjs`) | Tamper-evident SaaS & auditable ledgers without 4-node ops |
| **BFT** | `--mode bft` | `3f + 1` Byzantine validator quorum (`validator_count >= 4`) | Per-block sealed Merkle root + external L1/L2 anchoring | Multi-party marketplaces, escrow, endowments, humanitarian corridors |

---

## Core Capabilities Matrix

| Capability | Canonical Key | Professional Primitive | Legacy Web2 / Web3 Stack | Muabase Native Advantage |
| :--- | :--- | :--- | :--- | :--- |
| **Execution & Verifiability** | `psinode` / `muabase_db` | **Verifiable, Real-Time Backend (Wasm-on-Trie)** | Multi-tier API + DB + indexer plumbing, or opaque centralized state | **Embedded Wasm-on-Trie execution** with built-in GraphQL, reactive SSE streams, and offline `muabase.dwal_merkle.v1` state proofs ([benchmarks](bench/README.md)). |
| **Verifiable Frontends** | `sites` | **Consensus-Hosted Subdomain UIs & Strict CSP** | Centralized Vercel/S3/CDN hosting (common Web3 frontend-hijack vector) | **On-chain static hosting (`sites`):** Per-account subdomains, content-hashed `ETag`s, strict baseline CSP (`script-src 'self'`), and `supervisor.{{root}}` signing isolation ([docs](doc/src/default-apps/sites.md)). |
| **P2P Rental Economics** | `lease` | **Fixed Lease / P2P Rental** | Platforms extract 20%–35% take-rate with opaque dispute processes | **93%+ Lender Payout:** Transparent on-chain fee split (93% asset owner, 4% mutual shield pool, 3% SaaS operator). |
| **Damage Protection** | `mutual_shield` | **Mutual Protection Reserve Pool** | High insurance markups, slow claim denials by centralized adjusters | **Member-Owned Mutual Pool:** User-contributed reserve pool with fast 3-peer evidence triage and annual underwriting surplus rebates. |
| **Dispute Resolution** | `claim_council` & `evidence_gate` | **Peer Triage Committee & Dual-Witness Gate** | Centralized claim adjusters, slow black-box ticket systems | **3-Peer Rapid Triage:** 2-witness quorum verifies cryptographic photo/receipt hashes before instant reserve disbursement. |
| **Asset Co-Ownership** | `asset_pool` & `priority_window` | **RWA Series LLC & Co-Owner Pre-emption** | Expensive legal SPVs, fragmented entities, investor dilution | **Fractional Co-Buying (`Tokens` + `Nft`):** Automated pro-rata rental yield distribution and 24h Right of First Refusal window. |
| **Secondary Parity Floor** | `tangible_floor` | **Tangible Asset Backing Ratio (>= 51%)** | Naked debt speculation, unbacked tokens, discounted debt dumping | **Par-Value Trading Floor:** Secondary market trading halted if tangible physical backing drops below 51%, barring predatory debt trading. |
| **Objective Curation & Ranking** | `evals` | **Objective Bounty & Claim Ranking** | Black-box algorithms, pay-to-play sponsored rankings, popularity contests | **Condorcet Tournaments:** Un-gameable pairwise ranking in Wasm. People are never ranked; only verified work, restaurants, and claims are evaluated. |
| **Custodial & Regulatory Risk** | `external_vault` | **Non-Custodial Multi-Chain Vault & Splits** | Centralized hot wallets, platform custody of user funds | **100% Non-Custodial:** Native Bitcoin Taproot Miniscript, EVM Safe, and Stripe Connect multiparty direct splits. Operators hold **0 keys**. Safe harbor under NYDFS BitLicense `23 NYCRR § 200.2(q)`. |
| **Sybil Resistance & Identity** | `trust_score` & `domain_badge` | **Reliability Score & Domain Competence Credential** | Tradable speculative tokens, plutocratic voting, bot review farms | **Cryptographic Proof-of-Trust:** Soulbound, non-transferable reputation records tied to cryptographic keys. Zero native speculative token. |
| **B2B Clearing & Credit** | `netting` & `liquidity_bridge` | **Multilateral Invoice Netting & Liquidity Bridge** | Fragmented banking rails, predatory factoring fees (2-5% per invoice) | **Automated Zero-Fee Netting:** Algorithmic debt cancellation and earned-trust liquidity routing without intermediate bank debt. |
| **Endowment & Capital Preservation** | `principal_lock` | **Trust Principal Preservation Lock** | Fragile corporate bylaws, risk of managerial principal drawdown | **Mathematical Capital Preservation:** Outward capital transfers from principal accounts are rejected at state transition; only productive yield flows. |
| **Late Penalty Ethics** | `charity_sink` | **Public Endowment Charity Sink** | Platforms and lenders profit from predatory late fees and borrower distress | **Zero-Penalty Profiteering:** Actual direct losses reimbursed to injured party; 100% of punitive deterrences hard-routed to a community charity sink vault. |

---

## Hardcoded Commercial Invariants

Muabase embeds strict commercial ethics and non-extractive rules directly into state transition logic:

```mermaid
flowchart TD
    subgraph Rental_or_Lease ["Lease Execution (lease)"]
        Lessee["Lessee / Diner / Member"] -->|Gross Payment| LeaseEngine["packages/user/LeaseEngine"]
        LeaseEngine -->|93% Pro-Rata Yield| Owners["Asset Co-Owners / Tastemaker (Tokens / pod)"]
        LeaseEngine -->|4% Mutual Reserve Contribution| Shield["MutualShield (Reserve Pool / mutual_shield)"]
        LeaseEngine -->|3% Platform Fee| Infra["Node Operator SaaS"]
    end

    subgraph Late_Return_Detriment ["Ethical Deterrence Routing (charity_sink)"]
        LateReturn["Late Return / Cancellation"] --> LeaseEngine
        LeaseEngine -->|Actual Direct Damage / Prep Cost| Reimbursement["Lessor / Chef Restitution"]
        LeaseEngine -->|100% Punitive Late Surcharge| CharitySink["Charity Sink Vault (charity_sink)"]
    end

    subgraph Evidentiary_Gate ["Dual-Witness Evidentiary Gate (evidence_gate)"]
        Evidence["Photo / Receipt Proof Hash (H(M))"] --> Quorum{"Witness Quorum >= 2\n(trust_score + domain_badge)"}
        Quorum -->|Valid Evidence Attestation| ClaimCouncil["ClaimCouncil / evals"]
        ClaimCouncil -->|Approved Claim| Payout["Instant MutualShield Disbursement"]
    end
```

1. **Non-Profiteering Late-Fee Routing (`charity_sink` / Public Endowment Charity Sink):** Creditors, lenders, lessors, and booking platforms can never profit from time-value late penalties or guest distress. In `LeaseEngine` and `TokenStream`, punitive late deterrences are mathematically hard-routed to a designated `charity_sink` public endowment vault (Wasm: `charity_sink_account`).
2. **Elimination of Subjective People-Ranking (`evals` / Objective Bounty & Claim Ranking):** `Fractals`, `FractalCore`, and `FractalTester` are deprecated from the active build. Humans are never subjected to popularity contests or vanity follower algorithms. `evals`, `Guilds`, and `Subgroups` exclusively rank objective, verified work items (`ClaimId`, `BountyId`, `RestaurantRankBallot`, `DealProposalId`) via Wasm-native Schulze Condorcet tournaments.
3. **Dual-Witness Evidentiary Gate (`evidence_gate` / Dual-Witness Gate):** Prior to entering dispute triage or releasing escrow in `StagedTx`, at least 2 qualified witnesses (`witness_quorum >= 2`) holding verified `trust_score` (Reliability Score) and `domain_badge` (Domain Competence Credential) credentials must co-sign the Ricardian evidence digest.
4. **Tangible Asset Floor (`tangible_floor` / Tangible Asset Backing Ratio >= 51%):** Secondary market trading of real-world asset (RWA) tokens above or below par value is strictly gated in `TokenSwap`. When tangible physical asset backing falls below 51% (`tangible_ratio_bps < 5100`), secondary trading at non-par is halted to prevent naked debt speculation and predatory debt discounting.
5. **Right of First Refusal (`priority_window` / Co-Owner Pre-emption Window):** When fractional co-owners list an asset share for sale, existing co-owners enjoy an automated exclusive pre-emption window (`priority_window_sec`, default 86,400s / 24h) before units can be purchased by outside investors.
6. **Immutable Endowment Guard (`principal_lock` / Trust Principal Preservation Lock):** Accounts tagged as trust principal reject outward capital consumption transfers via `principal_lock` (`EndowmentGuard`); principal is locked to productive investments, while 100% of generated yield flows into a dedicated distributable account.
7. **Multilateral Invoice Netting & Earned-Trust Routing (`netting` & `liquidity_bridge` / Multilateral Invoice Netting & Liquidity Bridge):** Bilateral and cyclic multi-party B2B invoices are algorithmically netted without cash transfers, while trade credit routes across verified trust graphs without debt monetization.
8. **Zero-Custody Trustee Escrow (`external_vault` / Non-Custodial Multi-Chain Splits):** Protocol maintaining entities hold zero custody over fiat or digital assets. Escrow and payments resolve via client-side multisig (Bitcoin Taproot Miniscript, EVM Safe, Solana Squads) or automated Stripe Connect destination splits, qualifying under the NYDFS BitLicense pure software safe harbor (`23 NYCRR § 200.2(q)`).

---

<a name="institutional-architecture"></a>
## Institutional Architecture & Dual-Locale Engine

Muabase equips developers with a set of universal canonical primitives implemented directly as WebAssembly services. The system features an on-chain locale engine in `packages/user/Branding` so interfaces and developer tools can present user-facing labels tailored to institutional requirements.

> [!NOTE]
> **Developer & AI Agent Guidance:**  
> In TypeScript and client-side code, always interact via the canonical 1:1 SDK services (`client.tokens`, `client.lease`, `client.stagedTx`, `client.evals`, `client.claims`, `client.takaful`, `client.extVault`, `client.netting`, `client.yields`, `client.creds`, `client.waqf`, `client.escrow`, `client.branding`) or the corresponding canonical Wasm service slugs (`"tokens"`, `"lease"`, `"staged-tx"`, `"evals"`, `"claims"`, `"takaful"`, `"ext-vault"`, `"netting"`, `"yields"`, `"auth-delg"`, `"creds"`, `"waqf"`, `"escrow"`, `"branding"`). Plural slugs denote countable resource collections; singular slugs denote uncountable protocols/subsystems. See [`llms.txt`](llms.txt) and [`AGENTS.md`](AGENTS.md) for machine-readable context.
>
> For organizations requiring classical Islamic jurisprudence compliance (*Fiqh al-Mu‘amalat*), AAOIFI standard alignment, or Arabic localized terminology (`locale: "muamalat"`), see **[compliance.md](compliance.md)**.

| Canonical Key (`key`) | Institutional Primitive (`"institutional"`) | Description | Underlying Wasm Service |
| :--- | :--- | :--- | :--- |
| `asset_pool` | RWA Asset Series / Series LLC | Fractional co-ownership of real physical assets with shared revenue and liability. | `"tokens"` |
| `lease` | Fixed Lease / P2P Rental | Separation of permanent asset ownership from temporary right-of-use. | `"lease"` |
| `equity_lease` | Progressive Lease-to-Own / Equity Lease | Gradual transfer of fractional asset equity alongside decreasing rental installments. | `"lease"` |
| `mutual_shield` | Mutual Protection Reserve Pool | Member-owned protection reserve based on mutual risk sharing with pro-rata surplus returns. | `"takaful"` / `"yields"` |
| `claim_council` | Peer Triage Committee | Impartial dispute arbitration by qualified, reliable peers based on verifiable evidence. | `"claims"` |
| `evals` | Objective Bounty & Claim Ranking | Performance-based compensation for verified deliverables, ranked via Condorcet criteria. | `"evals"` |
| `principal_lock` | Trust Principal Preservation Lock | Strict preservation of principal corpus while allowing only productive yield to flow. | `"auth-delg"` / `"waqf"` |
| `priority_window` | Co-Owner Right of First Refusal | Mandatory exclusive pre-emption window for existing fractional co-owners before external offering. | `"tokens"` / `"token-swap"` |
| `charity_sink` | Public Endowment Charity Sink | Absolute non-profiteering rule: punitive late fees are routed to charitable public utility. | `"lease"` |
| `netting` | Multilateral Invoice Netting | Algorithmic debt set-off between reciprocal trading partners extinguishing obligations without cash transfers. | `"netting"` |
| `liquidity_bridge` | Earned-Respect Liquidity Bridge | Debt novation and liquidity assignment backed by commercial reputation and collateral. | `"netting"` |
| `trust_score` | Reliability & Audit Score | Non-transferable track record of probity, contract fulfillment, and truthful witness testimony. | `"creds"` |
| `domain_badge` | Domain Competence Credential | Soulbound domain capability verification (e.g. humanitarian verifier, master appraiser). | `"creds"` |
| `precision_score` | Domain Precision & Verification Score | Soulbound domain-specific verification accuracy record required alongside `trust_score` for accredited verifiers. | `"creds"` |
| `tangible_floor` | Tangible Asset Backing Ratio (>= 51%) | Mathematical floor enforcing >= 51% tangible physical asset/lease backing to bar naked debt trading. | `"tokens"` / `"nft"` |
| `evidence_gate` | Dual-Witness Evidentiary Gate | 2-witness quorum verification of physical evidence digests prior to escrow release. | `"staged-tx"` |
| `external_vault` | Non-Custodial Multi-Chain Splits | 0-key client-side execution on Stripe Connect, EVM Safe, and Bitcoin Taproot Miniscript. | `"ext-vault"` |
| `pod` | Cooperative Pod & Review Circle | Autonomous 5-7 peer governance pods operating consensus without centralized managerial capture. | `"guilds"` / `"subgroups"` |
| `zakat_tamlik` | Zero-Fee Direct Principal Vault (100% Beneficiary Delivery) | 100% *tamlik* principal delivery (`ZAKAT_TAMLIK_100`) with zero protocol/FX fee deduction from Zakat principal; optional separate `sadaqah_tip`. | `"ext-vault"` |
| `asnaf_gate` | Zero-PII Dual-Witness Beneficiary Eligibility Gate | Salted 32-byte SHA-256 beneficiary commitments attested by `witness_quorum >= 2` `"humanitarian-verifier"` credentials (`trust_score >= 8000`). | `"staged-tx"` |
| `fx_bridge` | Licensed Non-Custodial Bridge Liquidity Desk | Licensed bridge-country liquidity providers publishing non-custodial Safe/Taproot settlement addresses and live FX spreads. | `"netting"` |
| `sadaqah_tip` | Optional Donor Infrastructure & FX Subsidy Split | Separate voluntary donor gratuity funding node ops, gas, and FX spreads so Zakat principal stays 100% intact. | `"ext-vault"` |
| `remittance` | Non-Commercial P2P Personal Remittance Attestation | Ricardian digest attesting non-commercial P2P personal remittance to verified non-SDN individuals (OFAC GL 6). | `"staged-tx"` |
| `waqf_treasury` | Programmable *Waqf* & Masjid Treasury OS | Rule-locked endowment corpus preservation, *shurut* disbursement caps, 2-of-3 board quorum, and key recovery. | `"waqf"` |
| `escrow` | Commercial *Muamalat* + *Tahkim* Arbitration | Scholar-attested *Istisna'* / *Mudarabah* milestone escrow, dispute freeze, and 2-of-3 arbitrator rulings. | `"escrow"` |

---

<a name="regulatory-safe-harbor"></a>
## Regulatory Design Profile (Non-Custodial Architecture)

> [!NOTE]
> **Not Legal Advice:** The architectural properties below describe Muabase’s non-custodial software design targets (including alignment with the NYDFS BitLicense pure software exemption, `23 NYCRR § 200.2(q)`, and US federal non-custodial software guidance). Legal classification depends on deployment jurisdiction and operator conduct; operators must obtain independent legal counsel.

1. **Zero Native Speculative Utility Token:** The protocol has no native volatile gas or governance token. Transaction bandwidth and storage are managed directly via CPU time accounting and bonded capacity without secondary market speculation.
2. **Soulbound Non-Transferable Credentials:** Reputation scores (`trust_score`) and verification credentials (`domain_badge`) are strictly soulbound to account keys and cannot be transferred, sold, or borrowed.
3. **100% Non-Custodial Multi-Chain Signatures:** The core protocol never takes custody of fiat or digital currencies. All payments resolve either via client-side multi-party crypto primitives (Bitcoin Taproot Miniscript, EVM Safe, Solana Squads) or through direct enterprise payment splits (Stripe Connect multi-party webhooks). Software developers and infrastructure nodes hold **zero keys** to user capital.

---

<a name="quickstarts"></a>
<a name="headless-commerce-quickstart"></a>
<a name="reference-guides"></a>
## Quickstart & Choose Your App

Connect any React, Next.js, Vite, or React Native frontend directly to a local or hosted `psinode` with zero backend plumbing:

```bash
npm install @muabase/headless-sdk
```

```typescript
import { createMuabaseClient } from "@muabase/headless-sdk";

const client = createMuabaseClient({
  endpoint: "https://my-node.muabase.org",
  locale: "institutional", // or "muamalat" (see compliance.md)
});
```

For custom Rust Wasm services, tables are **private by default** (`#[table(..., public)]` to opt in) with caller-scoped `#[view]` reads and strict TypeScript client generation (`Cents`, `Bps`, `Hex32`):

```bash
node tools/muabase-cli/bin/muabase.mjs gen ./service.abi.json --out ./src/generated
```

Pick a reference implementation below—every app pairs a composable Wasm service architecture with a step-by-step quickstart guide:

<a name="choose-your-non-institutional-app"></a>
### Non-Institutional Apps (Consumer, P2P & Cooperative)

| Reference Implementation | Primary Users | Core Services | Key Guarantees | Quickstart |
| :--- | :--- | :--- | :--- | :--- |
| **P2P Rental Marketplace** (*Fashion Guild / Pickle Competitor*) | Asset Owners, Borrowers, Peer Arbitrators | `lease`, `takaful`, `claims`, `staged-tx`, `ext-vault` | 93% owner / 4% mutual shield / 3% SaaS split, 3-peer triage, `>= 2` witness gate, 24h co-owner ROFR, `charity_sink` (`"charity"`) | **[P2P Rental Quickstart](packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md)** |
| **Social Restaurant Ranking & Tastemaker App** (*Beli Competitor*) | Diners, Critics, Tastemakers, Supper Club Hosts | `evals`, `staged-tx`, `creds`, `ext-vault`, `lease` | 93% tastemaker payout, cryptographic receipt proof-of-visit, Wasm Condorcet ranking, non-custodial supper club splits, food rescue `charity_sink` | **[Restaurant Ranking Quickstart](packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md)** |
| **Real Estate & Solar Cooperative** (*MizanVest*) | Co-op Members, Property Managers, Investors | `tokens`, `yields`, `auth-delg`, `token-swap` | 100% tangible backing (`tangible_floor >= 5100`), Yield Stabilization Reserve (8–12% smoothing), 24h ROFR, `principal_lock`, zero-gas UX | **[MizanVest Quickstart](packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md)** |
| **Positive-Sum Ethical Forecasting** (*Irfan.Markets*) | Forecasters, Analysts, Oracles | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | 100% principal protection (`principal_lock`), yield-funded *Ju‘alah* bounties, time-weighted shares, `>= 2` witness resolution, zero-house `charity_sink` | **[Irfan.Markets Quickstart](packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md)** |

<a name="choose-your-institutional-app"></a>
### Institutional Apps (Humanitarian, Endowment & B2B Arbitration)

| Reference Implementation | Primary Users | Core Services | Key Guarantees | Quickstart |
| :--- | :--- | :--- | :--- | :--- |
| **Verifiable Humanitarian & Zakat Corridor** (*QırımBridge / Ummah Rails*) | Donors, Diaspora Relief, Bridge Desks, Verifiers | `creds`, `staged-tx`, `netting`, `ext-vault` | 100% *Tamlik* zero-fee principal (`ZAKAT_TAMLIK_100`), zero-PII selective disclosure, `>= 2` accredited witnesses, offline `dwal_merkle` receipt proof | **[Humanitarian Corridor Quickstart](doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md)** |
| **Programmable *Waqf* & Masjid Treasury OS** | Endowment Founders, Masjid Boards, Treasurers, Auditors | `waqf`, `auth-delg`, `auth-dyn`, `auth-rcovr`, `staged-tx` | Immutable *Hifz Asl al-Waqf* corpus lock, *shurut* category + cap rules, 2-of-3 board quorum, public aggregate conservation, board-quorum key recovery | **[Waqf & Masjid Treasury Quickstart](doc/WAQF_MASJID_TREASURY_QUICKSTART.md)** |
| **Commercial Milestone Escrow + *Tahkim* Arbitration** | SMEs, Suppliers, Investors, Scholars, Arbitrators | `escrow`, `staged-tx`, `creds` | Scholar-attested *Istisna'* / *Mudarabah* template pinning, milestone escrow, zero-plaintext B2B terms, dispute freeze, 2-of-3 *Tahkim* binding award | **[Escrow & Tahkim Quickstart](doc/ESCROW_TAHKIM_QUICKSTART.md)** |

---

## AI Agent Tooling (MCP, CLI, Skills) & Muabase Studio

Muabase ships a zero-dependency **Agent Experience (AX)** layer so coding agents (Claude Code, Cursor, OpenAI Codex, Antigravity, VS Code, Windsurf) can scaffold, query, validate invariants, and verify Merkle proofs in one command:

```bash
# Scaffold a zero-middleware app (rental, dining, coop, humanitarian, waqf, blank)
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template rental --json

# Run diagnostics (Node, psinode RTT, MCP handshake, canonical catalog, agent configs)
node tools/muabase-cli/bin/muabase.mjs doctor --json

# Configure MCP server (12 tools) + 3 Agent Skills across all detected coding agents
node tools/muabase-cli/bin/muabase.mjs setup --target all --dry-run
```

- **MCP Server (`@muabase/mcp`)**: [`tools/muabase-mcp/bin/muabase-mcp.mjs`](tools/muabase-mcp/bin/muabase-mcp.mjs) (pre-configured in [`.mcp.json`](.mcp.json) and [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json)).
- **Agent Skills (`SKILL.md`)**: [`skills/muabase`](skills/muabase/SKILL.md), [`skills/muabase-studio`](skills/muabase-studio/SKILL.md), [`skills/muabase-humanitarian-waqf`](skills/muabase-humanitarian-waqf/SKILL.md).
- **Setup Guide**: [`doc/AGENT_SETUP.md`](doc/AGENT_SETUP.md) & [`AGENTS.md`](AGENTS.md).
- **Muabase Studio**: [`packages/user/Studio/ui`](packages/user/Studio/ui) — `⌘K` Command Palette, 12-table Triedent explorer with sorting/schema/CSV-JSON/Merkle proof inspector, live Wasm Action & GraphQL playground, commercial & `ZAKAT_TAMLIK_100` invariant simulators, Headless SDK generator, and Agents & MCP Hub (`/agents`).

---

## Repository Structure

```
├── .mcp.json & .claude-plugin/ # Auto-discovered MCP server & Claude Code plugin manifest
├── AGENTS.md & llms.txt        # Cross-agent instructions & canonical machine context
├── bench/                      # Reproducible storage & Merkle benchmarks vs SQLite WAL
├── skills/                     # Reusable Agent Skills (muabase, muabase-studio, muabase-humanitarian-waqf)
├── libraries/
│   └── muabase_db/             # C++ COW-ART, DWAL Merkle proofs, SAL & transactional storage
├── packages/
│   ├── system/
│   │   ├── StagedTx/           # Ricardian contracts & dual-witness evidentiary gating ("staged-tx")
│   │   ├── AuthDelegate/       # Endowment principal locks & permission routing ("auth-delg")
│   │   ├── Credentials/        # Soulbound reliability & domain competence credentials ("creds")
│   │   └── Producers/          # Consensus & Bitcoin/L2 state-root anchor checkpoints ("producers")
│   ├── user/
│   │   ├── Branding/           # Dual-locale terminology dictionary & network branding ("branding")
│   │   ├── Tokens/             # RWA series config, 51% tangible floor, investor caps ("tokens")
│   │   ├── Nft/                # Physical item tokenization & custody tracking ("nft")
│   │   ├── TokenSwap/          # Par-value debt protection & priority window order books ("token-swap")
│   │   ├── LeaseEngine/        # P2P rentals, progressive buyouts & charity sink ("lease")
│   │   ├── MutualShield/       # Mutual protection reserve pool with surplus rebates ("takaful")
│   │   ├── ClaimCouncil/       # 3-peer rapid damage triage ("claims")
│   │   ├── Evaluations/        # Objective Condorcet pairwise ranking & bounties ("evals")
│   │   ├── CreditClear/        # Multilateral B2B invoice netting & FX bridge desks ("netting")
│   │   ├── TokenStream/        # Continuous yield streams & stabilization vaults ("yields")
│   │   ├── ExternalVault/      # Non-custodial Taproot, EVM Safe, Stripe & Zakat splits ("ext-vault")
│   │   ├── WaqfTreasury/       # Programmable Waqf & Masjid Treasury OS ("waqf")
│   │   ├── Escrow/             # Scholar-attested Istisna'/Mudarabah escrow & Tahkim ("escrow")
│   │   ├── Studio/ui/          # Muabase Studio browser console
│   │   ├── Guilds/             # Cooperative merchant pods & investment committees ("guilds")
│   │   └── Subgroups/          # 5-7 peer review pods ("subgroups")
│   └── shared-ui/
│       └── headless-sdk/       # Reactive TypeScript SDK (@muabase/headless-sdk)
│           └── examples/       # Non-institutional quickstarts (Fashion Guild, Beli, MizanVest, Irfan.Markets)
├── tools/
│   ├── muabase-mcp/            # Zero-dependency MCP server (@muabase/mcp, 12 tools)
│   ├── muabase-cli/            # Zero-dependency JSON-first CLI (@muabase/cli)
│   ├── verify-merkle-proof.mjs # Offline muabase.dwal_merkle.v1 proof verifier
│   └── checkpoint-anchor.mjs   # Bitcoin OP_RETURN / EVM checkpoint anchoring CLI
├── compliance.md               # Ethical & Shariah compliance specification (Fiqh al-Mu'amalat)
├── doc/
│   ├── AGENT_SETUP.md                       # Multi-agent MCP + Skills setup & verification guide
│   ├── MUABASE_SPEC.md                      # Mathematical specification, formulas, & regulatory proofs
│   ├── HUMANITARIAN_CORRIDOR_QUICKSTART.md  # Non-custodial Zakat & humanitarian diaspora corridor guide
│   ├── WAQF_MASJID_TREASURY_QUICKSTART.md   # Programmable Waqf & Masjid Treasury OS guide
│   └── ESCROW_TAHKIM_QUICKSTART.md          # Commercial milestone escrow & Tahkim arbitration guide
└── rust/
    ├── muabase_institutional/  # Deterministic splits, double-entry ledger, Tahkim & privacy primitives
    └── psibase/                # Core memory-mapped Wasm state machine
```

---

<a name="build-from-source"></a>
## Run Locally (3-Command Workflow)

Start developing without compiling C++/Nix locally:

```bash
# 1. Scaffold a zero-middleware app (rental, dining, coop, humanitarian, waqf, blank)
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template rental

# 2. Boot local standalone psinode + Studio + hot-reload watcher (--dry-run validates offline)
node tools/muabase-cli/bin/muabase.mjs dev ./my-app --mode standalone --port 8080

# 3. Verify node health, MCP tools, and canonical invariants
node tools/muabase-cli/bin/muabase.mjs doctor --json
```

- **Prebuilt binaries & Docker:** Tagged releases publish `muabase-*-linux-x86_64.tar.gz` + `SHA256SUMS.txt` and `ghcr.io/tseyt/muabase-psinode` via [`.github/workflows/release-psinode.yml`](.github/workflows/release-psinode.yml) and [`Dockerfile.psinode`](Dockerfile.psinode).
- **Building from source (CMake / Nix / WASI):** See **[doc/BUILD_FROM_SOURCE.md](doc/BUILD_FROM_SOURCE.md)**.

---

## License

Muabase is released under the [MIT License](LICENSE).
