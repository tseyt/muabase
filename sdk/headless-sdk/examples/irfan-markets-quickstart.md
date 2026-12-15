# Quickstart: Build an Ethical Positive-Sum Forecasting Protocol on Muabase (15 Minutes)

This quickstart guides you through building a principal-protected, positive-sum forecasting and prediction market protocol (outcompeting speculative zero-sum casinos like Polymarket) using `@muabase/headless-sdk`. Inspired by [Irfan.Markets](https://tseyt.gitlab.io/irfan-markets), this architecture rewards deep analytical research while guaranteeing zero gambling loss (*Maysir*).

Key architectural advantages:
- **100% Principal Protection (Zero-*Maysir* Invariant):** Forecasters never risk their capital. Deposited funds sit in a **Unified Yield Vault** (`principal_lock`) earning native staking or RWA yield (e.g., Marinade mSOL, tokenized T-Bills, or low-risk cooperative yield). When a market resolves, 100% of principal is returned to all participants.
- **Ju‘alah Reward Structure (*Ju‘alah al-Irfan*):** Rewards are framed legally and jurisprudentially as performance bounties (*Ju‘alah*) derived exclusively from redirected *yield*, never from other contestants' forfeited losses.
- **Time-Weighted Conviction (Prize Shares):** Early and steadfast predictions accrue higher reward weight via $\text{Prize Shares} = \text{Principal} \times \text{Duration}$ (`stake_seconds`), neutralizing last-minute speculative front-running.
- **Zero-House Extraction & Charity Surplus Sink:** Unclaimed or unwon yield is never retained by the protocol operator; 100% of surplus is routed to a community charity sink (`charity_sink_account` / *Masraf al-Sadaqah*).
- **Binary *Bayyinah* Resolution Gate:** Disputed or complex market outcomes require verification by an authorized oracle or a 2-witness quorum holding verified reliability (`trust_score` / `AdalahScore`) and domain expertise (`domain_badge` / `IkhtisasTag`).
- **Soulbound Skill Points:** Accurate forecasters accumulate non-transferable reputation credentials rather than speculative governance tokens, establishing an auditable track record for institutional knowledge workers.
- **Dual-Locale Terminology:** Seamlessly toggle between commercial forecasting labels and classical *Fiqh al-Mu‘amalat* terms.

---

## 1. Installation

Install the headless SDK and its peer dependencies in your Next.js, Vite, or React Native project:

```bash
npm install @muabase/headless-sdk
```

---

## 2. Initialize the Client

Connect directly to your local `psinode` or testnet RPC gateway without backend middleware:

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
  question: string;
  category: string;
  outcomes: string[];
  outcomeDigests: string[]; // SHA-256 digest per discrete outcome
  resolutionTimestamp: number;
  descriptionHash: string;  // SHA-256 of resolution criteria documentation
}) {
  return await client.forecasting.markets.create({
    namespace: 'irfan-markets',
    question: params.question,
    category: params.category,
    outcomes: params.outcomes,
    outcomeDigests: params.outcomeDigests,
    resolutionTimestamp: params.resolutionTimestamp,
    oracleAccount: 'oracle-service',
    minTrustScore: 7000, // Minimum 70.00% trust score required to participate
    descriptionHash: params.descriptionHash,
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

Forecasters deposit principal into the Unified Yield Vault. Their principal remains 100% intact while redirecting generated yield into the prize pool. The user immediately begins accruing time-weighted **Prize Shares**:

```typescript
// actions/allocateStake.ts
import { client } from '@/lib/muabase';

export async function stakeConviction(params: {
  marketId: number;
  outcomeIndex: number;
  principalAmountUsd: number;
}) {
  // Principal is locked in the Unified Yield Vault with zero risk of capital loss
  const position = await client.forecasting.vault.allocateStake({
    marketId: params.marketId,
    outcomeIndex: params.outcomeIndex,
    principalAmountUsd: params.principalAmountUsd,
    rail: 'solana_marinade', // External liquid staking yield bridge
  });

  console.log(`Position Created! ID: ${position.positionId}, Accruing Prize Shares...`);
  return position;
}
```

---

## 6. Cross-Chain Yield Bridge & External Vault Intent

When funding stakes via external liquid staking assets (e.g. Marinade mSOL on Solana or Compound USDC on EVM), an `ExternalVault` intent is dispatched without custodial intermediary keys:

```typescript
// actions/externalVaultStake.ts
import { client } from '@/lib/muabase';

export async function bridgeStakingYield(marketId: number, solAmount: number) {
  // Generates non-custodial Miniscript / Solana Squads deposit instruction
  return await client.transact('ext-vault', 'generateYieldDepositIntent', {
    marketId,
    sourceChain: 'solana_mainnet',
    yieldProvider: 'marinade_msol',
    depositAmountLamports: solAmount * 1e9,
    beneficiaryAccount: client.account,
  });
}
```

---

## 7. Market Resolution & Zero-Risk Claim Flow

When the market concludes, the outcome evidence digest is gated by a tenant-isolated 2-witness *Bayyinah* attestation (`staged-tx::proposeEvidenceAttestation`), emitting an immutable `AttestationReceipt` once two qualified witnesses sign:

### Market Resolution
```typescript
// actions/resolveMarket.ts
import { client } from '@/lib/muabase';

export async function resolveMarket(params: {
  marketId: number;
  winningOutcomeIndex: number;
  evidenceHash: string; // Cryptographic SHA-256 hash of official event record
}) {
  return await client.forecasting.markets.resolve({
    namespace: 'irfan-markets',
    marketId: params.marketId,
    winningOutcomeIndex: params.winningOutcomeIndex,
    evidenceHash: params.evidenceHash,
    witnessQuorum: 2, // Binary Bayyinah floor >= 2
    requiredDomain: 'forecast-verifier',
  });
}
```

### Claiming Principal & Yield Bounties
```typescript
// actions/claimReward.ts
import { client } from '@/lib/muabase';

export async function claimForecastingReward(positionId: string) {
  // Guarantees 100% principal return; adds pro-rata yield if prediction was correct
  const result = await client.forecasting.vault.claim(positionId);

  console.log(`Principal Returned (100%): $${result.principalRefundUsd}`);
  if (result.yieldPrizeRewardUsd > 0) {
    console.log(`Ju'alah Yield Prize Won: $${result.yieldPrizeRewardUsd}`);
    console.log(`Skill Points Earned: +${result.skillPointsEarned} AdalahScore`);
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
| **Ju‘alah Reward Legality** | `evals` / `Ju'alah` | Prizes funded strictly from productive yield, never participant stakes | AAOIFI Shariah Std 15 (Ju‘alah); Performance wage validity |
| **Time-Weighted Conviction** | `evals` | $\text{Prize Shares} = \text{Principal} \times \text{Duration}$ (`stake_seconds`) | Neutralizing speculative front-running & rewarding early research |
| **Zero House Extraction** | `charity_sink` | 100% of unwon yield routed to `charity_sink_account` | Qur'an 2:278–279; Absolute bar on predatory bookmaking profit |
| **Binary *Bayyinah* Gate** | `claim_council` / `evals` | 2-witness quorum (`trust_score` + `domain_badge`) for disputed resolutions | Qur'an 2:282; AAOIFI Shariah Std 5 (Guarantees & Testimony) |
| **Non-Monetizable Skill** | `trust_score` / `domain_badge` | Non-transferable `AdalahScore` & `IkhtisasTag` records | Pure software exemption; NYC BitLicense `23 NYCRR § 200.2(q)` |
