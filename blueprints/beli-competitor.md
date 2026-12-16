# Quickstart: Build a Verifiable Dining & Pairwise Curation App on Muabase

This quickstart walks through building a social restaurant ranking and dining curation application—combining pairwise comparisons, cryptographic proof-of-visit, and non-custodial supper club payouts—using `@muabase/headless-sdk`.

Social dining apps often face five architectural trade-offs when built on conventional multi-tier stacks:
1. **Uncompensated Curation:** Contributors spend time and money dining and curating lists without built-in revenue sharing for paid guides or supper clubs.
2. **Unverified Visit Claims:** Self-reported reviews without receipt or point-of-sale commitments are susceptible to astroturfing and Sybil accounts.
3. **Opaque Ranking Logic:** Centralized recommendation scores cannot be independently verified by diners or restaurants.
4. **Multi-Tier Infrastructure Overhead:** Running a relational database, cache, API server, and real-time sync layer adds operational complexity before product validation.
5. **Payment & Escrow Friction:** Facilitating supper club deposits or tasting-menu reservations directly often creates custodial payment obligations.

Muabase addresses these with embedded Wasm execution over memory-mapped storage (`Triedent` + `libraries/muabase_db`), receipt SHA-256 attestations, Condorcet-consistent pairwise tournaments, and non-custodial 93/4/3 splits.

---

## Architectural Comparison: Centralized Review Platforms vs. Verifiable Curation on Muabase

| Dimension | Typical Multi-Tier Review Stack | App Built on Muabase |
| :--- | :--- | :--- |
| **Creator Revenue** | **0% built-in split:** Curators typically rely on external monetization tools. | **93% Curator Payout:** Paid guides and supper clubs execute `93/4/3` splits (`93%` host/creator, `4%` mutual risk pool, `3%` operator). |
| **Visit Verification** | **Self-reported:** Reviews generally lack cryptographic proof of transaction. | **Cryptographic *Bayyinah*:** POS receipt SHA-256 hashes with optional dual-witness attestation (`staged-tx`). |
| **Identity & Reputation** | Mutable follower counts and platform badges. | **Soulbound Credentials (`creds`):** Non-transferable reliability (`trust_score`) and domain badges (`domain_badge`). |
| **Pairwise Ranking** | Server-side proprietary scoring in an application database. | **Wasm Condorcet Tournaments (`evals`):** Deterministic Schulze pairwise ranking over artifact digests (never people). |
| **Supper Clubs & Escrow** | External payment links or manual group settlement. | **Non-Custodial Splits (`payrails`):** Client-authorized Stripe Connect, EVM Safe, or Bitcoin Taproot splits with 0 operator keys. |
| **Cancellation Handling** | Platform-retained or discretionary cancellation fees. | **Charity Sink Deterrence (`charity_sink`):** Direct prep costs reimburse the kitchen; punitive surcharges route to `"charity"`. |
| **Backend Topology** | Separate API server, DB, cache, and real-time worker. | **Single-Runtime Wasm + Trie:** Direct GraphQL, reactive SSE, and `/native/proof/state` Merkle proofs from `psinode`. |
| **Software Design Profile** | Platform-hosted payment flows may trigger money-transmission review. | **Non-Custodial Design Target:** Zero operator keys (`23 NYCRR § 200.2(q)` design target; not legal advice). |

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
> - **Supper Club Escrow & 93% Splits:** Mapped to canonical `lease` via `client.lease.createLease` and `client.payrails.generateSplitIntent`.
> - **Zero-Riba Cancellation Guard:** Mapped to canonical `charity_sink` via `client.lease.settleCancellation`.

---

## 3. Register Verified Restaurants into the Registry Pool

Restaurants are registered into the on-chain asset registry (`AssetPoolConfig`) with 100% tangible physical backing (`tangible_ratio_bps: 10000`) and minimum trust score gates to prevent spam:

