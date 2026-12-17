# Quickstart: Build a Verifiable Dining & Pairwise Curation App on Muabase v2

This quickstart walks through building a social dining and pairwise restaurant ranking app (a Beli-style competitor) on **Muabase v2**—combining **zero-PII OAuth/OIDC-to-Passkey sign-in**, **3-Zone photo commitments**, **Circle-governed collaborative guide permissions**, **anti-pay-to-play Condorcet rankings**, and **non-custodial 93/4/3 supper club payouts**—with zero intermediate API servers.

Why build directly on Muabase v2 instead of a conventional Supabase / Postgres + Edge Functions stack?

1. **Frictionless OAuth Migration Without PII Leakage:** Existing Google, Apple, or Supabase Auth users migrate in one step to hardware-backed WebAuthn P-256 passkeys (`auth-delg`) with sponsored gasless onboarding (`creds`) and zero emails or raw OAuth `sub` IDs ever written on-chain.
2. **Photos Stay Fast in Zone 3; Integrity Lives in Zone 1:** High-resolution dish photos and restaurant galleries stream from your CDN or object store (Zone 3), while deterministic SHA-256 media and POS receipt digests live in Wasm state (`Triedent` + `muabase_db`) and strict-CSP `sites` consoles.
3. **Collaborative Guide Permissions Without Fragile RLS Policies:** Instead of sprawling Postgres Row-Level Security SQL, shared dining lists, city chapters, and tasting panels use concentric `groups` + 3–7 peer Circles with scoped `auth-dyn` quorum bindings (`bindAuthPolicy`), private-by-default `#[view]` gates, and Circle-governed `domain_badge` credentials (`creds`)—with **zero numeric people-ranking**.
4. **Provably Non-Pay-to-Play Venue Rankings:** Instead of opaque server-side Elo scores that users suspect are pay-to-play, `evals` runs deterministic Schulze Condorcet tournaments strictly over **32-byte venue artifact digests** and anchors verifiable receipts (`RankingReceipt` + `muabase.dwal_merkle.v1` proofs).
5. **Creator Monetization Without Custodial Liability:** Paid guides and supper-club seat bookings enforce explicit pre-flight `IntentPreview` (`muabase.intent.v1` + `intent_hash`), `93%` creator / `4%` mutual risk pool / `3%` operator (`<= 500 bps` SaaS ceiling) splits via `lease` + `payrails`, and zero-*riba* `charity_sink` cancellation guards.

---

## Architecture: Supabase / Web2 Stack vs. Muabase v2

```mermaid
flowchart LR
    Client["Web & Mobile Client (@muabase/headless-sdk)"] -->|"OAuth JWT -> P-256 Passkey + IntentPreview"| Auth["auth-delg + creds (Passkeys, Badges & Gasless Sponsor)"]
    Client -->|"Upload Bytes & Read CDN URLs (Zone 3)"| Media["CDN / Object Storage (Photos, Menus, Profiles)"]
    Media -->|"SHA-256 Digest Commitments"| State
    Client -->|"Direct GraphQL, SSE & Signed Actions"| State

    subgraph State ["Single psinode Binary (Zone 1 & Zone 2)"]
        Evals["evals (Condorcet over 32-byte Venue Digests)"]
        Groups["groups (3-7 Peer Guide Circles + bindAuthPolicy)"]
        StagedTx["staged-tx (2-Witness Bayyinah Verification)"]
        Commerce["lease + payrails + claims (93/4/3 & charity_sink)"]
        Sites["sites (Strict-CSP Signing & Treasury UI)"]
    end

    State -->|"POST /native/proof/state"| Proof["Offline Merkle Proof (muabase.dwal_merkle.v1)"]
```

