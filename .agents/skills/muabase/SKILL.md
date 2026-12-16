---
name: muabase
description: Build, query, and audit zero-middleware applications on Muabase (Triedent Wasm-in-Database OS on psibase). Use whenever writing @muabase/headless-sdk code, querying Triedent tables via GraphQL, dispatching Wasm service actions, validating commercial invariants (93/4/3 splits, >= 5100 bps tangible floor, dual-witness SHA-256 gates), or translating between institutional and Fiqh al-Mu'amalat locales.
---

# Muabase Core Agent Skill

Muabase is a verifiable, real-time backend built on `psibase` and memory-mapped Trie storage (`Triedent` + `libraries/muabase_db`). Frontends connect directly to `psinode` via GraphQL, reactive SSE, and Wasm actions without intermediate application servers.

## 1. Use the Muabase MCP Server or Unified CLI First

Never reinvent escrow ledgers, split math, Merkle proofs, or real-time sync from scratch. If the `muabase` MCP server is connected, prefer its tools:
- `muabase_scaffold_app` — Generate a complete zero-middleware project (`rental`, `dining`, `coop`, `forecasting`, `humanitarian`, `waqf`, `escrow`, `blank`) in 1 call.
- `muabase_list_services` — Confirm exact canonical Wasm service slugs, tables, and actions.
- `muabase_get_invariants` — Confirm unit scales (`bps`, 4-decimal `{ value }`, integer cents) and invariants.
- `muabase_translate_term` — Map institutional or *Fiqh al-Mu‘amalat* labels back to canonical Wasm slugs.
- `muabase_compute_split` — Exact integer math for `COMMERCIAL_93_4_3` and `ZAKAT_TAMLIK_100`.
- `muabase_hash_evidence` — Generate 32-byte `0x`-prefixed SHA-256 Ricardian / zero-PII digests.
- `muabase_validate_action` / `muabase_call_action` — Pre-flight validate invariants and dispatch to `psinode`.
- `muabase_query_graphql` — Query live Triedent tables directly.
- `muabase_verify_merkle_proof` — Offline cryptographic verification of `muabase.dwal_merkle.v1` proofs.

Or use the zero-dependency JSON-first CLI directly:
```bash
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template rental --json
node tools/muabase-cli/bin/muabase.mjs doctor --json
```

## 2. Canonical Wasm Service Slugs (Never Hallucinate)

Always use these exact 15 string literals (never use presentation labels like `"ijarah"` or `"bayyinah"` as service names):

