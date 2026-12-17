# Muabase Architectural Specification: Protocols, Invariants & Headless Commerce

**Status:** Normative Specification & Technical Blueprint  
**Version:** 2.0.0  
**Target Runtime:** `psibase` (`VeriTrie`) Verifiable Wasm State Machine (`libraries/veritrie`)  
**Architectural & Regulatory Thesis:** [`doc/REGULATORY_THESIS.md`](./REGULATORY_THESIS.md) — Software-as-Free-Speech + Continuous Prudential Proof *(architectural design specification; not legal advice)*

---

## 1. Executive Summary & Foundational Tenets

Muabase is a verifiable, real-time backend that combines a deterministic WebAssembly runtime (`psibase`), verifiable persistent trie storage (`VeriTrie` / `libraries/veritrie`), offline SHA-256 Merkle proofs (`veritrie.state_proof.v1` incl. 3-Zone `valueRedacted` commitments, `veritrie.range_proof.v1`, and `veritrie.diff_proof.v1`), and progressive consensus (`anchor` default production / `standalone` local dev / `bft` adversarial opt-in) in one node runtime. It supports multi-party applications—including Real-World Asset (RWA) co-ownership, peer-to-peer rentals, cooperatives, verifiable *Amānah* custody, programmable endowments, and B2B trade clearing—without an intermediate application server.

Services execute business logic, table indexing, and caller-scoped `#[view]` access controls directly inside WebAssembly over memory-mapped storage with cold-segment spill (`--database-cache-size`), exposing GraphQL queries, reactive diff-proof streams, and direct `O(log N)` `POST /native/proof/state` point and range proofs (see [`bench/README.md`](../bench/README.md) for measured in-process storage and Merkle proof latency and explicit scope boundaries).

Muabase is governed by the Four-Pillar Thesis (**Constrain the Machine, Free the Human** — [`OPINIONS.md`](../OPINIONS.md) and [`doc/REGULATORY_THESIS.md`](./REGULATORY_THESIS.md)):
1. **Epistemic Hygiene (*Ḥawāss*, *Khabar*, *ʿAql*) & 3-Zone Boundary:** Legible signing consoles (*ḥawāss*), Circle-governed accredited testimony (*khabar* via `domain_badge` and 2-witness *Bayyinah*), and deterministic Wasm math (*ʿaql* via `muabase_core`), keeping KYC/PII, physical appraisals, WebRTC calls, and analytics off-chain (Zone 3).
2. **Software-as-Free-Speech + Continuous Prudential Proof:** Protocol authors hold 0 keys and extract 0 rent. Deployments elect transparently among `SELF_CUSTODY`, `SHURA_CO_CUSTODY`, and `WADIAH_TRUST` (7-compartment full-reserve `custody` with live CPA Merkle Proof of Solvency, shortfall/stale circuit breakers keeping user exits open, and *Taṭhīr* 100% purification to `"charity"`).
3. **Preserved Moral Agency (*Niyyah*, *Ikhtiyār*, *Taklīf*):** Every consequential action requires a deterministic pre-flight `muabase.intent.v1` `IntentPreview` and explicit caller-supplied `intent_hash` (`64-hex`), banning pre-checked opt-ins, silent defaults, engagement feeds, and global numeric person-scoring.
4. **Automating Toil Protects Human *Waqt* & *ʿAql*:** Deterministic Wasm automates integer accounting, `u128` vesting math, Merkle sealing, and selective-disclosure commitments so humans focus on stewardship and real work.

---

## 2. Dual-Locale Terminology Specification (30 Canonical Keys)

To serve both general commercial deployments (real-asset syndicates, equipment cooperatives, rental marketplaces) and faith-aligned ethical finance institutions, Muabase separates canonical code identifiers (15 immutable Wasm service slugs) from off-chain presentation labels resolved in `@muabase/headless-sdk` and [`spec/protocol-manifest.json`](../spec/protocol-manifest.json) (`packages/user/Branding` remains solely an upstream host-name utility for `Homepage`/`Supervisor`/`Sites`).

### 2.1 Terminology Mapping Matrix