| Capability | Conventional Supabase / Web2 Stack | App Built on Muabase v2 |
| :--- | :--- | :--- |
| **Sign-In & OAuth Migration** | Managed OAuth/JWT coupled to operator DB; migrating away breaks sessions. | **Zero-PII OAuth -> Passkey (`auth-delg` + `@muabase/headless-sdk/auth`):** Verify Google/Apple/Supabase JWTs, commit salted OAuth `sub` hashes off-PII, register synced WebAuthn P-256 passkeys with `recovery_account`, and sponsor initial actions via `creds::configureSponsorPolicy`. |
| **Photo & Media Handling** | Postgres `text` URLs + Storage bucket policies. | **3-Zone Media Separation:** Store image bytes in fast CDN/object storage (Zone 3) and anchor immutable SHA-256 photo/receipt commitments in Zone 1 (`evals`, `staged-tx`, `lease`) + AES-256-GCM selective-disclosure envelopes for private notes. |
| **Guide Permissions & ACLs** | Custom join tables + handwritten SQL RLS rules per table. | **Fractal `groups` + 3–7 Peer Circles:** Model city guides, supper clubs, and critic panels as concentric `Group` / `Circle` policies (`bindAuthPolicy`), private-by-default `#[view]` tables, and recallable `domain_badge` credentials (`creds`). |
| **Rankings & Leaderboards** | Proprietary server scoring; users cannot audit sponsored boosts. | **Deterministic Condorcet (`evals`):** Schulze pairwise ranking strictly over 32-byte venue artifact digests (`RankingReceipt`) + offline `muabase.dwal_merkle.v1` state proofs (humans are never ranked). |
| **Paid Guides & Supper Clubs** | Stripe webhooks + custom escrow tables + operator custodial risk. | **Non-Custodial `93/4/3` Splits (`lease` + `payrails`):** Explicit `muabase.intent.v1` `IntentPreview` + `intent_hash`, `<= 500 bps` SaaS ceiling, Stripe Connect / Safe / Taproot settlement, and `0`-fee author code. |
| **Cancellation / No-Show Fees** | Platform pockets discretionary cancellation penalties. | **Zero-*Riba* `charity_sink` Guard:** `lease::processLateReturn` reimburses proven prep costs (`lesseeCoSigned` or `claims` `TriageReceipt`) and routes 100% of punitive surcharges to `"charity"`. |
| **Backend Topology** | Auth server + Postgres + RLS + Edge Functions + Realtime worker. | **Single `psinode` Runtime:** Embedded Wasm services over memory-mapped `Triedent` / `muabase_db` with native GraphQL, SSE (`useMuabaseTable`), and `anchor` / `bft` progressive trust. |

---

## 1. Scaffold & Install

Scaffold a clean TypeScript project wired to `.mcp.json`, `AGENTS.md`, and `@muabase/headless-sdk` in one command, or install the SDK into an existing Next.js, Vite, or React Native app:

```bash
# Option A: Scaffold a ready-to-run dining starter (Node.js 20+, zero runtime deps)
node tools/muabase-cli/bin/muabase.mjs init ./my-dining-app --template dining

# Option B: Add to an existing frontend app
npm install @muabase/headless-sdk
```

Verify your local setup and preview the `psinode` development stack (`--dry-run` works even before installing Docker or building `psinode`):

```bash
node tools/muabase-cli/bin/muabase.mjs doctor --json
node tools/muabase-cli/bin/muabase.mjs dev ./my-dining-app --mode standalone --port 8080 --dry-run
```

---

## 2. Initialize the Muabase Client

Connect directly to `psinode` (`--mode standalone` locally or `--mode anchor` in production)—no Express, Fastify, or Postgres middleware required:

```typescript
// lib/muabase.ts
import { createMuabaseClient } from '@muabase/headless-sdk';

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || 'http://localhost:8080',
  locale: 'institutional', // Switch client-side between 'institutional' and 'muamalat'
  account: 'alice-foodie',
  transport: 'gateway',    // Use 'subdomain' for native *.domain routing
});
```

---

## 3. Sign-In & Zero-PII OAuth / Supabase Migration (`auth-delg` + `creds`)

Many teams already use Google Sign-In, Apple Sign-In, or Supabase Auth. With `@muabase/headless-sdk/auth`, users keep their existing social sign-in on day one and seamlessly bind a synced WebAuthn P-256 passkey (`auth-delg::registerPasskey`) without writing emails or raw OAuth IDs onto the ledger:

```typescript
// actions/migrateOAuthUser.ts
import {
  OIDC_ISSUERS,
  buildOAuthToPasskeyMigrationPlan,
} from '@muabase/headless-sdk/auth';
import { client } from '@/lib/muabase';

export async function onboardWithOAuthAndPasskey(params: {
  idToken: string;         // Google, Apple, or Supabase Auth JWT
  jwksPublicKey: JsonWebKey;
  account: string;         // Muabase account handle (e.g. 'alice-foodie')
  recoveryAccount: string; // Distinct guardian/recovery account
  credentialId: Uint8Array;
  pubkeySpki: Uint8Array;  // 91-byte P-256 SPKI DER from navigator.credentials.create()
  userEncryptionSecret: Uint8Array; // 32-byte key derived client-side
}) {
  // 1. Verify OIDC JWT signature + claims in WebCrypto and derive zero-PII commitments
  const plan = await buildOAuthToPasskeyMigrationPlan({
    provider: 'supabase', // or 'google' / 'apple'
    idToken: params.idToken,
    jwk: params.jwksPublicKey,
    validation: {
      expectedIssuer: process.env.NEXT_PUBLIC_OIDC_ISSUER || OIDC_ISSUERS.google,
      expectedAudience: process.env.NEXT_PUBLIC_OIDC_AUDIENCE || 'authenticated',
    },
    appSalt: process.env.MUABASE_OAUTH_SALT!, // >= 16-char deployment salt (kept off-chain)
    account: params.account,
    credentialId: params.credentialId,
    rpId: 'dining.example.com',
    pubkeySpki: params.pubkeySpki,
    allowedServices: ['evals', 'staged-tx', 'groups', 'lease'], // Scoped passkey permissions
    recoveryAccount: params.recoveryAccount,
    badgeDomain: 'verified-diner',
    // Private email / saved bookmarks stay off-chain inside AES-256-GCM ciphertext
    privateProfile: { email: 'user@example.com', dietaryNotes: 'Halal-only' },
    profileViewers: [{ viewerId: params.account, secret: params.userEncryptionSecret }],
  });

  // 2. Register scoped P-256 passkey in auth-delg (0 plaintext PII on-chain)
  await client.authDelg.registerPasskey(plan.passkeyRegistration);

  // 3. Issue recallable domain_badge anchored to salted OAuth commitment
  await client.creds.issueDomainBadge(plan.domainBadgeArgs);

  // 4. Store plan.profileEnvelope in Zone 3 object/IPFS storage or local encrypted cache
  return plan;
}
```

### Gasless Onboarding Without Friction (`creds::configureSponsorPolicy`)

New diners shouldn't manage tokens or gas just to rank restaurants. App operators sponsor CPU/storage quotas for badged or walk-up voucher users via `creds`:

```typescript
// actions/configureDiningSponsorship.ts
import { client } from '@/lib/muabase';

export async function enableGaslessDiningActions() {
  return client.creds.configureSponsorPolicy({
    required_domain_badge: 'verified-diner',
    allow_voucher_onboarding: true,
    allowed_actions: ['evals::recordPairwiseVote', 'staged-tx::attestEvidence'],
    max_tx_per_epoch: 50,
    max_cpu_ns_per_epoch: 5_000_000,
    max_storage_bytes_per_account: 65_536,
    epoch_duration_sec: 86_400,
    epoch_budget_cpu_ns: 500_000_000,
    total_budget_cpu_ns: 10_000_000_000,
  });
}
```

---

## 4. Restaurant Profiles & Photo Commitments (3-Zone Media Boundary)

In Muabase v2, **do not** force casual restaurant map pins into RWA financial pools. Keep restaurant names, geolocation, menus, and dish photos in fast **Zone 3** CDN/object storage (e.g., S3, Cloudflare R2, IPFS, or existing Postgres metadata), and anchor deterministic **32-byte SHA-256 artifact digests** in Zone 1 (`evals`) so rankings stay tamper-evident and cheap:

```typescript
// actions/registerVenueDigest.ts
import { computeSha256Hex } from '@muabase/headless-sdk';

export interface VenueMetadata {
  canonicalSlug: string;   // e.g. "us-nyc-tatiana-by-kwame"
  name: string;
  city: string;
  coverPhotoSha256: string; // SHA-256 of image bytes stored on CDN/R2
}

export async function buildVenueArtifactDigest(venue: VenueMetadata): Promise<string> {
  // Deterministic 32-byte digest used as candidateDigest in evals
  return computeSha256Hex(
    JSON.stringify({
      canonicalSlug: venue.canonicalSlug,
      city: venue.city,
      coverPhotoSha256: venue.coverPhotoSha256,
      name: venue.name,
    }),
  );
}
```

> **When to use `tokens::configureAssetPool`:** Reserve `tokens` (`asset_pool` with `tangibleRatioBps >= 5100` and accredited `"rwa-appraiser"` attestation) strictly for **tokenized Supper Club / Chef's Table Event Series** or fractional culinary co-op memberships—never for casual map listings.

---

## 5. Anti-Pay-to-Play Condorcet Rankings & Offline Merkle Proofs (`evals`)

When a diner logs a spot, present head-to-head comparisons against places they have visited. Instead of a proprietary server-side Elo that anyone can suspect of pay-to-play boosting, `evals` runs **Schulze Condorcet pairwise rounds** strictly over **32-byte venue artifact digests** (structurally preventing numeric human ranking) and emits an immutable `RankingReceipt`:

```typescript
// actions/rankComparison.ts
import { client } from '@/lib/muabase';

export async function openVenueRankingRound(venueDigests: string[]) {
  return client.evals.createRankingRound({
    namespace: 'dining-guild',
    candidateDigests: venueDigests, // >= 2 distinct 32-byte SHA-256 venue artifact digests
    requiredDomain: 'verified-diner',
  });
}

export async function submitHeadToHeadChoice(params: {
  roundId: number;
  winnerDigest: string;
  loserDigest: string;
  receiptDigestHash?: string; // Optional POS receipt hash
}) {
  return client.evals.recordPairwiseVote({
    roundId: params.roundId,
    winnerDigest: params.winnerDigest,
    loserDigest: params.loserDigest,
    evidenceDigest: params.receiptDigestHash ?? null,
  });
}

export async function publishAuditableCityRanking(roundId: number) {
  const receipt = await client.evals.finalizeRankingRound(roundId);
  // Fetch raw Trie proof from psinode (verify offline via tools/verify-merkle-proof.mjs or MCP)
  const proofBundle = await client.fetchStateProof({
    db: 'service',
    keyUtf8: `evals:receipt:${roundId}`,
  });
  return { receipt, proofBundle };
}
```

> **High-throughput city feeds:** If a global city leaderboard handles thousands of casual swipes per minute off-chain, tally ballots off-chain in Zone 3 and commit the deterministic Schulze result on-chain via `client.evals.anchorOffchainRankingReceipt(...)` with a verifiable `verifierQuorumHash`.

---

## 6. Collaborative Guide Permissions via `groups` & 3–7 Peer Circles

Replace brittle Postgres Row-Level Security policies for shared city guides, *"Best Halal Tacos NYC"* lists, and editorial boards with fractal concentric `groups` and bounded **3–7 peer Circles** (`bindAuthPolicy`):

```typescript
// actions/guidePermissions.ts
import { computeSha256Hex } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export async function setupEditorialGuideCircle(params: {
  guideAccount: string;
  guideName: string;
  charterText: string;
  coEditors: string[]; // Recommended 3–7 peers per Circle
}) {
  const charterHash = await computeSha256Hex(params.charterText);

  // 1. Create the standing curation Group
  const groupId = await client.groups.createGroup({
    account: params.guideAccount,
    parentGroupId: null,
    label: params.guideName,
    charterHash,
    requiredDomain: 'verified-diner',
    endsAt: null,
  });

  // 2. Create a 3–7 peer editorial Circle for co-signing guide updates
  const circleId = await client.groups.createCircle({
    parentGroupId: groupId,
    namespace: 'dining-guild',
    label: `${params.guideName} Editors`,
    mandateHash: charterHash,
    lifecycle: 'STANDING',
    minSize: 3,
    maxSize: 7,
    quorumThreshold: 2,
    requiredDomain: 'verified-diner',
    initialMembers: params.coEditors,
  });

  // 3. Preview explicit intent_hash and bind Circle as auth-dyn permission policy
  const preview = client.groups.previewBindAuthPolicy({
    account: params.guideAccount,
    serviceName: 'evals',
    methodName: 'finalizeRankingRound',
    circleId,
  });

  await client.groups.bindAuthPolicy({
    account: params.guideAccount,
    serviceName: 'evals',
    methodName: 'finalizeRankingRound',
    circleId,
    intentHash: preview.intentHash,
  });

  return { groupId, circleId };
}
```

