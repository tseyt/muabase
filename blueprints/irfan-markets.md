# Quickstart: Build a Principal-Protected Forecasting Protocol on Muabase

This quickstart guides you through building a principal-protected, yield-funded forecasting protocol using `@muabase/headless-sdk`. Inspired by [Irfan.Markets](https://tseyt.gitlab.io/irfan-markets), this architecture rewards analytical research with yield-derived bounties while keeping participant principal intact (*Zero-Maysir*).

Key architectural properties:
- **100% Principal Protection (Zero-*Maysir* Invariant):** Forecasters never risk their capital. Deposited funds sit in a **Unified Yield Vault** (`principal_lock`) governed by deterministic `u128` fixed-point math (zero `f64`). When a market resolves, 100% of principal is returned to all participants.
- **Ju‘alah Reward Structure (*Ju‘alah al-Irfan*):** Rewards are framed legally and jurisprudentially as performance bounties (*Ju‘alah*) derived exclusively from redirected *yield*, settled via quorum-gated `payrails::createBountyPayoutSplit`, never from other contestants' forfeited losses.
- **Time-Weighted Conviction (Prize Shares):** Early and steadfast predictions accrue higher reward weight via $\text{Prize Shares} = \text{Principal} \times \text{Duration}$ (`stake_seconds`), neutralizing last-minute speculative front-running.
- **Zero-House Extraction & Charity Surplus Sink:** Unclaimed or unwon yield is never retained by the protocol operator; 100% of surplus is routed to a community charity sink (`charity_sink_account` / *Masraf al-Sadaqah*).
- **Binary *Bayyinah* Resolution Gate:** Disputed or complex market outcomes require verification by a 2-witness quorum holding Circle-governed domain competence credentials (`domain_badge` / *IkhtisasTag* in `creds`, outside `conflict_set`).
- **Artifact-Only Condorcet & Zero People-Ranking:** `evals` ranks 32-byte outcome artifact digests only; global numeric person-scoring is prohibited.
- **Explicit Pre-Flight Intent (`muabase.intent.v1`):** Yield allocations and bounty payouts surface an `IntentPreview` and require an explicit caller-supplied `intentHash`.

---

## 1. Installation

Install the headless SDK and its peer dependencies in your Next.js, Vite, or React Native project:

```bash
npm install @muabase/headless-sdk
```

---

## 2. Initialize the Client

Connect directly to your local `psinode` or RPC gateway without backend middleware:

```typescript
// lib/muabase.ts
import { createMuabaseClient } from '@muabase/headless-sdk';

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || 'http://localhost:8080',
  locale: 'institutional', // or 'muamalat'
  account: 'forecaster1',
});
```

---

## 3. Create an Ethical Forecasting Market (Creator Flow)

Your forecasting app stores its own typed market metadata while delegating outcome ranking to a tenant-isolated `evals` `RankingRound` over outcome artifact digests:

```typescript
// actions/createMarket.ts
import { client } from '@/lib/muabase';

export async function createEthicalPredictionMarket(params: {
  outcomeDigests: string[]; // SHA-256 digest per discrete outcome
  oracleAccount: string;
}) {
  return await client.evals.createRankingRound({
    namespace: 'irfan-markets',
    candidateDigests: params.outcomeDigests,
    conflictSet: [params.oracleAccount],
    requiredDomain: 'forecast-verifier', // Circle-governed domain badge
  });
}
```

---

## 4. Real-Time Market Board Hook

Use `useMuabaseTable` to subscribe to active namespace-scoped ranking rounds directly from memory-mapped Trie storage (`Triedent`):

```tsx
// components/MarketBoard.tsx
'use client';

import React from 'react';
import { useMuabaseTable } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export function MarketBoard() {
  const { data: rounds, loading, error } = useMuabaseTable({
    client,
    service: 'evals',
    table: 'RankingRoundTable',
    query: '{ rankingRoundTable { roundId namespace candidateDigests finalized } }',
    filter: (r: any) => r.namespace === 'irfan-markets' && !r.finalized,
    pollIntervalMs: 3000,
  });

  if (loading) return <div>Loading active forecasting rounds...</div>;
  if (error) return <div>Failed to load rounds: {error.message}</div>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4">
      {rounds.map((r: any) => (
        <div key={r.roundId} className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-white shadow-md">
          <span className="text-xs font-mono text-teal-400">Round #{r.roundId} ({r.namespace})</span>
          <p className="mt-2 text-sm text-slate-300">
            Outcomes tracked: {r.candidateDigests.length} artifact digests
          </p>
        </div>
      ))}
    </div>
  );
}
```

---

## 5. Allocate Stake to an Outcome (Forecaster Flow)

Forecasters deposit principal into the Unified Yield Vault (`yields`). Their principal remains 100% intact while redirecting generated `u128` fixed-point yield into the prize pool:

```typescript
// actions/allocateStake.ts
import { client } from '@/lib/muabase';

export async function stakeConviction(params: {
  marketId: number;
  outcomeIndex: number;
  principalAmountUsd: number;
}) {
  // Principal is locked in the Unified Yield Vault with zero risk of capital loss
  const position = await client.yields.allocateYieldStake({
    marketId: params.marketId,
    outcomeIndex: params.outcomeIndex,
    principalAmountUsd: params.principalAmountUsd,
    staker: client.account,
    rail: 'solana_marinade',
  });

  console.log(`Position Created! ID: ${position.positionId}, Accruing Prize Shares...`);
  return position;
}
```

---

## 6. Quorum-Gated *Ju‘alah* Bounty Payout (`payrails`)

Once a 2-witness *Bayyinah* attestation (`staged-tx`) confirms an analytical deliverable, `payrails::createBountyPayoutSplit` emits a zero-fee non-custodial payout intent bound to `settlementTrack` and `intentHash`:

```typescript
// actions/payrailsBounty.ts
import { client } from '@/lib/muabase';

export async function disburseJuAlahBounty(params: {
  attestationId: number;
  bountyId: number;
  recipientVault: string;
  payoutAmountCents: number;
  deliverableDigest: string;
  intentHash: string; // 64-hex SHA-256 of muabase.intent.v1 IntentPreview
}) {
  return await client.payrails.createBountyPayoutSplit({
    attestationId: params.attestationId,
    namespace: 'irfan-markets',
    bountyId: params.bountyId,
    railType: 'evm_safe',
    recipientVault: params.recipientVault,
    payoutAmountCents: params.payoutAmountCents,
    deliverableDigest: params.deliverableDigest,
    settlementTrack: 'EXTERNAL_ATTESTED',
    intentHash: params.intentHash,
  });
}
```

---

## 7. Market Resolution & Zero-Risk Claim Flow

When the market concludes, the outcome evidence digest is gated by a tenant-isolated 2-witness *Bayyinah* attestation (`staged-tx::proposeEvidenceAttestation`), emitting an immutable `AttestationReceipt` once two independent badged witnesses sign:

### Market Resolution
```typescript
// actions/resolveMarket.ts
import { client } from '@/lib/muabase';

export async function resolveMarket(params: {
  evidenceHash: string; // Cryptographic SHA-256 hash of official event record
  conflictAccounts: string[];
}) {
  return await client.stagedTx.proposeEvidenceAttestation({
    namespace: 'irfan-markets',
    subjectDigest: params.evidenceHash,
    requiredDomain: 'forecast-verifier',
    witnessQuorum: 2, // Binary Bayyinah floor >= 2
    conflictSet: params.conflictAccounts,
  });
}
```

### Claiming Principal & Yield Bounties
```typescript
// actions/claimReward.ts
import { client } from '@/lib/muabase';

export async function claimForecastingReward(positionId: number) {
  // Guarantees 100% principal return; adds pro-rata yield if prediction was correct
  const result = await client.yields.claimYieldReward({ positionId });

  console.log(`Principal Returned (100%): $${result.principalRefundUsd}`);
  if (result.yieldPrizeRewardUsd > 0) {
    console.log(`Ju'alah Yield Prize Won: $${result.yieldPrizeRewardUsd}`);
  } else {
    console.log(`Prediction incorrect. Principal fully preserved. Zero capital lost.`);
  }

  return result;
}
```

---

## 8. Dual-Locale Terminology Switcher

Switch dynamically between mainstream institutional terms and classical *Fiqh al-Mu‘amalat* terms:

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
    <div className="flex items-center space-x-3 p-3 bg-slate-800 rounded-lg">
      <button 
        onClick={toggle}
        className="px-4 py-2 text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition"
      >
        Mode: {locale === 'institutional' ? '📊 Institutional Forecasting' : '⚖️ Fiqh al-Mu‘amalat'}
      </button>

      <span className="text-xs text-slate-400">
        Active Terms: {locale === 'institutional' 
          ? 'Principal-Protected Vault • Prize Shares • Time-Weighted Conviction' 
          : 'Hifz al-Asl • Ju‘alah al-Irfan • Bayyinah Resolution'}
      </span>
    </div>
  );
}
```