```typescript
// actions/registerRestaurant.ts
import { client } from '@/lib/muabase';

export async function registerRestaurant(params: {
  name: string;
  cuisine: string;
  neighborhood: string;
  city: string;
  priceTier: 1 | 2 | 3 | 4;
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
    minTrustScore: 6500,     // Minimum 65.00% reliability score to submit official ratings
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

This is your primary weapon against Beli's fake reviews. When a user logs a visit, your app hashes their itemized POS receipt (`receiptDigestHash`) and proposes a tenant-isolated 2-witness *Bayyinah* attestation in `staged-tx`. Once two qualified witnesses attest, `staged-tx` writes an immutable pull-based `AttestationReceipt`:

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
    minTrustScore: 7000,
    minPrecisionScore: 7000,
    witnessQuorum: 2, // Hard protocol floor >= 2
    conflictSet: [params.venueAccount], // Venue cannot witness its own review
  });
}
```

---

## 5. Pairwise Condorcet Comparison Engine (Outperforming Beli's Elo)

When a diner logs a spot, present them with head-to-head comparisons against places they’ve previously visited. Instead of an opaque black-box Elo, Muabase resolves rankings via **Schulze Condorcet rounds** directly inside `evals` over **32-byte artifact digests** (structurally preventing human ranking) and emits an immutable `RankingReceipt`:

```typescript
// actions/rankComparison.ts
import { client } from '@/lib/muabase';

export async function openVenueRankingRound(venueDigests: string[]) {
  return await client.evals.createRankingRound({
    namespace: 'dining-guild',
    candidateDigests: venueDigests, // >= 2 distinct 32-byte SHA-256 venue artifact digests
    requiredDomain: 'verified-diner',
    minTrustScore: 7000,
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

Top food critics and influencers are leaving Beli because Beli does not pay them. On Muabase, tastemakers create exclusive Curation Groups (e.g., *"NYC Natural Wine Syndicate"*, *"Tokyo Omakase Club"*). 

They gate membership via a soulbound domain badge (`creds`), organize member tasting panels via 3–7 peer Circles (`groups`), and collect **93% Direct Payout / 4% Mutual Risk Pool / 3% Platform Ops** via `payrails`:

```typescript
// actions/createGroup.ts
import { computeSha256Hex } from '@muabase/headless-sdk/core';
import { createDiningRecipe } from '@muabase/headless-sdk/recipes';
import { client } from '@/lib/muabase';

const dining = createDiningRecipe(client, {
  namespace: 'dining-guild',
});

export async function launchTastemakerGroup(params: {
  groupName: string;
  charterText: string;
  curatorBadge: string; // e.g. "sommelier_l3", "michelin_inspector"
}) {
  const charterHash = await computeSha256Hex(params.charterText);
  return await dining.createTastemakerGroup({
    name: params.groupName,
    charterHash,
    curatorDomainBadge: params.curatorBadge,
  });
}
```

### Fee Distribution Breakdown:

$$
\text{Gross Membership Revenue} = 100\%
$$

- **93% $\rightarrow$ Tastemaker / Curator:** Autonomous instant payout.
- **4% $\rightarrow$ Mutual Risk Pool (*Takaful*):** Underwrites chef cancellations, bad reservation experiences, or fraudulent claims.
- **3% $\rightarrow$ Your App Platform:** Sustainable SaaS fee without advertising extraction.

---

## 8. Non-Custodial Supper Club & Group Reservation Escrow

Beli cannot handle commerce. Your app can host intimate Chef's Table dinners and private dining clubs. Payments are split non-custodially via Stripe Connect or native crypto with **zero operator custody liability**:

```typescript
// actions/bookSupperClub.ts
import { client } from '@/lib/muabase';

