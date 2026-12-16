# Quickstart: Build a P2P Rental Marketplace on Muabase

This quickstart shows how to build a peer-to-peer luxury fashion and equipment rental marketplace using `@muabase/headless-sdk` and Muabase's deterministic state-transition primitives.

Key architectural properties:
- **93% Lender Take-Home:** Slashes incumbent platform take-rates (typically 20–30%) down to a governed `3%` SaaS fee (`<= 500 bps` ceiling) + `4%` mutual risk pool (`risk_pool` / *Takaful*).
- **Zero-*Riba* Deterrence:** 100% of punitive late-return penalties are hard-routed to a designated community charity sink (`charity_sink`, contract field `charity_sink_account`).
- **Peer Triage Committee (`claim_council` / *Majlis al-Tahkim*):** Disputed returns are arbitrated by independent guild peers via photo evidence hashes (`claims::submitTriageCase` → `TriageReceipt`) rather than opaque centralized customer support.
- **Dual-Witness Evidentiary Gate (*Bayyinah*):** Before claims or releases execute, 2 independent witnesses holding Circle-governed domain competence credentials (`domain_badge` / *IkhtisasTag* in `creds`) attest to the evidence hash (zero global numeric person-scoring).
- **Explicit Pre-Flight Intent (`muabase.intent.v1`):** Borrowers and lenders review an unmanipulated `IntentPreview` and submit an explicit 64-hex `intent_hash` before signing consequential actions.
- **Co-Owner Priority Window (`priority_window` / *Haqq al-Shuf‘ah*):** Fractional co-owners enjoy an automated pre-emption window before external bookings or purchases execute.
- **Dual-Locale Presentation:** Seamlessly toggle off-chain UI labels between standard `"institutional"` terminology and explicit `"muamalat"` (*Fiqh al-Mu‘amalat*) terms.

---

## 1. Installation

Install the headless SDK and its peer dependencies in your Next.js, Vite, or React Native project:

```bash
npm install @muabase/headless-sdk
```

---

## 2. Initialize the Client

Configure the client to connect directly to your local `psinode` or RPC gateway without backend middleware:

```typescript
// lib/muabase.ts
import { createMuabaseClient } from '@muabase/headless-sdk';

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || 'http://localhost:8080',
  locale: 'institutional', // or 'muamalat'
});
```

---

## 3. List a Luxury Asset for Rental (Lender Flow)

Lenders register physical garments, accessories, or camera kits into the guild's `asset_pool` (`AssetPoolConfig`). The item is attested by an accredited `"rwa-appraiser"` badge holder (`creds`) with tangible asset floor guarantees (`tangibleRatioBps >= 5100`) and optional `requiredDomainBadge` gating:

```typescript
// actions/listAsset.ts
import { client } from '@/lib/muabase';

export async function listDesignerGarment(params: {
  tokenId: number;
  legalWrapperHash: string;
  appraiserAccount: string;         // Must hold active "rwa-appraiser" badge in creds
  appraiserAttestationHash: string; // 64-hex SHA-256 appraisal digest
}) {
  return await client.tokens.configureAssetPool({
    tokenId: params.tokenId,
    legalWrapperHash: params.legalWrapperHash,
    maxHolders: 99,
    requiredDomainBadge: null,      // Optional Circle-governed domain_badge gate
    appraiserAccount: params.appraiserAccount,
    appraiserAttestationHash: params.appraiserAttestationHash,
    tangibleRatioBps: 10000,        // 100% tangible asset backing (tangible_floor >= 5100)
    priorityWindowSec: 86400,       // 24h co-owner priority window (Haqq al-Shuf'ah)
    custodianAccount: 'custodian',
    custodianFeeBps: 0,
    charitySinkAccount: 'charity',
  });
}
```

---

## 4. Real-Time Guild Catalog Hook

Use `useMuabaseTable` to subscribe to active rental inventory (`lease`). Data updates reactively via Server-Sent Events (SSE) directly from memory-mapped Trie storage (`Triedent`):