---

## 9. Summary of Mathematical Guarantees

| Invariant | Canonical Key | Contract / Wasm Mechanism | Regulatory / Jurisprudential Reference |
| :--- | :--- | :--- | :--- |
| **Zero-*Maysir* (No Gambling)** | `principal_lock` | 100% principal preservation lock; principal can never be forfeit | Qur'an 5:90–91; Prohibition of zero-sum wagering (*Qimar*) |
| **Ju‘alah Reward Legality** | `evals` / `payrails` | Prizes funded strictly from `u128` yield via quorum-gated `createBountyPayoutSplit` | AAOIFI Shariah Std 15 (Ju‘alah); Performance wage validity |
| **Time-Weighted Conviction** | `evals` | $\text{Prize Shares} = \text{Principal} \times \text{Duration}$ (`stake_seconds`) | Neutralizing speculative front-running & rewarding early research |
| **Zero House Extraction** | `charity_sink` | 100% of unwon yield routed to `charity_sink_account` (`"charity"`) | Qur'an 2:278–279; Non-profiteering surplus routing |
| **Binary *Bayyinah* Gate** | `evidence_gate` / `claim_council` | 2-witness quorum (`domain_badge` + `conflict_set` recusal) for disputed resolutions | Qur'an 2:282; AAOIFI Standard No. 5 (Guarantees & Testimony) |
| **Circle-Governed Credentials** | `domain_badge` | Non-transferable `DomainBadgeRecord` (zero global numeric person-scoring) | [`doc/REGULATORY_THESIS.md`](../doc/REGULATORY_THESIS.md) (not legal advice) |