| Wasm Service Slug | Primary Tables | Key Actions |
| :--- | :--- | :--- |
| `"tokens"` | `AssetPoolTable` | `configureAssetPool`, `credit`, `debit` |
| `"lease"` | `LeaseTable` | `createLease`, `settleLeasePayment`, `confirmCleanReturn`, `processLateReturn`, `settleCancellation` |
| `"staged-tx"` | `EvidenceAttestationTable`, `AttestationReceiptTable` | `propose`, `accept`, `reject`, `execute`, `proposeEvidenceAttestation`, `attestEvidence`, `verifyEvidenceQuorum`, `getAttestationReceipt`, `proposeRemittanceAttestation`, `attestBeneficiaryCommitment` |
| `"evals"` | `RankingRoundTable`, `RankingReceiptTable` | `create`, `start`, `propose`, `attest`, `close`, `createRankingRound`, `recordPairwiseVote`, `finalizeRankingRound`, `getRankingReceipt` |
| `"claims"` | `TriageCaseTable`, `TriageReceiptTable` | `submitTriageCase`, `voteTriageCase`, `getTriageReceipt` |
| `"riskpool"` | `RiskPoolTable` | `contribute`, `disbursePayout`, `distributeSurplus` |
| `"payrails"` | `SplitIntentTable` | `generateSplitIntent`, `generateInvestmentIntent`, `createZakatRemittanceSplit`, `confirmRemittanceSettlement` |
| `"netting"` | `InvoiceNettingTable`, `BridgeCorridorTable` | `executeBilateralNetting`, `registerBridgeLiquidityDesk`, `updateBridgeCorridorSpread` |
| `"yields"` | `StreamTable` | `create`, `deposit`, `claim`, `delete`, `recordGrossRevenue`, `distributeCoopYield`, `allocateYieldStake`, `claimYieldReward` |
| `"auth-delg"` | `EndowmentPolicyTable` | `setEndowmentPolicy` |
| `"creds"` | `CredentialTable` | `authorizeIssuer`, `issueDomainBadge`, `updateTrustScore`, `updatePrecisionScore` |
| `"waqf"` | `EndowmentTable`, `PeriodPolicyTable`, `YieldAttestationTable`, `PeriodLedgerTable` | `createEndowment`, `recordYieldInflow`, `proposeDisbursement`, `approveDisbursement`, `proposeKeyRecovery`, `approveKeyRecovery`, `configurePeriodPolicy`, `proposeYieldAttestation`, `approveYieldAttestation`, `attestYieldAsAuditor`, `releasePeriodTranche` |
| `"escrow"` | `ContractTable` | `registerTemplate`, `createContract`, `fundEscrow`, `releaseMilestone`, `raiseDispute`, `castTahkimVote` |
| `"branding"` | `TerminologyDictionaryTable` | `setNetworkName`, `setTerminologyLocale` |
| `"groups"` | `GroupTable`, `GroupMemberTable`, `CircleTable`, `CircleCallTable`, `AuthPolicyBindingTable`, `RecallCaseTable`, `DelegateSelectionTable` | `createGroup`, `addGroupMember`, `removeGroupMember`, `createCircle`, `addCircleMember`, `partitionGroupIntoCircles`, `startCircleCall`, `closeCircle`, `bindAuthPolicy`, `proposeRecall`, `voteRecall`, `openDelegateSelection`, `optInCandidate`, `voteDelegate` |

## 3. Hardcoded Mathematical Invariants

1. **Basis Points (`bps`)**: `100% = 10000 bps`, `51% = 5100 bps`. `tangibleRatioBps` MUST be `>= 5100` (otherwise reverts with `Bay' al-Dayn Violation`).
2. **Integer Units (Zero Floats)**:
   - `"tokens"` & `"lease"`: `{ value: Math.round(amountUsd * 10000) }` (4 decimal places).
   - `"payrails"`, `"waqf"`, `"escrow"`: integer minor units (e.g. cents: `$100.00 = 10000`).
3. **Commercial Split (`COMMERCIAL_93_4_3`)**: `9300 bps` Owner / `400 bps` `riskpool` / `300 bps` SaaS Operator using exact integer math.
4. **Zero-Fee Zakat Split (`ZAKAT_TAMLIK_100`)**: `100%` of `zakatPrincipalAmount` to `recipientBridgeVault` (`protocolFeeDeduction === 0` or panics with `Tamlik Violation`). Optional separate `sadaqahTipAmount` funds gas/FX.
5. **Dual-Witness & Zero-PII**: `witnessQuorum >= 2`; all `*Hash` fields are 64 hex chars (32-byte SHA-256). Never store beneficiary PII on-chain.
6. **Charity Sink Default**: `charitySinkAccount` defaults to `"charity"`. Creditors never profit from punitive late fees.
7. **Zero People-Ranking & 3–7 Peer Circles**: `"evals"` Condorcet tournaments rank objective deliverables/venues/claims only — never global human leaderboards. `"groups"` defaults deliberation Circles to `3–7` peers (flexible `1–64`, `MAX_CONCENTRIC_DEPTH = 8`) with evidence-gated binary recall (`quorum >= 2`, target recused) and opt-in *Shura* single-delegate selection.

## 4. Standard `@muabase/headless-sdk` Pattern

```ts
import { createMuabaseClient, useMuabaseTable } from "@muabase/headless-sdk";

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || "http://localhost:8080",
  locale: "institutional", // or "muamalat"
  account: "alice",
  transport: "gateway", // or "subdomain" for hostname endpoints
});
```

For full reference, read `llms.txt` in the repository root.
