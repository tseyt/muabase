# Quickstart: Build a Verifiable Dining & Pairwise Curation App on Muabase

This quickstart walks through building a social restaurant ranking and dining curation application—combining pairwise comparisons, cryptographic proof-of-visit, and non-custodial supper club payouts—using `@muabase/headless-sdk`.

Social dining apps often face five architectural trade-offs when built on conventional multi-tier stacks:
1. **Uncompensated Curation:** Contributors spend time and money dining and curating lists without built-in revenue sharing for paid guides or supper clubs.
2. **Unverified Visit Claims:** Self-reported reviews without receipt or point-of-sale commitments are susceptible to astroturfing and Sybil accounts.
3. **Opaque Ranking Logic:** Centralized recommendation scores cannot be independently verified by diners or restaurants.
4. **Multi-Tier Infrastructure Overhead:** Running a relational database, cache, API server, and real-time sync layer adds operational complexity before product validation.
5. **Payment & Escrow Friction:** Facilitating supper club deposits or tasting-menu reservations directly often creates custodial payment obligations.

Muabase addresses these with embedded Wasm execution over memory-mapped storage (`Triedent` + `libraries/muabase_db`), receipt SHA-256 attestations, Condorcet-consistent pairwise tournaments over 32-byte artifact digests (zero people-ranking), explicit `muabase.intent.v1` previews, and non-custodial 93/4/3 splits.

---

## Architectural Comparison: Centralized Review Platforms vs. Verifiable Curation on Muabase

| Dimension | Typical Multi-Tier Review Stack | App Built on Muabase |
| :--- | :--- | :--- |
| **Creator Revenue** | **0% built-in split:** Curators typically rely on external monetization tools. | **93% Curator Payout:** Paid guides and supper clubs execute governed `93/4/3` splits (`93%` host/creator, `4%` mutual risk pool, `3%` operator, `<= 500 bps` SaaS ceiling). |
| **Visit Verification** | **Self-reported:** Reviews generally lack cryptographic proof of transaction. | **Cryptographic *Bayyinah*:** POS receipt SHA-256 hashes with dual-witness attestation (`staged-tx`). |
| **Identity & Accreditation** | Mutable follower counts and platform badges. | **Circle-Governed Domain Badges (`creds`):** Non-transferable, recallable specialization badges (`domain_badge`) without global numeric person-scoring. |
| **Pairwise Ranking** | Server-side proprietary scoring in an application database. | **Wasm Condorcet Tournaments (`evals`):** Deterministic Schulze pairwise ranking strictly over 32-byte artifact digests (never people). |
| **Supper Clubs & Escrow** | External payment links or manual group settlement. | **Non-Custodial Splits (`payrails`):** Client-authorized Stripe Connect, EVM Safe, or Bitcoin Taproot splits with 0 operator keys and explicit `intent_hash`. |
| **Cancellation / Late Handling** | Platform-retained or discretionary cancellation fees. | **Charity Sink Deterrence (`charity_sink`):** Direct prep costs reimburse the kitchen via `processLateReturn`; punitive surcharges route 100% to `"charity"`. |
| **Backend Topology** | Separate API server, DB, cache, and real-time worker. | **Single-Runtime Wasm + Trie:** Direct GraphQL, reactive SSE, and `/native/proof/state` Merkle proofs from `psinode`. |
| **Software Design Profile** | Platform-hosted payment flows may trigger custodial obligations. | **Software-as-Free-Speech & Explicit Custody (`doc/REGULATORY_THESIS.md`):** Zero protocol-author keys (`SELF_CUSTODY` / `EXTERNAL_ATTESTED`; not legal advice). |

---

## 1. Installation

Install `@muabase/headless-sdk` and its peer dependencies in your Next.js, Vite, or React Native project:

```bash
npm install @muabase/headless-sdk
```

---

## 2. Initialize the Muabase Client

Connect your frontend directly to your local `psinode` or hosted cluster. No Express, Fastify, or intermediate backend API is required:

```typescript
// lib/muabase.ts
import { createMuabaseClient } from '@muabase/headless-sdk';

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || 'http://localhost:8080',
  locale: 'institutional', // Toggle seamlessly between 'institutional' and 'muamalat'
  account: 'alice-foodie',
});
```

---

## Architectural Note: Mechanism vs. Policy

> **You control the client stack; Muabase guarantees the invariants.**  
> Notice that Muabase does not enforce a rigid, vertical-specific backend schema. Instead of bundling bespoke server logic, your client application maps its dining concepts directly onto Muabase's universal canonical primitives:
> - **Restaurant Profiles:** Mapped to canonical `asset_pool` via `client.tokens.configureAssetPool`.
> - **Proof-of-Visit Verification:** Mapped to canonical `evidence_gate` via `client.stagedTx.proposeEvidenceAttestation` (emits immutable `AttestationReceipt`).
> - **Pairwise Tastemaker Rankings:** Mapped to canonical `evals` via `client.evals.recordPairwiseVote`.
> - **Supper Club Escrow & 93% Splits:** Mapped to canonical `lease` via `client.lease.createLease` and `client.payrails.generateSplitIntent` (both gated by explicit `intentHash`).
> - **Zero-Riba Late/Cancellation Guard:** Mapped to canonical `charity_sink` via `client.lease.processLateReturn`.

---

## 3. Register Verified Restaurants into the Registry Pool

Restaurants are registered into the on-chain asset registry (`AssetPoolConfig`) with 100% tangible physical backing (`tangibleRatioBps: 10000`) attested by an accredited `"rwa-appraiser"` in `creds`:

```typescript
// actions/registerRestaurant.ts
import { client } from '@/lib/muabase';

export async function registerRestaurant(params: {
  name: string;
  appraiserAccount: string;
  appraiserAttestationHash: string;
}) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(params.name),
  );
  const legalWrapperHash =
    "0x" +
    Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");

  // Call Muabase canonical tokens service directly
  return await client.tokens.configureAssetPool({
    tokenId: 3001,
    legalWrapperHash,
    maxHolders: 10000,
    requiredDomainBadge: null,
    appraiserAccount: params.appraiserAccount,
    appraiserAttestationHash: params.appraiserAttestationHash,
    tangibleRatioBps: 10000, // 100% physical tangible dining experience (tangible_floor >= 5100)
    priorityWindowSec: 86400,// 24h Right of First Refusal window
    custodianAccount: "restaurant-registry",
    custodianFeeBps: 0,
    charitySinkAccount: "charity",
  });
}
```

---

## 4. Cryptographic Proof-of-Visit (*Bayyinah* Receipt Attestation)

When a user logs a visit, your app hashes their itemized POS receipt (`receiptDigest`) and proposes a tenant-isolated 2-witness *Bayyinah* attestation in `staged-tx`. Once two independent witnesses holding the Circle-governed `"verified-diner"` `domain_badge` (and outside `conflictSet`) attest, `staged-tx` writes an immutable pull-based `AttestationReceipt`:

```typescript
// actions/logVisit.ts
import { client, computeSha256Hex } from '@/lib/muabase';

export async function logVerifiedDiningExperience(params: {
  receiptImageBuffer: ArrayBuffer;
  venueAccount: string;
}) {
  const receiptDigest = await computeSha256Hex(new Uint8Array(params.receiptImageBuffer));

  // Propose a tenant-isolated 2-witness Bayyinah attestation (zero PII on-chain)
  return await client.stagedTx.proposeEvidenceAttestation({
    namespace: 'dining-guild',
    subjectDigest: receiptDigest,
    requiredDomain: 'verified-diner',
    witnessQuorum: 2, // Hard protocol floor >= 2
    conflictSet: [params.venueAccount], // Venue cannot witness its own review
  });
}
```

---

## 5. Pairwise Condorcet Comparison Engine

When a diner logs a spot, present them with head-to-head comparisons against places they’ve previously visited. Instead of an opaque black-box Elo, Muabase resolves rankings via **Schulze Condorcet rounds** directly inside `evals` over **32-byte artifact digests** (structurally preventing human ranking) and emits an immutable `RankingReceipt`:

```typescript
// actions/rankComparison.ts
import { client } from '@/lib/muabase';

export async function openVenueRankingRound(venueDigests: string[]) {
  return await client.evals.createRankingRound({
    namespace: 'dining-guild',
    candidateDigests: venueDigests, // >= 2 distinct 32-byte SHA-256 venue artifact digests
    requiredDomain: 'verified-diner',
  });
}

export async function submitHeadToHeadChoice(params: {
  roundId: number;
  winnerDigest: string;
  loserDigest: string;
  receiptDigestHash?: string;
}) {
  // Submits pairwise ballot over artifact digests to canonical Wasm `evals` service
  return await client.evals.recordPairwiseVote({
    roundId: params.roundId,
    winnerDigest: params.winnerDigest,
    loserDigest: params.loserDigest,
    evidenceDigest: params.receiptDigestHash || null,
  });
}
```

---

## 6. Real-Time Reactive Tastemaker Feed Hook

Subscribe your mobile UI or React web app directly to live namespace-scoped attestations and finalized rankings using `useMuabaseTable`. State changes stream via Server-Sent Events (SSE) directly from memory-mapped Trie storage (`Triedent`) with microsecond latency:

```tsx
// components/TastemakerFeed.tsx
'use client';

import React from 'react';
import { useMuabaseTable } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export function TastemakerFeed() {
  const { data: logs, loading, error } = useMuabaseTable({
    client,
    service: 'staged-tx',
    table: 'EvidenceAttestationTable',
    query: '{ evidenceAttestationTable { attestationId namespace proposer subjectDigest witnessQuorum quorumSatisfied } }',
    pollIntervalMs: 3000,
  });

  if (loading) return <div className="p-4 text-gray-500">Connecting to Wasm Trie Feed...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error.message}</div>;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <h2 className="text-2xl font-bold tracking-tight">🍽️ Live Verified Dining Feed</h2>
      {logs.map((log: any) => (
        <div key={log.attestationId} className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              @{log.proposer}
            </span>
            <span className="px-2 py-0.5 text-xs bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-full font-mono">
              {log.quorumSatisfied ? `Quorum Verified (${log.witnessQuorum})` : `Pending Quorum (${log.witnessQuorum})`}
            </span>
          </div>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Namespace <code className="font-mono">{log.namespace}</code> &bull; Attestation #{log.attestationId}
          </p>
          <p className="mt-1 text-xs font-mono text-zinc-500 truncate">
            Subject Digest: {log.subjectDigest}
          </p>
        </div>
      ))}
    </div>
  );
}
```

---

## 7. Launch a Monetized Tastemaker Group (The 93% Creator Moat)

Top food critics and curators create Curation Groups (e.g., *"NYC Natural Wine Syndicate"*, *"Tokyo Omakase Club"*), organize member tasting panels via 3–7 peer Circles (`groups`), gate participation via Circle-governed `domain_badge` credentials (`creds`), and collect **93% Direct Payout / 4% Mutual Risk Pool / 3% Platform Ops** via `payrails`:

```typescript
// actions/createGroup.ts
import { computeSha256Hex } from '@muabase/headless-sdk/core';
import { client } from '@/lib/muabase';

export async function launchTastemakerGroup(params: {
  groupName: string;
  charterText: string;
  curatorBadge: string; // e.g. "sommelier_l3", "michelin_inspector"
}) {
  const charterHash = await computeSha256Hex(params.charterText);
  return await client.groups.createGroup({
    account: null,
    parentGroupId: null,
    label: params.groupName,
    charterHash,
    requiredDomain: params.curatorBadge,
    endsAt: null,
  });
}
```

### Fee Distribution Breakdown:

$$
\text{Gross Membership Revenue} = 100\%
$$

