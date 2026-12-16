# Quickstart: Build a Real Estate & Solar Cooperative on Muabase

This quickstart guides you through building a real-asset cooperative—pooling **Workforce Housing** and **Commercial Solar** assets—using `@muabase/headless-sdk`. Inspired by [MizanVest](https://tseyt.gitlab.io/mizanvest), this design emphasizes transparent asset backing, deterministic `u128` fixed-point yield smoothing, and verifiable ledger reads without intermediate API servers.

Key architectural properties:
- **Consensus-Hosted Signing & Treasury UIs (`sites`):** Application signing consoles and transparent public-square ledgers run on `psinode` with strict default CSP, reducing third-party CDN tampering surfaces.
- **Yield Stabilization Fund (*Sanduq al-Mizan / Himayah*):** Distribution smoothing targets an **8–12% annual band** using deterministic `u128` fixed-point integer math (zero `f64`), routing excess cash flow above 12% into a reserve fund and drawing from that reserve during shortfalls below 8%.
- **Risk-Sharing Without Fixed-Debt Promises:** In accordance with *Musharakah* equity principles, if the Yield Stabilization Fund is depleted, participants receive actual operational returns rather than fixed debt obligations.
- **Account-Sponsored Resource Quotas (`cpu-limit` & `creds`):** The Cooperative can absorb `psinode` bandwidth costs via `cpu-limit` and anti-Sybil `SponsorPolicy` quotas so members check balances and receive distributions without per-action gas friction.
- **Tangible Asset Floor (`tangible_floor >= 5100`):** Digital shares represent physical real estate (*A‘yan*) and solar usufruct rights (*Manafi‘*), attested by an accredited `"rwa-appraiser"` and enforcing `tangible_ratio_bps >= 5100` (default `10000` / 100%).
- **Co-Owner Right of First Refusal (*Haqq al-Shuf‘ah*):** Co-owners receive an automated pre-emption window (`priority_window_sec: 86400`, 24 hours) before secondary shares can be sold externally.
- **Explicit Pre-Flight Intent (`muabase.intent.v1`):** Cooperative funding, custody posture (`SELF_CUSTODY`, `SHURA_CO_CUSTODY`, or `WADIAH_TRUST`), and settlement actions require an explicit caller-supplied `intentHash`.

---

## 1. Installation

Install the headless SDK and its peer dependencies in your Next.js, Vite, or React project:

```bash
npm install @muabase/headless-sdk
```

---

## 2. Initialize the Client

Configure the client to connect directly to your local `psinode` or RPC gateway. No centralized backend or intermediate API middleware is required:

```typescript
// lib/muabase.ts
import { createMuabaseClient } from '@muabase/headless-sdk';

export const client = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || 'http://localhost:8080',
  locale: 'institutional', // Toggle between 'institutional' and 'muamalat'
  account: 'investor1',
});
```

---

## 3. Syndicate an Infrastructure Asset Pool (Sponsor Flow)

Cooperative sponsors register real physical assets—such as workforce housing townhomes and commercial solar arrays with 20-year utility Power Purchase Agreements (PPAs)—into an `AssetPool` backed by an accredited `"rwa-appraiser"` attestation:

```typescript
// actions/createPool.ts
import { client } from '@/lib/muabase';

export async function createInfrastructurePool(params: {
  tokenId: number;
  legalDeedHash: string;          // SHA-256 of Master Series LLC / Trust agreement
  appraiserAccount: string;       // Holds active "rwa-appraiser" domain_badge in creds
  appraiserAttestationHash: string;
}) {
  return await client.tokens.configureAssetPool({
    tokenId: params.tokenId,
    legalWrapperHash: params.legalDeedHash,
    maxHolders: 499,
    requiredDomainBadge: null,
    appraiserAccount: params.appraiserAccount,
    appraiserAttestationHash: params.appraiserAttestationHash,
    tangibleRatioBps: 10000,        // 100% tangible asset backing (tangible_floor >= 5100)
    priorityWindowSec: 86400,       // 24h co-owner priority window (Haqq al-Shuf'ah)
    custodianAccount: 'mizan-custodian',
    custodianFeeBps: 200,
    charitySinkAccount: 'charity',
  });
}
```

---

## 4. Real-Time Glass Vault Treasury Hook

Use `useMuabaseTable` to subscribe directly to real-time treasury inflows, asset valuations, and stabilization reserve balances. Data updates reactively via Server-Sent Events (SSE) from memory-mapped Trie storage (`Triedent`):

```tsx
// components/TreasuryDashboard.tsx
'use client';

import React from 'react';
import { useMuabaseTable } from '@muabase/headless-sdk';
import { client } from '@/lib/muabase';

export function TreasuryDashboard() {
  const { data: records, loading, error } = useMuabaseTable({
    client,
    service: 'yields',
    table: 'RevenueRecordTable',
    query: '{ revenueRecordTable { poolId source grossAmountCents netYieldBps timestamp } }',
    pollIntervalMs: 4000,
  });

  if (loading) return <div>Auditing Glass Vault Treasury...</div>;
  if (error) return <div>Treasury Audit Error: {error.message}</div>;

  return (
    <div className="p-6 bg-slate-900 text-white rounded-xl shadow-lg border border-slate-800">
      <h2 className="text-xl font-bold mb-4">🏛️ Glass Vault: Real-Time Cashflow & Audits</h2>
      <div className="space-y-3">
        {records.map((r: any, idx: number) => (
          <div key={idx} className="flex justify-between items-center p-3 bg-slate-800 rounded border border-slate-700">
            <div>
              <span className="font-semibold capitalize">{r.source.replace(/_/g, ' ')}</span>
              <p className="text-xs text-gray-400">Recorded: {new Date(r.timestamp * 1000).toLocaleDateString()}</p>
            </div>
            <div className="text-right">
              <span className="text-emerald-400 font-mono font-bold">
                +${(r.grossAmountCents / 100).toLocaleString()}
              </span>
              <p className="text-xs text-gray-400">Net Yield: {(r.netYieldBps / 100).toFixed(2)}%</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 5. Acquiring Digital Shares (`custody` & `payrails` Settlement)

Depending on the cooperative's declared custody posture (`WADIAH_TRUST` / `SHURA_CO_CUSTODY` via `custody`, or `SELF_CUSTODY` via `payrails`), members inspect a deterministic `IntentPreview` (`muabase.intent.v1`) and submit its `intentHash` when funding their participation:

```typescript
// actions/invest.ts
import { client } from '@/lib/muabase';

export async function fundCooperativeParticipation(params: {
  custodian: string;
  assetId: number;
  amountCents: number;
  intentHash: string; // 64-hex SHA-256 of muabase.intent.v1 IntentPreview
}) {
  // Deposits into segregated full-reserve WADIAH_DEPOSIT compartment (blocked automatically if FROZEN_SHORTFALL/FROZEN_STALE)
  return await client.custody.deposit({
    custodian: params.custodian,
    compartment: 'WADIAH_DEPOSIT',
    assetId: params.assetId,
    amount: params.amountCents,
    intentHash: params.intentHash,
  });
}

export async function emitNonCustodialCoopSplit(params: {
  leaseId: number;
  grossAmountCents: number;
  lenderAccount: string;
  intentHash: string;
}) {
  // Or settle non-custodially via Stripe Connect / EVM Safe / Taproot (<= 500 bps SaaS ceiling)
  return await client.payrails.generateSplitIntent({
    leaseId: params.leaseId,
    railType: 'stripe_connect',
    grossAmountCents: params.grossAmountCents,
    lenderAccount: params.lenderAccount,
    saasFeeBps: 300,
    riskPoolFeeBps: 400,
    settlementTrack: 'EXTERNAL_ATTESTED',
    intentHash: params.intentHash,
  });
}
```

---

## 6. Immutable Revenue Reporting (Property & Solar Operators)

Property managers and utility solar operators log gross receipts directly to the immutable ledger alongside cryptographic digest proofs (utility meter hashes, tenant payment receipts):

```typescript
// actions/reportRevenue.ts
import { client } from '@/lib/muabase';

export async function logQuarterlyRevenue(params: {
  poolId: number;
  source: 'workforce_housing_rent' | 'commercial_solar_ppa';
  grossAmountUsd: number;
  operatingExpensesUsd: number;
  evidenceHash: string; // SHA-256 of utility statement or rent roll
}) {
  return await client.yields.recordGrossRevenue({
    poolId: params.poolId,
    source: params.source,
    grossAmountCents: Math.round(params.grossAmountUsd * 100),
    operatingExpensesCents: Math.round(params.operatingExpensesUsd * 100),
    evidenceHash: params.evidenceHash,
  });
}
```

---

## 7. Automated Yield Stabilization Distribution Flow

At the close of each quarter, the distribution protocol computes net operational yield using exact `u128` fixed-point math and executes the stabilization formula:

$$
\text{Net Yield} = \frac{\text{Rent} + \text{Solar Revenue} - \text{Operating Expenses}}{\text{Portfolio Valuation}}
$$

$$
\text{Distribution} = \begin{cases}
12\%, & \text{if } \text{Net Yield} > 12\% \quad (\text{Surplus} \longrightarrow \text{Stabilization Fund}) \\
\text{Net Yield}, & \text{if } 8\% \le \text{Net Yield} \le 12\% \\
\min(8\%, \; \text{Net Yield} + \text{Fund Draw}), & \text{if } \text{Net Yield} < 8\%
\end{cases}
$$

```typescript
// actions/executeDistribution.ts
import { createCoopRecipe } from '@muabase/headless-sdk/recipes';
import { client } from '@/lib/muabase';

const coop = createCoopRecipe(client, {
  custodianAccount: 'mizan-custodian',
  targetYieldMinBps: 800,
  targetYieldMaxBps: 1200,
});

export async function runQuarterlyDistribution(params: {
  poolId: number;
  grossRevenueUsd: number;
  operatingExpensesUsd: number;
  portfolioValuationUsd: number;
}) {
  // Evaluates and applies the 8-12% stabilization formula
  const distribution = await coop.executeStabilizedDistribution({
    poolId: params.poolId,
    grossRevenueCents: Math.round(params.grossRevenueUsd * 100),
    operatingExpensesCents: Math.round(params.operatingExpensesUsd * 100),
    portfolioValuationCents: Math.round(params.portfolioValuationUsd * 100),
  });

  console.log(`Quarterly Payout: ${(distribution.effectivePayoutBps / 100).toFixed(2)}%`);
  if (distribution.reserveSurplusAddedCents > 0) {
    console.log(`Outperformance Surplus Added to Reserve: $${distribution.reserveSurplusAddedCents / 100}`);
  }
  if (distribution.reserveDrawCents > 0) {
    console.log(`Underperformance Supplement Drawn from Reserve: $${distribution.reserveDrawCents / 100}`);
  }

  return distribution;
}
```

---

## 8. Dual-Locale Terminology Switcher

Support both institutional commercial terminology and classical *Fiqh al-Mu‘amalat* terms dynamically via `@muabase/headless-sdk`:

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
        className="px-4 py-2 text-sm font-semibold bg-teal-600 hover:bg-teal-500 text-white rounded transition"
      >
        Mode: {locale === 'institutional' ? '🏢 Institutional Cooperative' : '⚖️ Fiqh al-Mu‘amalat'}
      </button>

      <span className="text-xs text-slate-400">
        Active Terms: {locale === 'institutional' 
          ? 'Digital Shares • Yield Stabilization Fund • Co-Owner Pre-Emption' 
          : 'Sukuk al-Ijarah • Sanduq al-Mizan • Haqq al-Shuf‘ah'}
      </span>
    </div>
  );
}
```

---

## 9. Summary of Mathematical Guarantees

| Invariant | Canonical Key | Contract / Wasm Mechanism | Regulatory / Jurisprudential Reference |
| :--- | :--- | :--- | :--- |
| **Yield Stabilization Range** | `risk_pool` / `yields` | Cap at 1200 bps; Floor at 800 bps; pure `u128` fixed-point math | *Ta‘awun* (Mutual Cooperative Assistance); OIC Fiqh Academy Resolution 87 |
| **No-Debt Guarantee** | `principal_lock` | If reserve is empty, distribution equals actual net yield | Prohibition of guaranteed equity returns (*Riba*); AAOIFI Shariah Std 12 |
| **100% Tangible Asset Floor** | `tangible_floor` | Non-par trades blocked if `tangible_ratio_bps < 5100` (`rwa-appraiser` attested) | AAOIFI Standard No. 17 & No. 21; Bay‘ al-Dayn Prohibition |
| **Co-Owner Pre-Emption** | `priority_window` | 24h exclusive co-owner order fill window (`rofr_window_sec: 86400`) | Classical *Haqq al-Shuf‘ah* Pre-emption Right |
| **Glass Vault & Full Reserve** | `amanah_custody` / `solvency_proof` | Signing/treasury UI on `sites` + 7-compartment `custody` solvency proofs | [`doc/REGULATORY_THESIS.md`](../doc/REGULATORY_THESIS.md) (Continuous Prudential Proof) |
| **Zero Gas Friction** | `cpu_limit` / `creds` | Bandwidth covered via `cpu-limit` and anti-Sybil `SponsorPolicy` quotas | Software-as-Free-Speech (0 author keys, 0 rent; not legal advice) |
