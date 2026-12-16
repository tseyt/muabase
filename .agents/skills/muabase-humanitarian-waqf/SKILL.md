---
name: muabase-humanitarian-waqf
description: Implement zero-fee Zakat Tamlik 100% humanitarian corridors, zero-PII dual-witness Asnaf attestations, programmable Waqf & Masjid Treasury OS (waqf), and Muamalat Tahkim milestone escrow (escrow). Use when building charitable, endowment, remittance, or arbitration workflows on Muabase.
---

# Muabase Humanitarian Corridor, Waqf Treasury & Tahkim Skill

Use this skill for high-assurance institutional & charitable workflows governed by strict non-extractive invariants.

## 1. Zero-Fee Zakat Tamlik & Humanitarian Corridors

- **Canonical Services**: `"netting"` (bridge corridor discovery), `"staged-tx"` (zero-PII dual-witness `asnaf_gate`), `"payrails"` (`ZAKAT_TAMLIK_100` split).
- **Mandatory Invariants**:
  - `protocolFeeDeduction` **MUST be `0`** (`Tamlik Violation` otherwise).
  - Optional `sadaqahTipAmount` routes separately to `infraOpsVault` / `"charity"` to cover gas and FX spreads.
  - `recipientCommitmentHash` and `nonCommercialPersonalDeclarationHash` must be 64-hex-char SHA-256 digests. **Zero beneficiary PII** (no names, addresses, or plaintext IBANs on-chain).
  - `corridorJurisdiction` must be uppercase ISO-3166-1 alpha-2 (e.g. `"TR"`, `"AE"`, `"UA"`, `"UZ"`).
  - `asnafCategory` must be one of `"FUQARA"`, `"MASAKIN"`, `"GHARIMIN"`, `"IBN_AL_SABIL"`, `"GENERAL_SADAQAH"`.
  - Humanitarian witnesses require `trust_score >= 8000`, `precision_score >= 8000`, and active soulbound `domain_badge = "humanitarian-verifier"`, with `witnessQuorum >= 2`.

## 2. Perpetual Endowment (`"waqf"`) & 3-Fund Treasury Segregation

- Core actions: `createEndowment`, `recordYieldInflow`, `proposeDisbursement`, `approveDisbursement`, `proposeKeyRecovery`, `approveKeyRecovery`, `configurePeriodPolicy`, `proposeYieldAttestation`, `approveYieldAttestation`, `attestYieldAsAuditor`, `releasePeriodTranche`.
- **3-fund segregation rule** (never unlock endowment corpus inside `"waqf"`):
  - **Perpetual Endowment (locked corpus, yield-only spend):** `"waqf"` + `"auth-delg"` (`principal_lock`).
  - **Spendable Operating Treasury (principal spendable by board quorum):** compose `"groups"` + `"auth-dyn"` + `"staged-tx"` + `"tokens"` / `"payrails"`; route `"waqf"` yield tranches into the operating account via `PeriodPolicy.tranche_sink_account` as a one-way *shurut*-capped faucet.
  - **Zakat / Restricted Relief (100% pass-through, 0% fee):** `"staged-tx"` (`asnaf_gate`) + `"payrails"` (`ZAKAT_TAMLIK_100`).
- Amounts use integer minor units (cents).

## 3. Commercial Muamalat & Native Tahkim (`"escrow"`)

- Core actions: `registerTemplate`, `createContract`, `fundEscrow`, `releaseMilestone`, `raiseDispute`, `castTahkimVote`.
- Supports scholar-attested *Istisna'* / *Mudarabah* milestone escrow with 2-of-3 *Tahkim* arbitration.

## Reference Quickstarts

- `blueprints/humanitarian-corridor.md`
- `blueprints/waqf-masjid-treasury.md`
- `blueprints/escrow-tahkim.md`
