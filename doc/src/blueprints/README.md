# Reference Apps & Blueprints

Every Muabase reference app composes the same 15 canonical Wasm services (`tokens`, `lease`, `staged-tx`, `evals`, `claims`, `riskpool`, `payrails`, `netting`, `yields`, `auth-delg`, `creds`, `waqf`, `escrow`, `custody`, `groups`), `veritrie.state_proof.v1` proofs, and `@muabase/headless-sdk`—tagged by capability rather than split into separate stacks.

| Blueprint | Category | Primary Users | Core Services | Key Guarantees | Guide |
|---|---|---|---|---|---|
| **P2P Rental Marketplace** | `marketplace` | Asset Owners, Borrowers, Peer Arbitrators | `tokens`, `lease`, `riskpool`, `claims`, `staged-tx`, `payrails` | `93/4/3` split, `>= 5100` bps floor, 24h co-owner ROFR, 3-peer triage, `>= 2` witness gate, `charity_sink` (`"charity"`) | [P2P Rental Blueprint](fashion-guild.md) |
| **Verified Dining & Pairwise Curation** | `curation` | Diners, Critics, Tastemakers, Supper Club Hosts | `evals`, `staged-tx`, `creds`, `payrails`, `lease` | `93%` curator payout, receipt SHA-256 proof-of-visit, Wasm Condorcet ranking, supper club splits, `charity_sink` | [Dining Curation Blueprint](beli-competitor.md) |
| **Real Estate & Solar Cooperative** | `cooperative` | Co-op Members, Property Managers, Investors | `tokens`, `yields`, `auth-delg`, `netting` | `100%` tangible backing (`tangible_floor >= 5100`), yield smoothing, 24h ROFR, `principal_lock`, bilateral netting | [Cooperative Blueprint](mizanvest.md) |
| **Principal-Protected Forecasting** | `forecasting` | Forecasters, Analysts, Oracles | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | `100%` `principal_lock`, yield-funded *Ju‘alah* bounties, time-weighted shares, `>= 2` witness resolution, `charity_sink` | [Forecasting Blueprint](irfan-markets.md) |
| **Zero-Fee Humanitarian & Zakat Corridor** | `humanitarian` | Donors, Diaspora Relief, Bridge Desks, Verifiers | `creds`, `staged-tx`, `netting`, `payrails` | `100%` *Tamlik* zero-fee principal (`ZAKAT_TAMLIK_100`), zero-PII commitments, `>= 2` verifiers, *Qabd* receipt, offline `veritrie.state_proof.v1` proofs | [Humanitarian Corridor Blueprint](humanitarian-corridor.md) |
| **Programmable Waqf & Masjid Treasury OS** | `endowment` | Endowment Founders, Masjid Boards, Treasurers, Auditors | `waqf`, `auth-delg`, `staged-tx`, `evals`, `payrails`, `creds` | Immutable *Hifz Asl al-Waqf* corpus lock, *shurut* period caps, 2-of-3 board quorum, explicit `intent_hash`, strict-CSP `sites` UI | [Waqf & Masjid Treasury Blueprint](waqf-masjid-treasury.md) |
| **Milestone Escrow & 2-of-3 Arbitration** | `b2b-escrow` | SMEs, Suppliers, Investors, Scholars, Arbitrators | `escrow`, `staged-tx`, `creds`, `custody` | Scholar-attested *Istisna'* / *Mudarabah* template pinning, milestone escrow, zero-PII B2B terms, 2-of-3 *Tahkim* awards | [Escrow & Tahkim Blueprint](escrow-tahkim.md) |
| **Amanah Full-Reserve & Shura Co-Custody Cooperative** | `custody` | Depositors, *Amin* Custodians, Guardian Circles, CPA Auditors | `custody`, `creds`, `groups`, `staged-tx`, `payrails`, `waqf` | 100% segregated *Wadi‘ah* compartments, continuous Merkle Proof of Solvency, `FROZEN_SHORTFALL`/`FROZEN_STALE` circuit breakers, *Taṭhīr* float purification, 2-of-3 *Shura* recovery & unilateral user exit | [Amanah Cooperative Blueprint](amanah-cooperative.md) |

Scaffold any blueprint in one command:

```bash
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template <rental|dining|coop|forecasting|humanitarian|waqf|escrow|amanah|blank> --json
```