```tsx
// components/ItemCatalog.tsx
'use client';

import React from 'react';
import { useMuabaseTable } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export function ItemCatalog() {
  const { data: leases, loading, error } = useMuabaseTable({
    client,
    service: 'lease',
    table: 'LeaseTable',
    query: '{ leaseTable { leaseId lessor lessee grossPayment status } }',
    filter: (lease: any) => lease.status === 'Active',
    pollIntervalMs: 5000, // Fallback interval (ms) if SSE reconnects
  });

  if (loading) return <div>Loading verified inventory...</div>;
  if (error) return <div>Error loading catalog: {error.message}</div>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {leases.map((lease: any) => (
        <div key={lease.leaseId} className="border rounded p-4 shadow-sm">
          <h3 className="font-bold">Asset #{lease.assetId || lease.leaseId}</h3>
          <p className="text-sm text-gray-600">Lessor: {lease.lessor}</p>
          <p className="text-sm">
            Rate: ${(((lease.grossPayment?.value ?? lease.grossPayment) || 0) / 10000).toFixed(2)}
          </p>
          <p className="text-xs text-green-700">
            Lender Take-Home: 93% (${((((lease.grossPayment?.value ?? lease.grossPayment) || 0) * 0.93) / 10000).toFixed(2)})
          </p>
        </div>
      ))}
    </div>
  );
}
```

---

## 5. Checkout with Pre-Flight `IntentPreview` & 93%/4%/3% Split

Borrowers review a deterministic `muabase.intent.v1` `IntentPreview` (separating system guarantees from user choices) and sign its `intentHash` alongside client-side photographic condition attestation:

```typescript
// actions/checkout.ts
import { client } from '@/lib/muabase';

export async function rentLuxuryItem(params: {
  tokenId: number;
  durationDays: number;
  dailyRateCents: number;
  preConditionEvidenceHash: string;
  intentHash: string; // 64-hex SHA-256 of muabase.intent.v1 IntentPreview
}) {
  const grossUnits4 = params.durationDays * params.dailyRateCents * 100;

  const lease = await client.lease.createLease({
    lessor: 'asset-owner',
    tokenId: params.tokenId,
    durationSec: params.durationDays * 86400,
    grossPayment: { value: grossUnits4 },
    paymentTokenId: 1,
    preConditionEvidenceHash: params.preConditionEvidenceHash,
    protocolSaasFeeBps: 300, // Governed <= 500 bps SaaS cap
    riskPoolFeeBps: 400,
    custodianAccount: 'custodian',
    custodianFeeBps: 0,
    charitySinkAccount: 'charity',
    settleImmediately: false,
    intentHash: params.intentHash,
  });

  console.log(`Lease created! Lease ID: ${lease.leaseId}`);
  return lease;
}
```

---

## 6. Non-Custodial Multi-Chain / Stripe Split Payment

When settling outside the native chain (e.g., Stripe Connect destination charges, Bitcoin Taproot P2TR, or EVM Safe), dispatch a `Payrails` intent declaring `settlementTrack: 'EXTERNAL_ATTESTED'` and explicit `intentHash`. The protocol authors hold **zero keys**:

```typescript
// actions/splitSettlement.ts
import { client } from '@/lib/muabase';

export async function initiateStripeSplit(
  leaseId: number,
  grossAmountCents: number,
  intentHash: string,
) {
  // Generates split intent: 93% Lender, 4% Mutual Risk Pool, 3% SaaS Operator (<= 500 bps cap)
  return await client.payrails.generateSplitIntent({
    leaseId,
    railType: 'stripe_connect',
    grossAmountCents,
    lenderAccount: 'asset-owner',
    saasFeeBps: 300,
    riskPoolFeeBps: 400,
    settlementTrack: 'EXTERNAL_ATTESTED',
    intentHash,
  });
}
```

---

## 7. Returning an Item: Clean Return vs. Photo Damage Claim

When the rental period concludes, condition is confirmed deterministically:

