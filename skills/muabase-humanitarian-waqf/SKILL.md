---
name: muabase-humanitarian-waqf
description: Implement zero-fee Zakat Tamlik 100% humanitarian corridors, zero-PII dual-witness Asnaf attestations, programmable Waqf & Masjid Treasury OS (waqf), and Muamalat Tahkim milestone escrow (muamalat). Use when building charitable, endowment, remittance, or arbitration workflows on Muabase.
---

# Muabase Humanitarian Corridor, Waqf Treasury & Tahkim Skill

Use this skill for high-assurance institutional & charitable workflows governed by strict non-extractive invariants.

## 1. Zero-Fee Zakat Tamlik & Humanitarian Corridors

- **Canonical Services**: `"netting"` (bridge corridor discovery), `"staged-tx"` (zero-PII dual-witness `asnaf_gate`), `"ext-vault"` (`ZAKAT_TAMLIK_100` split).
- **Mandatory Invariants**:
  - `protocolFeeDeduction` **MUST be `0`** (`Tamlik Violation` otherwise).
  - Optional `sadaqahTipAmount` routes separately to `infraOpsVault` / `"waqf-sadaqah"` to cover gas and FX spreads.
  - `recipientCommitmentHash` and `nonCommercialPersonalDeclarationHash` must be 64-hex-char SHA-256 digests. **Zero beneficiary PII** (no names, addresses, or plaintext IBANs on-chain).
  - `corridorJurisdiction` must be uppercase ISO-3166-1 alpha-2 (e.g. `"TR"`, `"AE"`, `"UA"`, `"UZ"`).
  - `asnafCategory` must be one of `"FUQARA"`, `"MASAKIN"`, `"GHARIMIN"`, `"IBN_AL_SABIL"`, `"GENERAL_SADAQAH"`.
  - Humanitarian witnesses require `trust_score >= 8000`, `precision_score >= 8000`, and active soulbound `domain_badge = "humanitarian-verifier"`, with `witnessQuorum >= 2`.

## 2. Programmable Waqf & Masjid Treasury OS (`"waqf"`)

- Core actions: `createEndowment`, `recordYieldInflow`, `proposeDisbursement`, `approveDisbursement`, `proposeKeyRecovery`, `approveKeyRecovery`.
- Enforces *Hifz Asl al-Waqf* principal preservation lock (`"auth-delg"` `setEndowmentPolicy`), donor *shurut* caps, and 2-of-3 board quorum.
- Amounts use integer minor units (cents).

## 3. Commercial Muamalat & Native Tahkim (`"muamalat"`)

- Core actions: `registerTemplate`, `createContract`, `fundEscrow`, `releaseMilestone`, `raiseDispute`, `castTahkimVote`.
- Supports scholar-attested *Istisna'* / *Mudarabah* milestone escrow with 2-of-3 *Tahkim* arbitration.

## Reference Quickstarts

- `doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md`
- `doc/WAQF_MASJID_TREASURY_QUICKSTART.md`
- `doc/MUAMALAT_TAHKIM_QUICKSTART.md`