| Canonical Code Identifier | Institutional Locale (`"institutional"`) | Jurisprudential Locale (`"muamalat"`) | Classical Legal Basis & Jurisprudential Invariant |
| :--- | :--- | :--- | :--- |
| `asset_pool` | RWA Asset Series / Series LLC | *Sukuk al-Qirad / Musharakah* | Fractional co-ownership of real physical assets (*A'yan*) with shared profit and liability. |
| `lease` | Fixed Lease / P2P Rental | *Ijarah al-A‘yan wa al-Manafi‘* | Separation of asset ownership from temporary right-of-use (*Manfa‘ah*). |
| `equity_lease` | Progressive Lease-to-Own / Equity Lease | *Musharakah Mutanaqisah* | Gradual transfer of fractional asset equity alongside decreasing rental installments. |
| `risk_pool` | Mutual Risk Pool | *Takaful (Tabarru‘ & Ta‘awun)* | Non-profit risk pooling based on cooperative loss-sharing (*Tabarru‘*) with pro-rata surplus return. |
| `claim_council` | Peer Triage Committee | *Majlis al-Tahkim & Shura* | Impartial arbitration by qualified, reliable peers (*Hakam*) based on tangible evidence (*Bayyinah*). |
| `evals` | Objective Bounty & Claim Ranking | *Ju‘alah Halaqa* | Performance-based compensation for verified work items, ranked via objective Condorcet tournaments over 32-byte digests (never people). |
| `principal_lock` | Trust Principal Preservation Lock | *Hifz Asl al-Waqf* | Strict preservation of principal corpus (*Asl*) while allowing only productive yield (*Manfa‘ah*) to flow. |
| `priority_window` | Co-Owner Right of First Refusal | *Haqq al-Shuf‘ah* | Mandatory exclusive pre-emption window for existing fractional co-owners before external offering. |
| `charity_sink` | Public Endowment Charity Sink | *Masraf al-Sadaqah* | Absolute zero-creditor-enrichment rule: punitive late fees and purified float interest route to `"charity"`. |
| `netting` | Multilateral Invoice Netting | *Muqassah* | Debt set-off between reciprocal trading partners to extinguish obligations without cash transfers. |
| `liquidity_bridge` | Earned-Respect Liquidity Bridge | *Wajahah & Hawalah* | Novation and liquidity routing backed by verified 90-day settled commercial volume, clearing audit hashes, and locked Waqf reserves. |
| `domain_badge` | Domain Competence Credential | *Ikhtisas (Domain Specialization)* | Circle-governed soulbound specialization credential (`"humanitarian-verifier"`, `"cpa-auditor"`, `"shariah-reviewer"`, `"rwa-appraiser"`, `"amanah-custodian"`). |
| `tangible_floor` | Tangible Asset Backing Floor (>= 51%) | *Nisbat al-‘Ayn al-Haqiqiyyah* | Mathematical floor enforcing >= 51% tangible asset/usufruct backing (`rwa-appraiser` attested) to prevent naked debt trading (`tangible_ratio_bps`). |
| `evidence_gate` | Dual-Witness Evidentiary Gate | *Bayyinah (Dual Proof / Attestation)* | 2-witness quorum verification of physical evidence digests (receipt hashes, condition photos) by badged peers outside `conflict_set`. |
| `payrails` | Non-Custodial Multi-Chain Splits | *Amanah Ghayr Hiyaziyyah (Trustee Escrow)* | 0-key client-side execution on Stripe Connect, EVM Safe, and Bitcoin Taproot Miniscript, eliminating platform custody liability. |
| `group` | Group / Trade Guild & Cooperative | *Jama'ah / Niqabah (Sharikah)* | Recursive standing community, trade guild, chapter, or time-bounded cohort bounded by `MAX_CONCENTRIC_DEPTH = 8`. |
| `circle` | Decision Circle / Roundtable & Review Panel | *Halaqat al-Shura / Majlis* | Bounded deliberation unit (default 3–7 peers, flexible 1–64) executing quorum governance, evidence-gated recall, and opt-in *Shura* delegation. |
| `zakat_tamlik` | Zero-Fee Direct Principal Vault (100% Beneficiary Delivery) | *Zakat Tamlik Vault (Tamlik al-Asnaf 100%)* | 100% direct ownership transfer (*Tamlik*) of Zakat principal to verified *Asnaf* with 0% fee deduction and verified *Qabd*. |
| `asnaf_gate` | Zero-PII Dual-Witness Beneficiary Eligibility Gate | *Asnaf Verification Gate (Bayyinat Istihqaq al-Zakat)* | Salted 32-byte SHA-256 beneficiary commitment attested by `witness_quorum >= 2` of `"humanitarian-verifier"` badge holders plus confirmed *Qabd* receipt. |
| `fx_bridge` | Licensed Non-Custodial Bridge Liquidity Desk | *Bridge Liquidity Desk (Maktab al-Sarf wa al-Hawalah)* | Licensed bridge-country exchange houses publishing non-custodial Safe/Taproot vaults and live FX spread metadata (`netting`). |
| `sadaqah_tip` | Optional Donor Infrastructure & FX Subsidy Split | *Tabarru‘ / Sadaqah Nafilah Infrastructure Split* | Voluntary donor gratuity split routed to an explicit `infra_ops_vault` (distinct from `"charity"`) outside Zakat principal. |
| `remittance` | Non-Commercial P2P Personal Remittance Attestation | *Hawalah Shakhsiyyah & Iqrar Ghayr Tijari* | Ricardian digest attesting non-commercial P2P personal remittance to non-SDN individuals (OFAC GL 6). |
| `waqf` | Perpetual Endowment & Corpus Lock | *Waqf Endowment (Hifz Asl al-Waqf)* | Rule-locked endowment corpus preservation, donor *shurut* periodic caps, quorum/auditor yield attestation, and key recovery (`waqf`). |
| `escrow` | Commercial Milestone Escrow & 2-of-3 Arbitration | *Commercial Muamalat & Native Tahkim Arbitration* | Scholar-attested *Istisna'* / *Mudarabah* milestone escrow, custody posture selection, dispute freeze, and 2-of-3 *Tahkim* arbitration (`escrow`). |
| `amanah_custody` | Full-Reserve Segregated Custody | *Wadi‘ah Yad Amanah & Bayt al-Mal* | Full-reserve 7-compartment custodial ledger prohibiting commingling (*khalt*), rehypothecation, or shadow credit (`custody`). |
| `shura_cocustody` | 2-of-3 Co-Custody & Exit Protection | *Shura Co-Custody (Amin + Guardian)* | 2-of-3 co-custody between User, *Amin* Custodian, and Guardian Circle ensuring custodian-bypassing `UNILATERAL_USER_EXIT` (`custody`). |
| `solvency_proof` | Continuous Merkle Proof of Solvency | *Bayyinat al-Mala’ah (100% Reserve Proof)* | Live CPA-attested `verified_reserve >= total_liabilities` within `max_attestation_age_sec`; triggers shortfall/stale freeze keeping user exits open (`custody`). |
| `tathir_purification` | Automated Float & Penalty Purification | *Tathir al-Mal (100% Charity Sink)* | Deterministic routing of 100% of unavoidable legacy banking float interest (`purifyFloatInterest`) and punitive penalties to `"charity"` (`custody`). |
| `mirath_recovery` | Estate & Account Recovery Policy | *Mirath & Hifz al-Mal (Fara’id Recovery)* | Timelocked 2-of-3 `LOST_KEY` and `MIRATH_ESTATE` migration governed by pre-registered `mirath_directive_hash` (`custody`). |
| `intent_preview` | Deterministic Pre-Flight Intent Receipt | *Legible Niyyah & Ikhtiyar Summary* | Canonical `muabase.intent.v1` consequence preview separating system guarantees from user choices prior to signing `intent_hash` (`staged-tx`). |

---

## 3. The 3-Layer Execution & 3-Zone Epistemic Architecture

Muabase separates execution, external checkpoint anchoring, and application-level verification into three decoupled layers aligned with the 3-Zone epistemic boundary:

```mermaid
graph TD
    subgraph Layer_1 ["Layer 1: Native psinode State Machine (--mode anchor | standalone | bft)"]
        Standalone["Standalone Mode (Local Dev DWAL)"]
        Anchor["Anchor Mode (Default Prod Merkle Checkpoints)"]
        Producers["BFT Mode (3f + 1 Validators Opt-In)"]
        StateExec["VeriTrie / libraries/veritrie Verifiable Wasm DB"]
        Standalone -->|"+ --mode anchor"| Anchor
        Anchor -->|"+ --mode bft (N >= 4)"| Producers
        Standalone --> StateExec
        Anchor --> StateExec
        Producers --> StateExec
    end

    subgraph Layer_2 ["Layer 2: Amanah Custody, Prudential Proof & External Anchors"]
        CustodyEngine["7-Compartment Custody & Live CPA Proof of Solvency"]
        WajahahBridge["Wajahah-Hawalah Liquidity Bridge & Netting"]
        BtcL2Anchors["Bitcoin OP_RETURN & EVM Checkpoints"]
        CustodyEngine --> BtcL2Anchors
        WajahahBridge --> BtcL2Anchors
        BtcL2Anchors -.->|External Finality Proof| Producers
    end

    subgraph Layer_3 ["Layer 3: Groups, 3–7 Circles, Badges & Object-Centric Evals"]
        ObjectiveItems["Objective Claims, Bounties & Deals (32B SHA-256 Digests)"]
        WitnessGate["2-Witness Binary Bayyinah Gate (Accredited domain_badge)"]
        CondorcetHalaqa["3–7 Peer Decision Circles / Halaqat & Schulze Condorcet"]
        ObjectiveItems --> WitnessGate
        WitnessGate --> CondorcetHalaqa
        CondorcetHalaqa -.->|State Transitions + IntentPreview| StateExec
    end
```

### 3.1 Layer 1: Native `psinode` Execution Modes (`standalone` → `anchor` → `bft`)
- **`anchor` (default production):** Single-node DWAL with periodic `Merkleizer` checkpoint sealing every `--anchor-interval` commits, emitting offline-verifiable `veritrie.state_proof.v1` (incl. 3-Zone `valueRedacted` commitments), `veritrie.range_proof.v1`, and `veritrie.diff_proof.v1` proofs suitable for external checkpoint anchoring without 4-node cluster ceremony.
- **`standalone` (local dev):** Single-node DWAL execution with zero peer configuration (`127.0.0.1:8080`, producer `"local"`) and automatic crash recovery on restart.
- **`bft` (adversarial opt-in):** Full $3f + 1$ Byzantine Fault Tolerant consensus (`validator_count >= 4`) with **Joint Consensus** validator reconfiguration and per-block durable Merkle root sealing.
- Across all three modes, state transactions execute directly in Wasm against verifiable trie storage (`VeriTrie` / `libraries/veritrie`) with deterministic `cpu-limit` resource accounting (see [`bench/README.md`](../bench/README.md)).

### 3.2 Layer 2: Prudential Custody, *Wajahah* Limits & External State Anchors
- **Sybil Resistance without Volatile Tokens:** Resource capacity comes from `cpu-limit` quotas and anti-Sybil sponsor policies (`creds::configureSponsorPolicy`), never volatile gas coins.
- **Full-Reserve Custody & Non-Custodial Settlement:** Deployments choose explicitly among `SELF_CUSTODY`, `SHURA_CO_CUSTODY`, and `WADIAH_TRUST`, verified continuously by `"cpa-auditor"` attestations (`custody::attestReserve`) and `PrudentialSnapshot` Merkle leaves.
- **Cross-Chain State Anchoring:** Operators fetch sealed `O(log N)` point and range proofs from `POST /native/proof/state` (verifying offline via `tools/verify-merkle-proof.mjs`), commit them to Bitcoin (`OP_RETURN`) or EVM L2s using `tools/checkpoint-anchor.mjs`, and record the resulting external checkpoint via `Producers::recordExternalAnchor`.

### 3.3 Layer 3: *Halaqa* Composable Verifiable-Object Primitives
- **Strict Ban on People-Ranking / Numeric Person-Scoring:** Global human leaderboards and numeric scores (`trust_score` / `precision_score`) are prohibited. Domain authority uses Circle-governed soulbound `domain_badge` credentials (`creds`) with evidence-backed recall (`creds::revokeDomainBadgeByRecall`, `groups::proposeRecall`/`voteRecall`, `quorum >= 2`, target recused) and opt-in single-delegate *Shura* selection (`groups::openDelegateSelection`).
- **Tenant-Isolated, Domain-Agnostic Primitives (Zero Cross-App Coupling):** Aligned apps own their own domain tables and compose with namespace-isolated primitives that emit immutable pull-based receipts:
  - **`staged-tx` (`EvidenceAttestation` → `AttestationReceipt`):** 2-witness *Bayyinah* gate over non-zero 32-byte `subject_digest`s with universal recusal (`conflict_set`) and `creds` domain badge gating, plus `proposeExplicit` / `proposeRicardian` requiring `intent_hash`.
  - **`claims` (`TriageCase` → `TriageReceipt`):** *k*-of-*n* bounded peer triage (`required_approvals >= 2`, conservative `min` within `cap_amount`).
  - **`evals` (`RankingRound` → `RankingReceipt`):** Schulze Condorcet pairwise ranking strictly over 32-byte artifact digests and off-chain tally receipt anchoring (`anchorOffchainRankingReceipt`).
  - **`groups` (`Group` / `Circle`):** Recursive fractal concentric Groups (`MAX_CONCENTRIC_DEPTH = 8`) and persistent **3-to-7 peer Circles (*Halaqat*)** (flexible `1–64`) binding action-scoped `auth-dyn` policies (`bindAuthPolicy`).

```mermaid
flowchart LR
    App["Aligned App Domain Table\n(DamageClaim / BatchCert / Grant / Proposal)"]

    subgraph Primitives["Shared Tenant-Isolated Primitives (namespace-scoped, SHA-256 only)"]
        direction TB
        Staged["staged-tx\nEvidenceAttestation -> AttestationReceipt\n(>=2 badged witnesses, conflict_set)"]
        Claims["claims\nTriageCase -> TriageReceipt\n(k-of-n, min-clamped cap)"]
        Evals["evals\nRankingRound -> RankingReceipt\n(Schulze over 32B digests)"]
    end

    Settle["Downstream Settlement\n(riskpool / custody / payrails / tokens)"]

    App -->|"namespace + 32B digests"| Staged
    App -->|"namespace + 32B digests"| Claims
    App -->|"namespace + >=2 digests"| Evals
    Staged -.->|"pull AttestationReceipt"| App
    Claims -.->|"pull TriageReceipt"| App
    Evals -.->|"pull RankingReceipt"| App
    App -->|"present verified receipt + intent_hash"| Settle
```

---

## 4. Formal Jurisprudential & Mathematical Invariants

### 4.1 Zero-*Riba* Late-Fee Routing & Charity Sink Invariant

**Jurisprudential Constraint:** Under Islamic commercial jurisprudence (AAOIFI Shariah Standard No. 3 and No. 9), any financial penalty imposed on a delinquent debtor or lessee cannot accrue as income to the creditor or lessor.

**Mathematical Definition:**
Let $P_{\text{total}}$ be the total late penalty levied on a delinquent account:

$$
P_{\text{total}} = C_{\text{actual}} + S_{\text{deterrent}}
$$

where $C_{\text{actual}}$ is the verifiable direct cost (requiring either bilateral `lessee_co_signed == true` or an approved `claims::getTriageReceipt`) and $S_{\text{deterrent}}$ is the punitive deterrence surcharge.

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

Inside `packages/user/Lease` (`processLateReturn`), $S_{\text{deterrent}}$ routes unconditionally to `charity_sink_account` (default `"charity"`).

### 4.2 Binary *Bayyinah* (Dual-Witness Evidentiary Gate)

**Jurisprudential Constraint:** Claims and beneficiary eligibility require confirmation by at least two independent, domain-qualified witnesses (*Shahidayn ‘Adlayn*, Qur'an 2:282; AAOIFI Standard No. 5) without global numeric people-ranking.

**Mathematical Definition:**
Let an evidentiary submission $E$ consist of a cryptographic digest $H(M)$. For $E$ to unlock state execution in `StagedTx` or `Claims`:

$$
\text{WitnessSet}(E) = \{ w_i \in \text{Accounts} \mid \text{VerifySig}(w_i, H(M)) = \text{true} \land w_i \notin \text{ConflictSet}(E) \}
$$

$$
\forall w_i \in \text{WitnessSet}(E): \quad \text{HasActiveDomainBadge}(w_i, \text{domain}(E)) = \text{true}
$$

$$
\text{Status}(E) = \begin{cases}
\text{Approved}, & \text{if } |\text{WitnessSet}(E)| \ge 2 \\
\text{PendingWitnessQuorum}, & \text{otherwise}
\end{cases}
$$

*(Circle-governed badges and recalls are recorded in `packages/system/Credentials` via `DomainBadgeTable`, `AuthorizedIssuerTable`, and `AuthorizedIssuerCircleTable`.)*

### 4.3 Tangible Asset Floor & Secondary Market Debt Trading (*Bay‘ al-Dayn*)

**Jurisprudential Constraint:** Secondary trading of blended Sukuk/RWA pools at market-determined prices is permissible **if and only if** tangible assets (*A‘yan*) and usufruct rights (*Manafi‘*) constitute at least 51% of the underlying asset base (AAOIFI Standard No. 17 & No. 21).

**Mathematical Definition:**
Let an RWA token series $S$ have total asset valuation $V(S) = V_{\text{tangible}} + V_{\text{receivables}} + V_{\text{cash}}$, attested by an accredited `"rwa-appraiser"` (`appraiser_attestation_hash`):

$$
\text{TangibleRatio} = \left\lfloor \frac{V_{\text{tangible}} + V_{\text{usufruct}}}{V(S)} \times 10{,}000 \right\rfloor
$$

**Authoritative Order Book Enforcement in `TokenSwap`:**

$$
\text{AllowTrade}(P_{\text{order}}, P_{\text{par}}) = \begin{cases}
\text{true}, & \text{if } \text{TangibleRatio} \ge 5100 \\
\text{true}, & \text{if } \text{TangibleRatio} < 5100 \land P_{\text{order}} = P_{\text{par}} \\
\text{false}, & \text{if } \text{TangibleRatio} < 5100 \land P_{\text{order}} \ne P_{\text{par}}
\end{cases}
$$

### 4.4 Co-Owner Right of First Refusal (*Haqq al-Shuf‘ah*)

**State Machine Implementation:**
When a fractional co-owner lists $N$ units of `TokenId` in `TokenSwap` at timestamp $T_{\text{list}}$, an exclusive pre-emption window (`priority_window`, contract field `rofr_window_sec`) enforces:

$$
W_{\text{priority}} = [T_{\text{list}}, \; T_{\text{list}} + \text{PriorityWindow})
$$

$$
\text{CanFill}(\text{Buyer}, t) = \begin{cases}
\text{true}, & \text{if } t \ge T_{\text{list}} + \text{PriorityWindow} \\
\text{true}, & \text{if } t < T_{\text{list}} + \text{PriorityWindow} \land \text{Balance}(\text{Buyer}, \text{TokenId}) > 0 \\
\text{false}, & \text{otherwise}
\end{cases}
$$

### 4.5 Continuous Prudential Custody, Anti-Commingling & *IntentPreview* (`custody`, `muabase.intent.v1`)

1. **7-Compartment Segregation (`custody`):** `WADIAH_DEPOSIT`, `ZAKAT_TRUST`, `WAQF_CORPUS`, `TAKAFUL_POOL`, `ESCROW_ADL`, `OPERATOR_OPS`, and `CHARITY_SINK` isolate liabilities by compartment. Cross-transfers from trust compartments to `OPERATOR_OPS`, withdrawals from `WAQF_CORPUS`/`ESCROW_ADL`, or transfers out of `ZAKAT_TRUST`/`CHARITY_SINK` abort deterministically.
2. **Continuous Solvency Circuit Breakers:** For liabilities $L > 0$, verified CPA reserves $R$, and attestation age $\Delta t$:

   $$
   \text{SolvencyStatus} = \begin{cases}
   \text{SOLVENT}, & \text{if } R \ge L \land \Delta t \le \text{maxAge} \\
   \text{FROZEN SHORTFALL}, & \text{if } R < L \\
   \text{FROZEN STALE}, & \text{otherwise}
   \end{cases}
   $$

   During `FROZEN_SHORTFALL` or `FROZEN_STALE`, deposits and `OPERATOR_OPS` fee withdrawals revert, while depositor withdrawals from `WADIAH_DEPOSIT` and `UNILATERAL_USER_EXIT` remain open.
3. **Explicit Pre-Flight Intent (`muabase.intent.v1`):** Clients serialize a deterministic canonical payload (`service`, `action`, `custody_mode`, `reversibility`, sorted `params`, exact integer `flows`) into a 32-byte SHA-256 `intent_hash`, separating `system_guarantees` from `user_choices` prior to signing.

---

## 5. The Inter-Chain `Wajahah-Hawalah` Liquidity Bridge

In trade credit networks and inter-node settlement, Muabase implements the **`Wajahah-Hawalah` Bridge** in `packages/user/Netting`, deriving synthetic credit lines from verified 90-day settled commercial volume, an explicit `clearing_audit_hash` (attested by the corridor counterparty or an accredited `"amanah-custodian"` badge holder), and locked endowment reserves (`Waqf`).

### 5.1 The Mathematical Credit Limit Formula

$$
L_{A \to B} = \min \left( \alpha \cdot V_{\text{settled}}(A)_{90\text{d}} \cdot (1 - D_A)^k, \; \beta \cdot R_{\text{Waqf}}(A) \right)
$$

Where $V_{\text{settled}}(A)_{90\text{d}}$ is 90-day settled volume, $D_A = \frac{\sum \text{Disputed Volume}}{\sum \text{Total Volume}} \in [0, 1)$, $k = 2.0$, $R_{\text{Waqf}}(A)$ is locked endowment reserve, $\alpha = 0.25$, and $\beta = 1.0$.

### 5.2 Bilateral Set-Off & Multilateral Clearing (*Muqassah*)

On-chain, `packages/user/Netting` enforces deterministic bilateral invoice set-off via `executeBilateralNetting(invoice_1_id, invoice_2_id)` over `registerInvoice` obligations; multi-party clearing cycles $C = (v_1, \dots, v_n, v_1)$ reduce to pairwise set-offs by $\Delta_{\text{clear}} = \min_{(u, v) \in C} B_{uv}$ at $0\%$ interest and $0\%$ factoring fee.

---

## 6. Software-as-Free-Speech & Continuous Prudential Proof

> [!NOTE]
> **Not Legal Advice:** This section describes software design properties intended to separate open-source publication from custodial intermediation and to enforce verifiable prudential safeguards when deployments elect custody. Formal regulatory classification (including under NYDFS `23 NYCRR § 200`, US federal securities law, and money-transmission rules) depends on deployment jurisdiction, governance structure, and operator conduct. Consult independent legal counsel.

### 6.1 Beyond Paper Licensing (`doc/REGULATORY_THESIS.md`)

Legacy paper-licensing regimes such as NYDFS BitLicense (`23 NYCRR § 200`) fail both institutions and depositors because they rely on stale point-in-time PDF audits, allow balance-sheet commingling and silent rehypothecation, and freeze institutions only after insolvency—trapping innocent depositors.

Muabase pairs **Software-as-Free-Speech** with **Continuous Prudential Proof**:
1. **Zero Protocol-Author Keys & Zero Rent:** Open-source publication includes zero admin keys, zero custodial overrides, and zero native speculative utility tokens (compute uses `cpu-limit` quotas and `creds` sponsor policies).
2. **Explicit Custody Choice (`SELF_CUSTODY`, `SHURA_CO_CUSTODY`, `WADIAH_TRUST`):**
   - `SELF_CUSTODY` / `EXTERNAL_ATTESTED` (`Payrails`): Client-authorized Bitcoin Taproot Miniscript, EVM Safe, Solana Squads, and Stripe Connect destination splits with 0 operator keys.
   - `SHURA_CO_CUSTODY` & `WADIAH_TRUST` (`Custody`): 7 anti-commingling compartments, live CPA Merkle Proof of Solvency, asymmetric shortfall/stale freezes keeping user exits open, automated *Taṭhīr* to `"charity"`, and 2-of-3 *Shura* / *Mīrāth* recovery.
3. **Governed Commercial Splits (`<= 500 bps` SaaS Ceiling):** `Lease` and `Payrails` cap operator SaaS fees at `MAX_GOVERNED_SAAS_FEE_BPS = 500` (`COMMERCIAL_93_4_3` default: 93% owner / 4% mutual risk pool / 3% operator).
4. **Circle-Governed Domain Badges (Zero Numeric People-Scoring):** `Credentials` (`creds`) stores non-transferable, recallable `domain_badge` authorizations (`Ikhtisas`)—never global numeric `trust_score` or `precision_score` rankings.

---

## 7. Headless Commerce Architecture & Reactive SDK

The Muabase Headless Commerce SDK (`@muabase/headless-sdk`) enables frontend applications (Next.js, React Native, Vite) and strict-CSP `sites` signing consoles to surface `IntentPreview` (`muabase.intent.v1`), call Wasm service actions, and subscribe to reactive table queries directly without intermediate API servers.

### 7.1 P2P Rental Lifecycle Example

```mermaid
sequenceDiagram
    autonumber
    actor Lender as Lender (Asset Owner)
    actor Borrower as Borrower (Renter)
    participant Client as Frontend (@muabase/headless-sdk + IntentPreview)
    participant Psibase as Wasm DB (tokens + lease + claims + riskpool)
    participant Stripe as Stripe Connect / Payrails

    Lender->>Client: List Asset (Day Rate: $45, Appraiser Attested)
    Client->>Psibase: client.tokens.configureAssetPool(rwa-appraiser attestation)
    Psibase-->>Client: Asset Pool Registered (#1042)

    Borrower->>Client: Book Rental (4 Days, $180 Gross) & Review IntentPreview
    Borrower->>Client: Capture Pre-Condition Photos + Sign intent_hash
    Client->>Psibase: client.lease.createLease(intentHash, preConditionEvidenceHash)
    Client->>Psibase: client.payrails.generateSplitIntent(93% / 4% / 3%, EXTERNAL_ATTESTED)
    Psibase->>Stripe: Deterministic Split (93% Owner / 4% Risk Pool / 3% SaaS <= 500 bps)
    Stripe-->>Borrower: Card / Apple Pay Confirmation
    Psibase-->>Client: Lease Status: Active

    Borrower->>Client: Return Asset + Capture Post-Condition Photos
    Client->>Psibase: client.lease.confirmCleanReturn(postConditionEvidenceHash)
    alt Clean Return
        Lender->>Client: Acknowledge Condition
        Psibase-->>Lender: Clean Return Receipt / Settlement Finalized
    else Damaged Asset
        Lender->>Client: File Damage Claim ($250 repair)
        Client->>Psibase: client.claims.submitTriageCase(evidenceDigests, capAmount)
        Note over Psibase: Peer Triage (claims) + Dual-Witness Badge Gate (staged-tx)
        Psibase->>Psibase: client.riskpool.disburseTriagedPayout(triageCaseId)
        Psibase-->>Lender: $250 Repair Disbursed
    end
```

---

## 8. Summary of Service Directory Structure

The **15 canonical Wasm protocol services** (with `packages/user/Branding` serving solely as an internal host-name utility for upstream `Homepage`/`Supervisor`/`Sites`):

- `packages/system/StagedTx` (`staged-tx`): Ricardian contracts, `proposeExplicit` / `proposeRicardian` with `intent_hash`, tenant-isolated 2-witness `EvidenceAttestation` → `AttestationReceipt` (`witness_quorum >= 2`), zero-PII humanitarian remittance + *Qabd* confirmation (`confirmQabdReceipt`), and multi-sig transaction pipeline.
- `packages/system/AuthDelegate` (`auth-delg`): Scoped WebAuthn P-256 passkeys, immutable `principal_lock` (`EndowmentPolicyTable` with `intent_hash`), and timelocked scholar-attested `proposeTargetMigration` / `executeTargetMigration`.
- `packages/system/Credentials` (`creds`): Circle-governed non-transferable `domain_badge` (`Ikhtisas`) credentials, `authorizeIssuerCircle`, evidence-backed `revokeDomainBadgeByRecall`, and anti-Sybil `SponsorPolicyTable` onboarding quotas (zero global numeric person-scoring).
- `packages/user/Custody` (`custody`): Full-reserve 7-compartment *Wadi‘ah Yad Amanah* custody (`WADIAH_DEPOSIT`, `ZAKAT_TRUST`, `WAQF_CORPUS`, `TAKAFUL_POOL`, `ESCROW_ADL`, `OPERATOR_OPS`, `CHARITY_SINK`), live CPA Merkle Proof of Solvency, shortfall/stale circuit breakers keeping user withdrawals open, *Taṭhīr* float purification to `"charity"`, and 2-of-3 *Shura*/*Mīrāth* recovery.
- `packages/user/Groups` (`groups`): Fractal concentric Groups (`MAX_CONCENTRIC_DEPTH = 8`) and bounded 3–7 peer Circles (`1–64`), action-scoped `auth-dyn` policies (`bindAuthPolicy`), evidence-gated recall, and opt-in *Shura* delegation.
- `packages/user/Tokens` (`tokens`): `asset_pool` (`AssetPoolConfig`) metadata, investor count limits, 51% `tangible_floor` (`tangible_ratio_bps >= 5100`), accredited `"rwa-appraiser"` attestation, and optional `required_domain_badge` gating.
- `packages/user/Lease` (`lease`): Short-term `lease` rental & progressive `equity_lease` with governed `protocol_saas_fee_bps <= 500`, `intent_hash`, bilateral or `claims` triage restitution, and non-profiteering `charity_sink` penalty routing.
- `packages/user/RiskPool` (`riskpool`): `risk_pool` mutual risk pool with verified `claims::getTriageReceipt` payouts (`disburseTriagedPayout`) and epoch surplus rebates.
- `packages/user/Claims` (`claims`): Tenant-isolated *k*-of-*n* bounded peer triage (`TriageCase` → pull-based `TriageReceipt`, `claim_council`).
- `packages/user/Evaluations` (`evals`): Tenant-isolated Schulze Condorcet pairwise ranking rounds over 32-byte artifact digests and off-chain tally receipt anchoring (`RankingRound` → `RankingReceipt`; zero people-ranking).
- `packages/user/Netting` (`netting`): Bilateral B2B invoice clearing (`registerInvoice`, `executeBilateralNetting`), `liquidity_bridge` credit limits (`computeWajahahLimit` with `clearing_audit_hash` and `"amanah-custodian"` badge), and `fx_bridge` corridor discovery.
- `packages/user/Yields` (`yields`): Continuous half-life vesting streams (`StreamTable`) using deterministic `u128` fixed-point math (zero `f64`), composed with `custody` and `auth-delg` for cooperative yield stabilization.
- `packages/user/Payrails` (`payrails`): Non-custodial Bitcoin Taproot, EVM Safe, Solana Squads, Stripe Connect, zero-fee `ZAKAT_TAMLIK_100` (verified *Qabd*), and bounty payout intents with `settlement_track`, `intent_hash`, and double-entry compliance receipts (`payrails`).
- `packages/user/Waqf` (`waqf`): Perpetual corpus-locked *Waqf* endowment (`waqf`) with immutable *shurut* periodic tranche caps, explicit `intent_hash` & `include_proposer_approval`, quorum/`cpa-auditor` yield attestation, and 2-of-3 board key recovery.
- `packages/user/Escrow` (`escrow`): Scholar-attested *Istisna'* / *Mudarabah* milestone `escrow` state machine backed by `tokens` (`SELF_CUSTODY`) or `custody` (`ESCROW_ADL`), explicit `intent_hash`, dispute freeze, and 2-of-3 *Tahkim* arbitration.
- *Supporting Infrastructure:* `packages/system/Producers` (`producers`), `packages/user/Nft` (`nft`), `packages/user/TokenSwap` (`token-swap`), `packages/user/Branding` (upstream host-name utility only), `packages/user/Studio/ui`, `rust/muabase_core`, `sdk/headless-sdk`, `tools/muabase-cli`, `tools/muabase-mcp`, `tools/verify-merkle-proof.mjs`, and `tools/checkpoint-anchor.mjs`.

---

## 9. Reference Apps & Blueprints (8 Guides)

| Blueprint | Category | Core Services | Guide |
|---|---|---|---|
| **P2P Rental Marketplace** | `marketplace` | `tokens`, `lease`, `payrails`, `riskpool`, `claims`, `staged-tx`, `creds`, `custody` | [`blueprints/fashion-guild.md`](../blueprints/fashion-guild.md) |
| **Verified Dining & Pairwise Curation** | `curation` | `staged-tx`, `evals`, `lease`, `creds`, `payrails`, `groups`, `auth-delg` | [`blueprints/beli-competitor.md`](../blueprints/beli-competitor.md) |
| **Real Estate & Solar Cooperative** | `cooperative` | `tokens`, `yields`, `auth-delg`, `netting`, `custody`, `creds` | [`blueprints/mizanvest.md`](../blueprints/mizanvest.md) |
| **Principal-Protected Forecasting** | `forecasting` | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds`, `payrails`, `custody` | [`blueprints/irfan-markets.md`](../blueprints/irfan-markets.md) |
| **Zero-Fee Humanitarian & Zakat Corridor** | `humanitarian` | `netting`, `staged-tx`, `payrails`, `creds` | [`blueprints/humanitarian-corridor.md`](../blueprints/humanitarian-corridor.md) |
| **Programmable Waqf & Masjid Treasury OS** | `endowment` | `waqf`, `groups`, `auth-delg`, `staged-tx`, `evals`, `payrails`, `creds`, `custody` | [`blueprints/waqf-masjid-treasury.md`](../blueprints/waqf-masjid-treasury.md) |
| **Milestone Escrow & 2-of-3 Arbitration** | `b2b-escrow` | `escrow`, `staged-tx`, `creds`, `custody` | [`blueprints/escrow-tahkim.md`](../blueprints/escrow-tahkim.md) |
| **Amanah Full-Reserve & Shura Cooperative** | `custody` | `custody`, `creds`, `groups`, `staged-tx`, `payrails`, `waqf` | [`blueprints/amanah-cooperative.md`](../blueprints/amanah-cooperative.md) |
