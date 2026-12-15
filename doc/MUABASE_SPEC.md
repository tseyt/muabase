# Muabase Architectural Specification: Protocols, Fiqh Invariants, & Headless Commerce

**Status:** Normative Specification & Technical Blueprint  
**Version:** 1.0.0-rc1  
**Target Runtime:** `psibase` / `Triedent` Memory-Mapped Wasm State Machine  
**Regulatory Design Target:** NYC BitLicense (`23 NYCRR § 200.2(q)`) Pure Software Exemption / US UCC Article 12 *(architectural design target; not legal advice)*

---

## 1. Executive Summary & Foundational Tenets

Muabase is a verifiable, real-time backend—unifying application server, memory-mapped database (`Triedent` / `muabase_db`), and Byzantine Fault Tolerant (BFT) consensus into a single runtime. It is built for non-extractive apps users can trust and own, including Real-World Asset (RWA) syndication, Family Office capital governance, peer-to-peer (P2P) lending/rental marketplaces, programmable endowments, and B2B trade cooperatives.

Built on the `psibase` Wasm-on-Trie architecture, Muabase executes business logic, index queries, and access controls within deterministic WebAssembly services running directly over memory-mapped Trie storage. It combines low-latency local storage reads and reactive event streams with an asynchronous `3f + 1` BFT state machine and offline-verifiable Merkle state proofs (see [`bench/README.md`](../bench/README.md) for measured storage and Merkle proof numbers and scope boundaries).

Crucially, Muabase enforces the mathematical invariants of classical Islamic commercial jurisprudence (*Fiqh al-Mu‘amalat*) at the state-transition level without requiring specialized religious terminology in the primary code primitives. All Wasm services, data tables, and actions use neutral, institutional identifiers while supporting dynamic dual-locale presentation.

---

## 2. Dual-Locale Terminology Specification

To accommodate both traditional commercial syndicates (Manhattan family offices, commercial fleet co-ops, fashion rental platforms) and faith-based ethical financial institutions, Muabase features a protocol-native dual-locale translation layer exposed via `packages/user/Branding`.

### 2.1 Terminology Mapping Matrix