- **93% $\rightarrow$ Tastemaker / Curator:** Autonomous instant payout.
- **4% $\rightarrow$ Mutual Risk Pool (*Takaful*):** Underwrites chef cancellations, bad reservation experiences, or fraudulent claims.
- **3% $\rightarrow$ Your App Platform:** Sustainable SaaS fee (`<= 500 bps` governed cap) without advertising extraction.

---

## 8. Non-Custodial Supper Club & Group Reservation Escrow

Your app can host intimate Chef's Table dinners and private dining clubs. Diners inspect a pre-flight `IntentPreview` (`muabase.intent.v1`) and submit its `intentHash`; payments split non-custodially via Stripe Connect or native crypto with **zero operator custody liability**:

```typescript
// actions/bookSupperClub.ts
import { client } from '@/lib/muabase';

export async function reserveSupperClubSeats(params: {
  clubId: number;
  seats: number;
  pricePerSeatCents: number;
  preConditionEvidenceHash: string;
  intentHash: string;
}) {
  const totalAmountCents = params.seats * params.pricePerSeatCents;

  // 1. Create dining usufruct lease directly on lease Wasm service
  const lease = await client.lease.createLease({
    lessor: 'host-chef',
    tokenId: params.clubId,
    durationSec: 14400, // 4-hour dining usufruct
    grossPayment: { value: totalAmountCents * 100 },
    paymentTokenId: 1,  // USD stablecoin
    preConditionEvidenceHash: params.preConditionEvidenceHash,
    protocolSaasFeeBps: 300,
    riskPoolFeeBps: 400,
    charitySinkAccount: 'charity',
    settleImmediately: false,
    intentHash: params.intentHash,
  });

  // 2. Dispatch non-custodial Stripe Connect multi-party split intent
  const split = await client.payrails.generateSplitIntent({
    leaseId: lease.leaseId || 401,
    railType: 'stripe_connect',
    grossAmountCents: totalAmountCents,
    lenderAccount: 'host-chef',
    saasFeeBps: 300,
    riskPoolFeeBps: 400,
    settlementTrack: 'EXTERNAL_ATTESTED',
    intentHash: params.intentHash,
  });

  console.log(`Booking confirmed: #${lease.leaseId}`);
  console.log(`Chef Payout (93%): $${((totalAmountCents * 0.93) / 100).toFixed(2)}`);
  console.log(`Mutual Risk Pool (4%): $${((totalAmountCents * 0.04) / 100).toFixed(2)}`);
  console.log(`Platform Fee (3%): $${((totalAmountCents * 0.03) / 100).toFixed(2)}`);

  return { lease, split };
}
```

---

## 9. Zero-*Riba* Fair Late / Cancellation Guard (Kitchen Restitution + Charity Sink)

Late cancellations and no-shows destroy restaurant economics, but Web2 platforms make enemies of their diners by pocketing 100% of cancellation penalties as platform profit.

Muabase enforces a hard invariant in `lease::processLateReturn`:
1. **Direct Restitution:** The restaurant is compensated for actual perishable food and prep costs incurred (verified either by bilateral `lesseeCoSigned: true` or by an approved `claims::getTriageReceipt`).
2. **Punitive Deterrence:** Any additional penalty routes 100% to a community food rescue charity sink (`charity_sink_account` / *Masraf al-Sadaqah*). Neither your platform nor the host profits from misfortune:

```typescript
// actions/cancelBooking.ts
import { client } from '@/lib/muabase';

export async function cancelDiningReservation(params: {
  bookingId: string;
  actualKitchenCostCents: number; // Reimbursed to chef for food purchased
  punitiveLateFeeCents: number;   // Punitive penalty routed 100% to "charity"
  postConditionEvidenceHash: string;
  triageCaseId?: number;
  lesseeCoSigned: boolean;
}) {
  // Settle via canonical lease::processLateReturn with zero creditor enrichment
  return await client.lease.processLateReturn({
    leaseId: parseInt(params.bookingId, 10),
    actualCost: { value: params.actualKitchenCostCents * 100 },
    lateDeterrentPenalty: { value: params.punitiveLateFeeCents * 100 },
    postConditionEvidenceHash: params.postConditionEvidenceHash,
    triageCaseId: params.triageCaseId ?? null,
    lesseeCoSigned: params.lesseeCoSigned,
  });
}
```

---

## 10. Dual-Locale Terminology Switcher

Support both modern consumer dining labels and authentic *Fiqh al-Mu‘amalat* terms with an off-chain client toggle (`spec/protocol-manifest.json` + `@muabase/headless-sdk`):

```tsx
// components/LocaleToggle.tsx
'use client';

