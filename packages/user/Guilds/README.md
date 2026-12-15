# Guilds, Subgroups, & Objective Evaluations

## 1. Architectural Purpose & Reconfiguration

In Muabase, `Guilds`, `Subgroups`, `StagedTx`, `ClaimCouncil`, and `Evaluations` have been decoupled from subjective people-ranking mechanisms (e.g., `Fractals`) and refactored into **small, tenant-isolated, domain-agnostic verification primitives**.

Instead of hardcoding vertical-specific tables or ranking human individuals, any aligned app owns its own strongly-typed domain schema (e.g., rental damage claims, supply-chain batch certificates, research grants, RWA proposals, or technical deliverables) and composes with three pull-based receipt primitives under its own `namespace`:
- **`staged-tx` (`EvidenceAttestation` → `AttestationReceipt`):** 2-witness *Bayyinah* gate over non-zero 32-byte `subject_digest`s.
- **`claims` (`TriageCase` → `TriageReceipt`):** *k*-of-*n* bounded peer triage (`required_approvals >= 2`, voter recusal outside `conflict_set`, conservative `min` within `cap_amount`).
- **`evals` (`RankingRound` → `RankingReceipt`):** Deterministic Schulze Condorcet pairwise ranking over 32-byte artifact digests.

---

## 2. The 5–7 Peer Review Committee Model (*Halaqa al-Tahkim*)

```mermaid
graph TD
    Submission["App Artifact Digest H(M)\n+ Namespace + Conflict Recusal Set"]
    Witnesses["staged-tx: 2-Witness Bayyinah Gate\nAttestationReceipt (quorum >= 2)"]
    Triage["claims: Bounded Peer Triage\nTriageReceipt (min within cap)"]
    Condorcet["evals: Schulze Condorcet Round\nRankingReceipt (artifact digests only)"]
    Execution["Downstream App Service Pulls Receipt:\nMutualShield / Escrow / Tokens / Custom App"]

    Submission --> Witnesses
    Witnesses --> Triage
    Witnesses --> Condorcet
    Triage --> Execution
    Condorcet --> Execution
```

### 2.1 Pod Structure & Quorum Rules
1. **Size Constraint:** Each review pod (`Subgroup`) contains between **5 and 7 active evaluators**. This odd-numbered cardinality guarantees non-deadlocking consensus while maintaining high conversational intimacy and audit rigor.
2. **Domain Competence (*Ikhtisas*):** Evaluators in a triage pod must possess an active, non-transferable domain competence credential (`domain_badge`, recorded in `Credentials` as `IkhtisasTag`) matching the claim's domain (e.g., luxury garment inspection, automotive diagnostics, commercial real estate appraisal).
3. **Probity & Trust Score (*‘Adalah*):** Evaluators must maintain a reliability score `trust_score >= 8000` (80th percentile reliability, recorded in `Credentials` as `AdalahScore >= 8000`).

### 2.2 Objective Ranking vs. Human Ranking
- **Strict Prohibition:** No human account may ever be submitted as a candidate in an `Evaluations` (`evals`) ranking round.
- **Candidate Domain:** Every candidate in a namespace-scoped `RankingRound` is strictly a non-zero 32-byte SHA-256 artifact digest:

  $$
  C = \{ h_1, h_2, \dots, h_m \} \quad \text{where } h_i \in \{0,1\}^{256} \setminus \{0^{256}\}
  $$

- **Rank Ordering:** Evaluators outside `conflict_set` submit pairwise preferences `(winner_digest > loser_digest)` based on objective metrics. Finalizing the round emits an immutable `RankingReceipt` computed via the Schulze method in `evals`.

---

## 3. Operational Workflows

### 3.1 P2P Rental Damage Triage (*Tahkim*)
1. A borrower returns a designer dress or camera gear with documented tears or sensor failure.
2. The lender files a claim with before/after photo hashes and a certified repair quote.
3. Once 2 independent witnesses confirm the evidentiary integrity (`Bayyinah`), the claim is dispatched to a 5-member `DamageTriagePod` (`claim_council`).
4. The pod votes on the payout tier (100% repair cost, 50% shared wear-and-tear, or claim dismissed).
5. Upon quorum, `MutualShield` (`mutual_shield`) instantly disburses the funds from the guild's protection pool.

### 3.2 RWA Syndication & Family Office Due Diligence
1. A sponsor proposes fractionalizing a \$500,000 commercial equipment fleet.
2. The legal wrapper hash (Delaware/Wyoming Series LLC) and UCC-1 filing hash are submitted.
3. A 7-member `InvestmentCommitteePod` audits asset title, tangible asset backing ratio ($\ge 51\%$), and custodian SLA.
4. The committee approves the asset series registration (`asset_pool` / `RwaSeriesConfig`) in `packages/user/Tokens`.

---

## 4. Dual-Locale Terminology Reference

| Canonical Code Key | Institutional Term | Muamalat / Jurisprudence Term | Functional Role in System |
| :--- | :--- | :--- | :--- |
| `guild` | **Merchant Guild** | *Niqabah / Sharikah* | Autonomous business cooperative |
| `subgroup` | **Review Pod / Subgroup** | *Halaqa (pl. Halaqat)* | 5–7 peer evaluation committee |
| `claim_council` | **Triage Committee** | *Majlis al-Tahkim* | Arbitration and claim dispute council |
| `evals` | **Objective Evaluation & Bounty** | *Ju‘alah & Taqyim al-A‘mal* | Condorcet ranking of verified work items |
| `trust_score` | **Reliability & Audit Score** | *‘Adalah* | Non-transferable probity / reliability score |
| `domain_badge` | **Domain Competence Badge** | *Ikhtisas* | Non-transferable domain specialization tag |
| `asset_pool` | **Asset Series Config** | *Sukuk / Musharakah* | Fractional RWA pool specification |