| Canonical Code Identifier | Institutional Locale (`"institutional"`) | Jurisprudential Locale (`"muamalat"`) | Classical Legal Basis & Jurisprudential Invariant |
| :--- | :--- | :--- | :--- |
| `asset_pool` | Asset Token Series / Private LLC | *Sukuk al-Qirad / Musharakah* | Fractional co-ownership of real physical assets (*A'yan*) with shared profit and liability. |
| `lease` | Fixed Lease / P2P Rental | *Ijarah al-A‘yan wa al-Manafi‘* | Separation of asset ownership from temporary right-of-use (*Manfa‘ah*). |
| `equity_lease` | Progressive Lease-to-Own / Equity Lease | *Musharakah Mutanaqisah* | Gradual transfer of fractional asset equity alongside decreasing rental installments. |
| `mutual_shield` | Mutual Protection Reserve Pool | *Takaful (Tabarru‘ & Ta‘awun)* | Non-profit risk pooling based on gratuitous contribution (*Tabarru‘*) with pro-rata surplus return. |
| `claim_council` | Peer Triage Committee | *Majlis al-Tahkim & Shura* | Impartial arbitration by qualified, reliable peers (*Hakam*) based on tangible evidence (*Bayyinah*). |
| `evals` | Objective Bounty / Proposal Ranking | *Ju‘alah & Halaqa* | Performance-based compensation for verified work items, ranked via objective Condorcet criteria. |
| `principal_lock` | Trust Principal Preservation Lock | *Hifz Asl al-Waqf* | Strict preservation of principal corpus (*Asl*) while allowing only productive yield (*Manfa‘ah*) to flow. |
| `priority_window` | Co-Owner Right of First Refusal | *Haqq al-Shuf‘ah* | Mandatory exclusive pre-emption window for existing fractional co-owners before external offering. |
| `charity_sink` | Public Endowment Charity Sink | *Masraf al-Sadaqah* | Absolute zero-creditor-enrichment rule: punitive late fees are routed to charitable public utility. |
| `netting` | Multilateral Invoice Netting | *Muqassah* | Debt set-off between reciprocal trading partners to extinguish obligations without cash transfers. |
| `liquidity_bridge` | Earned-Respect Liquidity Bridge | *Wajahah & Hawalah* | Novation and debt assignment backed by commercial goodwill, reputation (*Wajahah*), and collateral. |
| `trust_score` | Reliability & Audit Score | *‘Adalah* | Non-transferable track record of probity, contract fulfillment, and truthful witness testimony. |
| `domain_badge` | Domain Competence Credential | *Ikhtisas* | Soulbound domain capability verification (e.g. textile inspection, real estate appraisal). |
| `precision_score` | Domain Precision & Verification Score | *Dabt (Verification Precision)* | Soulbound domain verification precision record required alongside *‘Adalah* for accredited verifiers. |
| `tangible_floor` | Tangible Asset Backing Ratio | *Nisbat al-‘Ayn al-Haqiqiyyah* | Mathematical floor enforcing >= 51% tangible asset/usufruct backing to prevent naked debt trading (Wasm: `tangible_ratio_bps`). |
| `evidence_gate` | Dual-Witness Evidentiary Gate | *Bayyinah (Dual Proof / Attestation)* | 2-witness quorum verification of physical evidence digests (receipt hashes, condition photos) prior to escrow or claim release. |
| `external_vault` | Non-Custodial Multi-Chain Splits | *Amanah Ghayr Hiyaziyyah (Trustee Escrow)* | 0-key client-side execution on Stripe Connect, EVM Safe, and Bitcoin Taproot Miniscript, eliminating platform custody liability. |
| `pod` | Cooperative Pod & Review Circle | *Halaqat al-Tijarah / al-Shura* | Autonomous 5-7 peer governance pods operating consensus without centralized managerial capture. |
| `zakat_tamlik` | Zero-Fee Direct Principal Vault (100% Beneficiary Delivery) | *Zakat Tamlik Vault (Tamlik al-Asnaf 100%)* | 100% direct ownership transfer (*Tamlik*) of Zakat principal to verified *Asnaf* with 0% fee deduction (`CorridorSplitMode::ZAKAT_TAMLIK_100`). |
| `asnaf_gate` | Zero-PII Dual-Witness Beneficiary Eligibility Gate | *Asnaf Verification Gate (Bayyinat Istihqaq al-Zakat)* | Salted 32-byte SHA-256 beneficiary commitment attested by `witness_quorum >= 2` of `"humanitarian-verifier"` badge holders (`trust_score >= 8000`). |
| `fx_bridge` | Licensed Non-Custodial Bridge Liquidity Desk | *Bridge Liquidity Desk (Maktab al-Sarf wa al-Hawalah)* | Licensed bridge-country exchange houses publishing non-custodial Safe/Taproot vaults and live FX spread metadata (`CreditClear`). |
| `sadaqah_tip` | Optional Donor Infrastructure & FX Subsidy Split | *Tabarru‘ / Sadaqah Nafilah Infrastructure Split* | Voluntary donor gratuity split funding gas, node ops, and bridge FX spreads outside Zakat principal. |
| `remittance` | Non-Commercial P2P Personal Remittance Attestation | *Hawalah Shakhsiyyah & Iqrar Ghayr Tijari* | Ricardian digest attesting non-commercial P2P personal remittance to non-SDN individuals (OFAC GL 6). |
| `waqf_treasury` | Programmable Endowment & Masjid Treasury OS | *Waqf & Masjid Treasury OS (Hifz Asl al-Waqf)* | Rule-locked endowment corpus preservation, donor *shurut* caps, 2-of-3 board quorum, and key recovery (`waqf`). |
| `escrow` | Commercial Milestone Escrow & 2-of-3 Arbitration | *Commercial Muamalat & Native Tahkim Arbitration* | Scholar-attested *Istisna'* / *Mudarabah* milestone escrow, dispute freeze, and 2-of-3 *Tahkim* arbitration (`escrow`). |


---

## 3. The 3-Layer Consensus & Governance Architecture

Muabase establishes consensus and governance through a three-layer decoupled architecture:

```mermaid
graph TD
    subgraph Layer_1 ["Layer 1: Native psinode State Machine (--mode standalone | anchor | bft)"]
        Standalone["Standalone Mode (Single-Node DWAL)"]
        Anchor["Anchor Mode (Periodic Merkle Checkpoints)"]
        Producers["BFT Mode (3f + 1 Validators + Joint Consensus)"]
        StateExec["Triedent / muabase_db Memory-Mapped Wasm DB"]
        Standalone -->|"+ --mode anchor"| Anchor
        Anchor -->|"+ --mode bft (N >= 4)"| Producers
        Standalone --> StateExec
        Anchor --> StateExec
        Producers --> StateExec
    end

    subgraph Layer_2 ["Layer 2: Proof-of-Amanah & State Anchors"]
        TrustGraph["Tawatur Max-Flow Trust Network"]
        DamanBonds["Zero-Interest Daman Surety Bonds"]
        BtcL2Anchors["Hourly Bitcoin OP_RETURN & EVM Checkpoints"]
        TrustGraph --> DamanBonds
        DamanBonds --> BtcL2Anchors
        BtcL2Anchors -.->|External Finality Proof| Producers
    end

    subgraph Layer_3 ["Layer 3: Halaqa Object-Centric Evaluations"]
        ObjectiveItems["Objective Claims, Bounties & Deals (ClaimId / BountyId)"]
        WitnessGate["2-Witness Binary Bayyinah Gate (trust_score >= threshold)"]
        CondorcetHalaqa["5-7 Peer Review Halaqat (Schulze Condorcet)"]
        ObjectiveItems --> WitnessGate
        WitnessGate --> CondorcetHalaqa
        CondorcetHalaqa -.->|State Transitions| StateExec
    end
```

### 3.1 Layer 1: Native `psinode` Execution Modes (`standalone` → `anchor` → `bft`)
- **`standalone` (default):** Single-node DWAL execution with zero peer configuration (`127.0.0.1:8080`, producer `"local"`) and automatic crash recovery on restart.
- **`anchor`:** Single-node DWAL with periodic `Merkleizer` checkpoint sealing every `--anchor-interval` commits, emitting offline-verifiable `muabase.dwal_merkle.v1` proofs suitable for external checkpoint anchoring.
- **`bft`:** Full $3f + 1$ Byzantine Fault Tolerant consensus (`validator_count >= 4`) with **Joint Consensus** validator reconfiguration and per-block durable Merkle root sealing.
- Across all three modes, state transactions execute directly in Wasm against memory-mapped Trie storage (`Triedent` / `muabase_db`) with deterministic gas/CPU accounting (see [`bench/README.md`](../bench/README.md) for measured mode-by-mode storage and Merkle proof latency).

### 3.2 Layer 2: Proof-of-Amanah (*Tawatur*) & External State Anchors
- **Sybil Resistance without Volatile Tokens:** Rather than relying on speculative Proof-of-Stake token holdings, network participation and validator weight are anchored in **Proof-of-Amanah**:
  1. *Tawatur Trust Flow:* Continuous maximum-flow computation over a web of trust formed by mutual non-interest surety endorsements (*Daman*).
  2. *Surety Capital Reserves:* Validators post capital in locked non-custodial vaults (`ExternalVault`), subject to automatic slashing upon cryptographic equivocation.
  3. *Cross-Chain State Anchoring:* Every 3,600 blocks (1 hour), the state-root checksum is committed into the Bitcoin blockchain via `OP_RETURN` transactions and into major EVM L2s via `Producers::recordExternalAnchor`, securing immutability against long-range reorganization.

### 3.3 Layer 3: *Halaqa* Composable Verifiable-Object Primitives
- **Strict Deprecation of Social Credit / People-Ranking:** Traditional popularity-contest mechanisms (e.g. `Fractals`) are completely disabled. Human beings are never ranked.
- **Tenant-Isolated, Domain-Agnostic Primitives (Zero Cross-App Coupling):** Aligned apps own their own strongly-typed domain tables (e.g., rental claims, supply-chain batch certificates, research grants, RWA proposals, or restaurant dishes) and compose with three small, namespace-isolated core primitives that emit immutable pull-based receipts:
  - **`staged-tx` (`EvidenceAttestation` → `AttestationReceipt`):** 2-witness *Bayyinah* gate over non-zero 32-byte `subject_digest`s with universal recusal (`conflict_set`) and `creds` thresholds.
  - **`claims` (`TriageCase` → `TriageReceipt`):** *k*-of-*n* bounded peer triage (`required_approvals >= 2`, conservative `min` within `cap_amount`) without pushing domain side effects into other services.
  - **`evals` (`RankingRound` → `RankingReceipt`):** Schulze Condorcet pairwise ranking strictly over 32-byte artifact digests (structurally preventing human accounts from being ranked).
- Subgroups operate as **5-to-7 peer review committees (*Halaqat*)** consuming or producing these verifiable receipts.

```mermaid
flowchart LR
    App["Aligned App Domain Table\n(DamageClaim / BatchCert / Grant / Proposal)"]

    subgraph Primitives["Shared Tenant-Isolated Primitives (namespace-scoped, SHA-256 only)"]
        direction TB
        Staged["staged-tx\nEvidenceAttestation -> AttestationReceipt\n(>=2 witnesses, conflict_set)"]
        Claims["claims\nTriageCase -> TriageReceipt\n(k-of-n, min-clamped cap)"]
        Evals["evals\nRankingRound -> RankingReceipt\n(Schulze over 32B digests)"]
    end

    Settle["Downstream Settlement\n(takaful / yields / tokens)"]

    App -->|"namespace + 32B digests"| Staged
    App -->|"namespace + 32B digests"| Claims
    App -->|"namespace + >=2 digests"| Evals
    Staged -.->|"pull AttestationReceipt"| App
    Claims -.->|"pull TriageReceipt"| App
    Evals -.->|"pull RankingReceipt"| App
    App -->|"present verified receipt"| Settle
```

---

## 4. Formal Jurisprudential & Mathematical Invariants

### 4.1 Zero-*Riba* Late-Fee Routing & Charity Sink Invariant

**Jurisprudential Constraint:** Under the consensus of Islamic commercial jurisprudence (AAOIFI Shariah Standard No. 3 on Default in Payment, Standard No. 9 on Ijarah), any financial penalty imposed on a delinquent debtor or lessee cannot accrue as income to the creditor or lessor. Any such gain constitutes prohibited usury (*Riba al-Jahiliyyah*). However, to prevent moral hazard and intentional delay by solvent debtors (*Matl al-Ghaniyy*), a financial deterrent may be levied, provided 100% of the punitive surplus is transferred to charitable causes.

**Mathematical Definition:**
Let $P_{\text{total}}$ be the total late penalty levied on a delinquent account:

$$
P_{\text{total}} = C_{\text{actual}} + S_{\text{deterrent}}
$$

where:
- $C_{\text{actual}}$ is the verifiable, documented administrative and direct economic cost caused by the delay (e.g., third-party storage fees, rebooking expenses, direct inspection).
- $S_{\text{deterrent}}$ is the punitive deterrence surcharge specified in the lease contract.

**State Transition Invariant:**

$$
\Delta \text{Balance}(\text{Lessor}) \le C_{\text{actual}}
$$

$$
\Delta \text{Balance}(\text{CharitySink}) = S_{\text{deterrent}}
$$

$$
\forall \text{ transaction } t, \quad \frac{\partial \text{Balance}(\text{Lessor})}{\partial S_{\text{deterrent}}} = 0
$$

Inside `packages/user/LeaseEngine` and `packages/user/TokenStream`, this invariant is enforced at the WebAssembly level: any transaction that attempts to route $S_{\text{deterrent}}$ to any account other than the designated `charity_sink` vault (Wasm state field: `charity_sink_account`) immediately asserts failure and aborts state execution.

### 4.2 Binary *Bayyinah* (Dual-Witness Evidentiary Gate)

**Jurisprudential Constraint:** No property claim, asset issuance, or escrow release can be executed based solely on unilateral assertion. In accordance with the Quranic injunction (Al-Baqarah 2:282) and classical rules of judicial evidence (*Adab al-Qadi*), claims require confirmation by at least two competent, upright witnesses (*Shahidayn ‘Adlayn*).

**Mathematical Definition:**
Let an evidentiary submission $E$ consist of a cryptographic digest $H(M)$ where $M$ is the canonical Ricardian metadata (e.g. condition photos, repair invoices, bill of lading).
For $E$ to unlock state execution in `StagedTx` or `ClaimCouncil`:

$$
\text{WitnessSet}(E) = \{ w_i \in \text{Accounts} \mid \text{VerifySig}(w_i, H(M)) = \text{true} \}
$$

$$
\forall w_i \in \text{WitnessSet}(E): \quad \text{TrustScore}(w_i) \ge \tau_{\text{trust}} \quad \land \quad \text{domain}(E) \in \text{DomainBadge}(w_i)
$$

$$
\text{Status}(E) = \begin{cases}
\text{Approved}, & \text{if } |\text{WitnessSet}(E)| \ge 2 \\
\text{PendingWitnessQuorum}, & \text{otherwise}
\end{cases}
$$

*(Underlying service contracts record these in `packages/system/Credentials` via `AdalahScore` and `IkhtisasTag`).*

### 4.3 Tangible Asset Floor & Secondary Market Debt Trading (*Bay‘ al-Dayn*)

**Jurisprudential Constraint:** Trading a debt obligation for another debt or currency (*Bay‘ al-Dayn*) at anything other than exact face value is strictly prohibited, as it collapses into interest-bearing discounting. However, when a financial security represents a blended pool of assets, secondary trading at market-determined prices (above or below par) is permissible **if and only if** tangible assets (*A‘yan*) and usufruct rights (*Manafi‘*) constitute the predominant share of the underlying asset base (established by the OIC Fiqh Academy and AAOIFI as a minimum threshold of 51%).

**Mathematical Definition:**
Let an RWA token series $S$ have total asset valuation $V(S)$, partitioned into:

$$
V(S) = V_{\text{tangible}} + V_{\text{receivables}} + V_{\text{cash}}
$$

The canonical `tangible_floor` in basis points (`tangible_ratio_bps`) is defined as:

$$
\text{TangibleRatio} = \left\lfloor \frac{V_{\text{tangible}} + V_{\text{usufruct}}}{V(S)} \times 10{,}000 \right\rfloor
$$

**Order Book Enforcement in `TokenSwap`:**

$$
\text{AllowTrade}(P_{\text{order}}, P_{\text{par}}) = \begin{cases}
\text{true}, & \text{if } \text{TangibleRatio} \ge 5100 \\
\text{true}, & \text{if } \text{TangibleRatio} < 5100 \land P_{\text{order}} = P_{\text{par}} \\
\text{false}, & \text{if } \text{TangibleRatio} < 5100 \land P_{\text{order}} \ne P_{\text{par}}
\end{cases}
$$

Any limit order or market swap in `TokenSwap` that deviates from $P_{\text{par}}$ when $\text{TangibleRatio} < 5100$ is rejected by the service transaction hook.

### 4.4 Co-Owner Right of First Refusal (*Haqq al-Shuf‘ah*)

**Jurisprudential Constraint:** When co-owners hold undivided shares (*Musha‘*) in a physical property or partnership, no co-owner may sell their fractional share to a third-party stranger without first offering it to their fellow co-owners at the identical price and terms.

**State Machine Implementation:**
When a fractional co-owner lists $N$ units of `TokenId` in `TokenSwap` at timestamp $T_{\text{list}}$:
1. An exclusive pre-emption window (`priority_window`, contract field `rofr_window_sec`) is initialized:

   $$
   W_{\text{priority}} = [T_{\text{list}}, \; T_{\text{list}} + \text{PriorityWindow})
   $$

2. For any trade fill attempt at timestamp $t$:

   $$
   \text{CanFill}(\text{Buyer}, t) = \begin{cases}
   \text{true}, & \text{if } t \ge T_{\text{list}} + \text{PriorityWindow} \\
   \text{true}, & \text{if } t < T_{\text{list}} + \text{PriorityWindow} \land \text{Balance}(\text{Buyer}, \text{TokenId}) > 0 \\
   \text{false}, & \text{otherwise}
   \end{cases}
   $$

---

## 5. The Inter-Chain `Wajahah-Hawalah` Liquidity Bridge

In trade credit networks and inter-node settlement, participants frequently need cross-chain purchasing power without routing through volatile crypto exchanges or custodial bridges. Muabase implements the **`Wajahah-Hawalah` Bridge**, deriving synthetic credit lines from earned commercial reputation (*Wajahah*) and locked endowment reserves (*Waqf*).

### 5.1 The Mathematical Credit Limit Formula

The bilateral credit limit $L_{A \to B}$ extended from Node $B$ to Node $A$ across independent network clusters is given by:

$$
L_{A \to B} = \min \left( \alpha \cdot V_{\text{settled}}(A)_{90\text{d}} \cdot (1 - D_A)^k, \; \beta \cdot R_{\text{Waqf}}(A) \right)
$$

Where:
- $V_{\text{settled}}(A)_{90\text{d}}$ is the verifiable 90-day rolling aggregate volume of fully settled commercial trades executed by Node $A$.
- $D_A \in [0, 1)$ is Node $A$'s historical default/dispute rate:

  $$
  D_A = \frac{\sum \text{Disputed Volume}}{\sum \text{Total Volume}}
  $$

- $k \ge 1$ is the risk-penalty exponent (protocol default: $k = 2.0$), ensuring non-linear decay of credit lines upon the first emergence of payment disputes.
- $R_{\text{Waqf}}(A)$ is the locked, unencumbered principal capital in Node $A$'s `EndowmentGuard` vault.
- $\alpha \in (0, 1]$ is the trade volume velocity coefficient (protocol default: $\alpha = 0.25$, allowing credit up to 25% of quarterly settled trade).
- $\beta \ge 1$ is the capital reserve multiplier (protocol default: $\beta = 1.0$, requiring 100% reserve backstop).

### 5.2 Multilateral Clearing (*Muqassah*) Engine

At scheduled clearing epochs (e.g. daily at 00:00 UTC), `CreditClear` runs a deterministic maximum-flow debt cancellation algorithm across the directed graph of accounts:
1. Let $G = (V, E)$ be the directed credit graph where directed edge $(u, v)$ represents an unpaid net balance $B_{uv}$.
2. The engine identifies all directed cycles $C = (v_1, v_2, \dots, v_n, v_1)$.
3. For each cycle, the net clearing amount is:

   $$
   \Delta_{\text{clear}} = \min_{(u, v) \in C} B_{uv}
   $$

4. All obligations along cycle $C$ are simultaneously reduced by $\Delta_{\text{clear}}$, extinguishing the mutual debt obligations without requiring external fiat or cryptocurrency transfers.

---

## 6. NYC BitLicense & Regulatory Compliance Architecture

Muabase is specifically architected to comply with the stringent regulatory framework of the New York State Department of Financial Services (NYDFS) and US Federal securities law.

### 6.1 Pure Software Exemption (`23 NYCRR § 200.2(q)`)

Under New York Codes, Rules and Regulations (`23 NYCRR § 200.2(q)`):
> *"Virtual Currency Business Activity does not include the development and dissemination of software in and of itself."*

Muabase achieves complete compliance under this safe harbor through four architectural guarantees:
1. **Zero Native Speculative Utility Token:** The protocol does not mint, distribute, sell, or require a native speculative gas token. Network bandwidth is allocated through computational CPU limit staking and deterministic quotas.
2. **100% Non-Custodial Architecture (`ExternalVault`):** Neither the software developers, the foundation, nor node operators ever hold, custody, manage, or maintain private keys controlling customer funds. All digital asset movements require direct cryptographic signatures from the users' client devices:
   - *Bitcoin:* Native Taproot Miniscript PSBTs (`P2TR`) signed client-side via hardware wallets or WebAuthn passkeys.
   - *Ethereum / Arbitrum / Base:* Native multi-signature transactions executed directly on user-owned `Safe` contracts.
   - *Solana:* Native `Squads` multi-party vaults.
3. **Mainstream Fiat Direct Splits (Stripe Connect):** For fiat-denominated marketplaces (such as P2P clothing rentals), payments settle directly via **Stripe Connect Custom/Express accounts**. The client generates deterministic payment intents with split recipients:
   - 93% transferred directly to the lender's bank account via Stripe destination charges.
   - 4% transferred directly to the guild's segregated mutual shield account.
   - 3% transferred to the SaaS node host.
   At no point do funds enter an intermediate custody wallet managed by the software vendor.
4. **Soulbound, Non-Tradable Reputation:** Reputation and trust metrics (`trust_score` / `domain_badge`, recorded in contracts via `AdalahScore` and `IkhtisasTag`) are stored as non-fungible, non-transferable data attributes tied immutably to user public keys. They cannot be traded, transferred, encumbered, or monetized, completely eliminating classification as an investment contract or virtual currency under the Howey and Martin Act tests.

---

## 7. Headless Commerce Architecture & Reactive SDK

The Muabase Headless Commerce SDK (`@muabase/headless-sdk`) enables rapid frontend development (Next.js, React Native, Vite) by abstracting low-level Wasm actions into reactive, type-safe hooks and service calls.

### 7.1 P2P Rental Lifecycle Example (Fashion / Equipment Lending)

```mermaid
sequenceDiagram
    autonumber
    actor Lender as Lender (Asset Owner)
    actor Borrower as Borrower (Renter)
    participant Client as Frontend (@muabase/headless-sdk)
    participant Psibase as Wasm DB (LeaseEngine + MutualShield)
    participant Stripe as Stripe Connect / ExternalVault

    Lender->>Client: List Asset (Day Rate: $45, Value: $1200)
    Client->>Psibase: guild.assets.create(AssetPoolConfig)
    Psibase-->>Client: Asset Registered (#1042)

    Borrower->>Client: Book Rental (4 Days, $180 Gross)
    Borrower->>Client: Capture Pre-Condition Photos
    Client->>Psibase: guild.leases.checkout(pre_condition_hash)
    Psibase->>Stripe: Deterministic Split (93% Owner / 4% Shield / 3% SaaS)
    Stripe-->>Borrower: Apple Pay / Card Confirmation
    Psibase-->>Client: Lease Status: Active

    Borrower->>Client: Return Asset + Capture Post-Condition Photos
    Client->>Psibase: guild.leases.confirmReturn(post_condition_hash)
    alt Clean Return
        Lender->>Client: Acknowledge Condition
        Psibase-->>Lender: Deposit Release / trust_score increment
    else Damaged Asset
        Lender->>Client: File Damage Claim ($250 repair)
        Client->>Psibase: guild.claims.submitEvidence(hashes, quotes)
        Note over Psibase: 3-Peer ClaimCouncil Triage (Bayyinah)
        Psibase->>MutualShield: Instant Takaful Repair Payout
        Psibase-->>Lender: $250 Repair Disbursed
    end
```

---

## 8. Summary of Service Directory Structure

- `packages/system/StagedTx` (`staged-tx`): Ricardian contracts, tenant-isolated 2-witness `EvidenceAttestation` → `AttestationReceipt` (`witness_quorum >= 2`), humanitarian remittance attestations, and multi-sig transaction pipeline.
- `packages/system/AuthDelegate` (`auth-delg`): Soulbound permissions and immutable `principal_lock` (`EndowmentGuard`) principal locks.
- `packages/system/Credentials` (`creds`): Non-transferable `trust_score` (reliability / `AdalahScore`), `precision_score` (`Dabt`), and `domain_badge` (competence / `IkhtisasTag`).
- `packages/system/Producers` (`producers`): Consensus parameters and hourly Bitcoin/EVM L2 state-root checkpoints.
- `packages/user/Branding` (`branding`): Dual-locale institutional/muamalat terminology translations (25 canonical keys) and network branding.
- `packages/user/Tokens` (`tokens`): `asset_pool` (`RwaSeriesConfig`) metadata, investor count limits, 51% `tangible_floor` (`tangible_ratio_bps >= 5100`) enforcement.
- `packages/user/Nft` (`nft`): Physical item tokenization, custody tracking, condition hashes.
- `packages/user/TokenSwap` (`token-swap`): Zero-debt-speculation trading rules, Shuf'ah (`priority_window` / `rofr_window_sec`) exclusive windows.
- `packages/user/LeaseEngine` (`lease`): General-purpose short-term `lease` rental & progressive `equity_lease` with non-profiteering `charity_sink` penalty routing.
- `packages/user/MutualShield` (`takaful`): `mutual_shield` protection reserve pool with annual surplus rebates.
- `packages/user/ClaimCouncil` (`claims`): Tenant-isolated *k*-of-*n* bounded peer triage (`TriageCase` → pull-based `TriageReceipt`, `claim_council`).
- `packages/user/Evaluations` (`evals`): Tenant-isolated Schulze Condorcet pairwise ranking rounds over 32-byte artifact digests (`RankingRound` → `RankingReceipt`; zero people-ranking).
- `packages/user/CreditClear` (`netting`): Multilateral B2B invoice clearing (`netting`), `liquidity_bridge` trust limits, and `fx_bridge` corridor discovery.
- `packages/user/TokenStream` (`yields`): Continuous yield/stream distribution and cooperative yield stabilization vaults.
- `packages/user/ExternalVault` (`ext-vault`): Non-custodial Bitcoin Taproot, EVM Safe, Solana Squads, Stripe Connect, and zero-fee `ZAKAT_TAMLIK_100` split payloads with double-entry compliance receipts (`external_vault`).
- `packages/user/WaqfTreasury` (`waqf`): Programmable *Waqf* & Masjid Treasury OS (`waqf_treasury`) with immutable *shurut* locks, 2-of-3 board quorum disbursements, public aggregate conservation, and board-quorum key recovery.
- `packages/user/Escrow` (`escrow`): Scholar-attested *Istisna'* / *Mudarabah* milestone `escrow` state machine with dispute freeze and 2-of-3 *Tahkim* arbitration.
- `packages/user/Studio/ui`: Muabase Studio console — `⌘K` Command Palette, 12-table Triedent explorer with sorting/schema/CSV-JSON/Merkle proof inspection, live Wasm Action & GraphQL playground, commercial invariant simulators (`93/4/3`, `ZAKAT_TAMLIK_100`, `>= 5100 bps`, Bayyinah, Condorcet), Headless SDK generator, and Agents & MCP Hub (`/agents`).
- `rust/muabase_institutional`: Shared double-entry ledger, `dwal_merkle` receipt leaf hasher, tenant-isolated `attestation`, `triage`, and Schulze `condorcet` engines, scholar attestation / compliance policy hooks, 2-of-3 *Tahkim* panel, and selective-privacy envelopes.
- `tools/muabase-mcp` (`@muabase/mcp`) & `tools/muabase-cli` (`@muabase/cli`): Zero-dependency MCP server (12 tools, 10 resources, 2 prompts), JSON-first CLI (`init`, `doctor`, `services`, `query`, `call`, `split`, `hash`, `mcp`, `setup`), Agent Skills (`.agents/skills/`), `.mcp.json`, `.claude-plugin/`, `AGENTS.md`, `OPINIONS.md`, and [`doc/AGENT_SETUP.md`](AGENT_SETUP.md).
- `tools/verify-merkle-proof.mjs` & `tools/checkpoint-anchor.mjs`: Zero-dependency offline `muabase.dwal_merkle.v1` proof verifier and federated checkpoint-anchoring CLI (`POST /native/proof/state` -> Bitcoin `OP_RETURN` / EVM / `producers::recordExternalAnchor`).
- `packages/shared-ui/headless-sdk`: Reactive TypeScript SDK (`MuabaseClient`, `useMuabaseTable`, subdomain/gateway GraphQL transport, `/native/proof/state`, WebCrypto selective-disclosure envelopes).

---

## 9. Choose Your App

### Non-Institutional Apps (Consumer, P2P & Cooperative)

| Reference Implementation | Core Services | Quickstart |
|---|---|---|
| **P2P Rental Marketplace** (*Fashion Guild / Pickle Competitor*) | `lease`, `takaful`, `claims`, `staged-tx`, `ext-vault` | [`packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md`](../packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md) |
| **Social Restaurant Ranking & Tastemaker App** (*Beli Competitor*) | `evals`, `staged-tx`, `creds`, `ext-vault`, `lease` | [`packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md`](../packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md) |
| **Real Estate & Solar Cooperative** (*MizanVest*) | `tokens`, `yields`, `auth-delg`, `token-swap` | [`packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md`](../packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md) |
| **Positive-Sum Ethical Forecasting** (*Irfan.Markets*) | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | [`packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md`](../packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md) |

### Institutional Apps (Humanitarian, Endowment & B2B Arbitration)

| Reference Implementation | Core Services | Quickstart |
|---|---|---|
| **Verifiable Humanitarian & Zakat Corridor** (*QırımBridge / Ummah Rails*) | `creds`, `staged-tx`, `netting`, `ext-vault` | [`doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md`](HUMANITARIAN_CORRIDOR_QUICKSTART.md) |
| **Programmable *Waqf* & Masjid Treasury OS** | `waqf`, `auth-delg`, `auth-dyn`, `auth-rcovr`, `staged-tx` | [`doc/WAQF_MASJID_TREASURY_QUICKSTART.md`](WAQF_MASJID_TREASURY_QUICKSTART.md) |
| **Commercial *Muamalat* + Native *Tahkim* Arbitration** | `escrow`, `staged-tx`, `creds` | [`doc/ESCROW_TAHKIM_QUICKSTART.md`](ESCROW_TAHKIM_QUICKSTART.md) |