export async function reserveSupperClubSeats(params: {
  clubId: number;
  seats: number;
  pricePerSeatCents: number;
}) {
  const totalAmountCents = params.seats * params.pricePerSeatCents;

  // 1. Create dining usufruct lease directly on lease Wasm service
  const lease = await client.lease.createLease({
    lessor: 'host-chef',
    tokenId: params.clubId,
    durationSec: 14400, // 4-hour dining usufruct
    grossPayment: { value: totalAmountCents * 100 },
    paymentTokenId: 1,  // USD stablecoin
    charitySinkAccount: 'charity',
  });

  // 2. Dispatch non-custodial Stripe Connect multi-party split intent
  const split = await client.payrails.generateSplitIntent({
    leaseId: lease.leaseId || 401,
    railType: 'stripe_connect',
    grossAmountCents: totalAmountCents,
    lenderAccount: 'host-chef',
  });

  console.log(`Booking confirmed: #${lease.leaseId}`);
  console.log(`Chef Payout (93%): $${((totalAmountCents * 0.93) / 100).toFixed(2)}`);
  console.log(`Mutual Risk Pool (4%): $${((totalAmountCents * 0.04) / 100).toFixed(2)}`);
  console.log(`Platform Fee (3%): $${((totalAmountCents * 0.03) / 100).toFixed(2)}`);

  return { lease, split };
}
```

---

## 9. Zero-*Riba* Fair Cancellation Guard (Kitchen Restitution + Charity Sink)

Late cancellations and no-shows destroy restaurant economics, but Web2 platforms make enemies of their diners by pocketing 100% of cancellation penalties as platform profit.

Muabase hardcodes an ethical invariant:
1. **Direct Restitution:** The restaurant is compensated for actual perishable food and prep costs incurred.
2. **Punitive Deterrence:** Any additional penalty is routed 100% to a community food rescue charity sink (`charity_sink_account` / *Masraf al-Sadaqah*). Neither your platform nor the diner profits from misfortune:

```typescript
// actions/cancelBooking.ts
import { client } from '@/lib/muabase';

export async function cancelDiningReservation(params: {
  bookingId: string;
  actualKitchenCostCents: number; // Reimbursed to chef for food purchased
  punitiveLateFeeCents: number;   // Punitive penalty routed to charity sink
}) {
  // Settle via canonical lease service with zero-creditor enrichment
  return await client.lease.settleCancellation({
    leaseId: parseInt(params.bookingId, 10),
    actualKitchenRestitution: { value: params.actualKitchenCostCents * 100 },
    punitivePenalty: { value: params.punitiveLateFeeCents * 100 },
    charitySinkAccount: 'charity', // Community food pantry / Masraf al-Sadaqah
  });
}
```

---

## 10. Dual-Locale Terminology Switcher

Support both modern consumer dining branding and authentic *Fiqh al-Mu‘amalat* terms with a single client toggle:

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
| `asset_pool` | Restaurant Registry & Dining Guild | *Sukuk al-Qirad / Musharakah* |
| `lease` | Table Booking / Supper Club Lease | *Ijarah al-Manafi‘* |
| `risk_pool` | Mutual Risk Pool | *Takaful (Tabarru‘ & Ta‘awun)* |
| `claim_council` | Dining Dispute & Review Committee | *Majlis al-Tahkim & Shura* |
| `evals` | Pairwise Condorcet Restaurant Ranking | *Ju‘alah Halaqa* |
| `trust_score` | Diner Reliability Score | *‘Adalah (Probity / Reliability)* |
| `domain_badge` | Verified Tastemaker / Sommelier Badge | *Ikhtisas (Domain Specialization)* |
| `charity_sink` | Community Food Kitchen Sink | *Masraf al-Sadaqah* |
| `tangible_floor` | Physical Meal & Hospitality Floor (100%) | *Nisbat al-‘Ayn al-Haqiqiyyah* |

---

## 11. Summary of Architectural Guarantees & Design Profile

1. **Zero Native Speculative Token:** No volatile gas or governance tokens. Bandwidth is governed via `cpu-limit` resource quotas rather than speculative fee markets.
2. **Non-Custodial Software Design (`23 NYCRR § 200.2(q)` target; not legal advice):** Your app provides non-custodial interfaces to Wasm state machines and multi-party payment rails (Stripe Connect / Taproot / Safe) with **zero operator keys** controlling user funds.
3. **Sybil Resistance via Soulbound Identity:** `trust_score` and `domain_badge` are non-transferable and bound to account keys, deterring review farms and sybil accounts from diluting rankings.
4. **Embedded Memory-Mapped State:** Queries and mutations execute inside Wasm over memory-mapped Trie storage (`Triedent` + `libraries/muabase_db`), exposing direct GraphQL, SSE streams, and offline-verifiable Merkle proofs.

---

## Next Steps

- Explore the [P2P Rental Blueprint](fashion-guild.md) or [Cooperative Blueprint](mizanvest.md) for related peer-to-peer and cooperative patterns.
- Read the complete protocol specification in [MUABASE_SPEC.md](../doc/MUABASE_SPEC.md).