### Clean Return
```typescript
import { client } from '@/lib/muabase';

export async function markReturnedClean(leaseId: number, postConditionHash: string) {
  // Records verified post-condition return digest and completes the lease cleanly
  return await client.lease.confirmCleanReturn({
    leaseId,
    postConditionEvidenceHash: postConditionHash,
  });
}
```

### Disputed Return (Triggering Tenant-Isolated Peer Triage + `processLateReturn`)
```typescript
import { client } from '@/lib/muabase';

export async function fileDamageClaim(params: {
  leaseId: string;
  respondent: string;
  claimedAmountUsd: number;
  preConditionHash: string;
  postConditionHash: string;
  repairQuoteHash: string;
}) {
  // Submits a tenant-isolated TriageCase to `claims` (recusal + quorum >= 2 + cap bound).
  // Once finalized, `lease::processLateReturn` or `riskpool::disburseTriagedPayout`
  // pulls the immutable TriageReceipt via `getTriageReceipt(caseId)`.
  return await client.claims.submitTriageCase({
    namespace: 'fashion-guild',
    evidenceDigests: [
      params.preConditionHash,
      params.postConditionHash,
      params.repairQuoteHash,
    ],
    conflictSet: [params.respondent],
    capAmount: { value: Math.round(params.claimedAmountUsd * 10000) },
    requiredApprovals: 2,
  });
}
```

---

## 8. Dual-Locale Presentation Switcher

Support both modern commercial terminology and authentic *Fiqh al-Mu‘amalat* terms via `@muabase/headless-sdk`'s off-chain locale dictionary:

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
    <div className="flex items-center space-x-3">
      <button 
        onClick={toggle}
        className="px-3 py-1 text-sm bg-gray-800 text-white rounded hover:bg-gray-700"
      >
        Mode: {locale === 'institutional' ? '🏢 Commercial Institutional' : '⚖️ Fiqh al-Mu‘amalat'}
      </button>

      <span className="text-xs text-gray-500">
        Current Mode: {locale}
      </span>
    </div>
  );
}
```

---

## 9. Summary of Mathematical Guarantees

| Invariant | Canonical Key | Contract / Wasm Mechanism | Regulatory / Jurisprudential Reference |
| :--- | :--- | :--- | :--- |
| **Zero-*Riba*** | `charity_sink` | 100% of late fees routed to `charity_sink_account` (`"charity"`) | Qur'an 2:278–279; AAOIFI Standard No. 9 (Ijarah) |
| **93% Payout (`<= 500 bps` Cap)** | `lease` | Governed `9300 bps` / `400 bps` / `300 bps` fixed integer split | Disintermediation of platform fee extraction |
| **Non-Custodial (`SELF_CUSTODY`)** | `payrails` | 0-key client-side multisig (Taproot / Safe / Stripe) | [`doc/REGULATORY_THESIS.md`](../doc/REGULATORY_THESIS.md) (Software-as-Free-Speech; not legal advice) |
| **Explicit *Niyyah*** | `intent_preview` | `muabase.intent.v1` `IntentPreview` + caller `intent_hash` | Hadith (*Innama al-A‘mal bi al-Niyyat*); zero dark patterns |
| **Binary *Bayyinah*** | `claim_council` / `evidence_gate` | 2-witness quorum (`domain_badge` + `conflict_set` recusal) | Qur'an 2:282; AAOIFI Standard No. 5 (Guarantees) |
| **Tangible Asset Floor** | `tangible_floor` | Non-par trading blocked if `tangible_ratio_bps < 5100` (`rwa-appraiser` attested) | AAOIFI Standard No. 17 & No. 21; Bay‘ al-Dayn |
| **Co-Owner ROFR** | `priority_window` | Automated pre-emption window (`priority_window_sec`) | Classical *Haqq al-Shuf‘ah* Pre-emption |
| **Circle-Governed Badges** | `domain_badge` | Non-transferable `DomainBadgeRecord` with evidence-backed recall | Zero global numeric person-scoring |