Any member can later be recalled via evidence-gated `client.groups.proposeRecall` (`quorum >= 2` with target recusal), and private editorial drafts stay protected behind `#[table(..., index = N)]` (private by default) + caller-scoped `#[view]` gates.

---

## 7. Tiered Proof-of-Visit *Bayyinah* (`staged-tx`)

Keep everyday bookmarking and personal notes instant; use **2-witness *Bayyinah* attestations** (`staged-tx`) specifically where high-trust verification matters: accrediting paid city critics, verifying Michelin/James Beard-tier dining challenges, or resolving disputed venue claims:

```typescript
// actions/logVisit.ts
import { computeSha256Hex } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export async function proposeVerifiedVisitEvidence(params: {
  receiptImageBuffer: Uint8Array;
  venueAccount: string;
}) {
  // Hash itemized POS receipt bytes client-side (zero plaintext PII on-chain)
  const receiptDigest = await computeSha256Hex(params.receiptImageBuffer);

  return client.stagedTx.proposeEvidenceAttestation({
    namespace: 'dining-guild',
    subjectDigest: receiptDigest,
    requiredDomain: 'verified-diner',
    witnessQuorum: 2,                    // Hard protocol floor >= 2
    conflictSet: [params.venueAccount],  // Venue cannot witness its own review
  });
}
```

---

## 8. Real-Time Reactive Tastemaker Feed Hook (`useMuabaseTable`)

Subscribe React web or mobile UIs directly to live `psinode` Server-Sent Events (SSE) using canonical GraphQL queries (`evidenceAttestations` in `staged-tx`, or `rankingRounds` in `evals`):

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
    table: 'evidenceAttestations',
    query: `query DiningAttestations($namespace: String!) {
      evidenceAttestations(namespace: $namespace, first: 25) {
        edges {
          node {
            attestationId
            namespace
            proposer
            subjectDigest
            witnessQuorum
            quorumSatisfied
          }
        }
      }
    }`,
    variables: { namespace: 'dining-guild' },
    pollIntervalMs: 3000,
  });

  if (loading) return <div className="p-4 text-gray-500">Connecting to Wasm Trie Feed...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error.message}</div>;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <h2 className="text-2xl font-bold tracking-tight">Live Verified Dining Feed</h2>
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

## 9. Monetized Supper Clubs & Paid Guides (`93%` Creator Split + `IntentPreview`)

Facilitate intimate Chef's Table dinners or paid tastemaker guides with deterministic pre-flight `IntentPreview` receipts (`muabase.intent.v1` + explicit `intentHash`) and governed `93/4/3` payouts via Stripe Connect or crypto rails (`<= 500 bps` SaaS ceiling). You can call the lower-level services directly (shown below) or use `createDiningRecipe` from `@muabase/headless-sdk/recipes`:

```typescript
// actions/bookSupperClub.ts
import { client } from '@/lib/muabase';

export async function reserveSupperClubSeats(params: {
  clubId: number;
  seats: number;
  pricePerSeatCents: number;
  preConditionEvidenceHash: string;
}) {
  const totalAmountCents = params.seats * params.pricePerSeatCents;
  const commonLease = {
    lessor: 'host-chef',
    tokenId: params.clubId,
    durationSec: 14_400, // 4-hour dining usufruct
    grossPayment: { value: totalAmountCents * 100 }, // 4-decimal integer units
    paymentTokenId: 1,
    preConditionEvidenceHash: params.preConditionEvidenceHash,
    protocolSaasFeeBps: 300,   // 3% platform fee (hard ceiling <= 500 bps)
    riskPoolFeeBps: 400,       // 4% mutual protection pool
    custodianAccount: 'dining-custody',
    custodianFeeBps: 0,
    charitySinkAccount: 'charity',
    settleImmediately: false,
  };

  // 1. Render deterministic IntentPreview (What System Guarantees vs What You Choose)
  const leasePreview = client.lease.previewCreateLease(commonLease);

  // 2. Commit dining usufruct lease with explicit caller-supplied intentHash
  const lease = await client.lease.createLease({
    ...commonLease,
    intentHash: leasePreview.intentHash,
  });

  // 3. Preview & emit non-custodial Stripe Connect 93/4/3 split intent
  const splitInput = {
    leaseId: Number(lease.leaseId || 401),
    railType: 'stripe_connect',
    grossAmountCents: totalAmountCents,
    lenderAccount: 'host-chef',
    saasFeeBps: 300,
    riskPoolFeeBps: 400,
    settlementTrack: 'EXTERNAL_ATTESTED' as const,
  };
  const splitPreview = client.payrails.previewSplitIntent(splitInput);

  const split = await client.payrails.generateSplitIntent({
    ...splitInput,
    intentHash: splitPreview.intentHash,
  });

  return { lease, split, leasePreview, splitPreview };
}
```

### Fee Distribution Breakdown

$$
\text{Gross Booking Revenue} = 100\%
$$

- **93% $\rightarrow$ Host Chef / Tastemaker:** Autonomous payout with integer remainder protection.
- **4% $\rightarrow$ Mutual Risk Pool (`riskpool`):** Underwrites verified kitchen cancellations or bad event claims via `claims` `TriageReceipt`.
- **3% $\rightarrow$ Your App Platform:** Sustainable SaaS revenue (`<= 500 bps` governed cap) without pay-to-play ad extraction.

---

## 10. Zero-*Riba* Cancellation Guard (`lease::processLateReturn`)

Web2 reservation platforms make enemies of diners by pocketing 100% of cancellation penalties as platform revenue. Muabase enforces a deterministic two-part invariant in `lease::processLateReturn`:

1. **Direct Kitchen Restitution:** Reimburses verified perishable prep costs (`actualCost`), gated by either bilateral `lesseeCoSigned: true` or an independent `claims` `TriageReceipt` (`triageCaseId`).
2. **Charity Sink Deterrence:** Routes 100% of any punitive no-show surcharge (`lateDeterrentPenalty`) to `"charity"` (`charity_sink`), guaranteeing neither your platform nor the host profits from misfortune.

```typescript
// actions/cancelBooking.ts
import { client } from '@/lib/muabase';

export async function cancelDiningReservation(params: {
  leaseId: number;
  actualKitchenCostCents: number;
  punitiveLateFeeCents: number;
  postConditionEvidenceHash: string;
  triageCaseId?: number;
  lesseeCoSigned: boolean;
}) {
  return client.lease.processLateReturn({
    leaseId: params.leaseId,
    actualCost: { value: params.actualKitchenCostCents * 100 },
    lateDeterrentPenalty: { value: params.punitiveLateFeeCents * 100 },
    postConditionEvidenceHash: params.postConditionEvidenceHash,
    triageCaseId: params.triageCaseId ?? null,
    lesseeCoSigned: params.lesseeCoSigned,
  });
}
```

---

## 11. Dual-Locale Terminology Switcher

Present identical Wasm invariants in either consumer/institutional wording (`"institutional"`) or *Fiqh al-Mu‘amalat* terminology (`"muamalat"`) via the off-chain dictionary in `@muabase/headless-sdk`:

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
        {locale === 'institutional' ? 'Tastemaker Mode' : 'Fiqh al-Muamalat Mode'}
      </button>
      <span className="text-xs text-zinc-400">
        {client.translateTerm('evals', locale)} ({locale})
      </span>
    </div>
  );
}
```

---

## Next Steps

- Inspect the [P2P Rental Blueprint](fashion-guild.md), [Cooperative Blueprint](mizanvest.md), or [Amanah Full-Reserve Cooperative Blueprint](amanah-cooperative.md).
- Read the complete protocol specification in [MUABASE_SPEC.md](../doc/MUABASE_SPEC.md) and design thesis in [REGULATORY_THESIS.md](../doc/REGULATORY_THESIS.md).