import React, { useState } from 'react';
import { client } from '@/lib/muabase';

export function LocaleToggle() {
  const [locale, setLocale] = useState<'institutional' | 'muamalat'>('institutional');

  const toggle = () => {
    const next = locale === 'institutional' ? 'muamalat' : 'institutional';
    setLocale(next);
    client.locale = next;
  };

  return (
    <div className="flex items-center space-x-2">
      <button 
        onClick={toggle}
        className="px-3 py-1 text-xs font-medium rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition"
      >
        {locale === 'institutional' ? '🍴 Tastemaker Mode' : '⚖️ Fiqh al-Mu‘amalat Mode'}
      </button>
      <span className="text-xs text-zinc-400">
        Active: <code className="font-mono">{locale}</code>
      </span>
    </div>
  );
}
```

| Canonical Concept | Consumer / Institutional Locale (`"institutional"`) | Jurisprudential Locale (`"muamalat"`) |
| :--- | :--- | :--- |
| `asset_pool` | RWA Asset Series / Series LLC | *Sukuk al-Qirad / Musharakah* |
| `lease` | Fixed Lease / P2P Rental | *Ijarah al-A‘yan wa al-Manafi‘* |
| `risk_pool` | Mutual Risk Pool | *Takaful (Tabarru‘ & Ta‘awun)* |
| `claim_council` | Peer Triage Committee | *Majlis al-Tahkim & Shura* |
| `evals` | Objective Bounty & Claim Ranking | *Ju‘alah Halaqa* |
| `domain_badge` | Domain Competence Credential | *Ikhtisas (Domain Specialization)* |
| `charity_sink` | Public Endowment Charity Sink | *Masraf al-Sadaqah* |
| `tangible_floor` | Tangible Asset Backing Floor (>= 51%) | *Nisbat al-‘Ayn al-Haqiqiyyah* |
| `intent_preview` | Deterministic Pre-Flight Intent Receipt | *Legible Niyyah & Ikhtiyar Summary* |

---

## 11. Summary of Architectural Guarantees & Design Profile

1. **Zero Native Speculative Token:** No volatile gas or governance tokens. Bandwidth is governed via `cpu-limit` resource quotas rather than speculative fee markets.
2. **Software-as-Free-Speech & Explicit Custody (`doc/REGULATORY_THESIS.md`; not legal advice):** Your app provides non-custodial interfaces (`SELF_CUSTODY` / `EXTERNAL_ATTESTED`) to Wasm state machines and multi-party payment rails (Stripe Connect / Taproot / Safe) with **zero operator keys** controlling user funds—or opts explicitly into full-reserve `custody` when holding deposits.
3. **Sybil Resistance Without People-Ranking:** `domain_badge` credentials in `creds` are Circle-governed, non-transferable, and recallable via evidence; `evals` ranks 32-byte venue/dish artifact digests only.
4. **Embedded Memory-Mapped State:** Queries and mutations execute inside Wasm over memory-mapped Trie storage (`Triedent` + `libraries/muabase_db`), exposing direct GraphQL, SSE streams, and offline-verifiable Merkle proofs.

---

## Next Steps

- Explore the [P2P Rental Blueprint](fashion-guild.md), [Cooperative Blueprint](mizanvest.md), or [Amanah Full-Reserve Cooperative Blueprint](amanah-cooperative.md).
- Read the complete protocol specification in [MUABASE_SPEC.md](../doc/MUABASE_SPEC.md) and thesis in [REGULATORY_THESIS.md](../doc/REGULATORY_THESIS.md).
