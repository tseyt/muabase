# Reference Apps & Blueprints

Every Muabase reference app composes the same 14 canonical Wasm services (`tokens`, `lease`, `staged-tx`, `evals`, `claims`, `riskpool`, `payrails`, `netting`, `yields`, `auth-delg`, `creds`, `waqf`, `escrow`, `branding`), `libraries/muabase_db` `dwal_merkle` proofs, and `@muabase/headless-sdk`—tagged by capability rather than split into separate stacks.

| Blueprint | Category | Primary Users | Core Services | Key Guarantees | Guide |
|---|---|---|---|---|---|
| **P2P Rental Marketplace** (*Fashion Guild*) | `marketplace` | Asset Owners, Borrowers, Peer Arbitrators | `tokens`, `lease`, `riskpool`, `claims`, `staged-tx`, `payrails` | 93% owner / 4% mutual risk pool / 3% SaaS split, 3-peer triage, `>= 2` witness gate, 24h co-owner ROFR, `charity_sink` (`"charity"`) | [P2P Rental Blueprint](fashion-guild.md) |
| **Social Restaurant Ranking & Tastemaker App** (*Beli Competitor*) | `curation` | Diners, Critics, Tastemakers, Supper Club Hosts | `evals`, `staged-tx`, `creds`, `payrails`, `lease` | 93% tastemaker payout, cryptographic receipt proof-of-visit, Wasm Condorcet ranking, non-custodial supper club splits, food rescue `charity_sink` | [Restaurant Ranking Blueprint](beli-competitor.md) |
| **Real Estate & Solar Cooperative** (*MizanVest*) | `cooperative` | Co-op Members, Property Managers, Investors | `tokens`, `yields`, `auth-delg`, `netting` | 100% tangible backing (`tangible_floor >= 5100`), Yield Stabilization Reserve (8–12% smoothing), 24h ROFR, `principal_lock`, zero-fee invoice netting | [MizanVest Blueprint](mizanvest.md) |
| **Positive-Sum Ethical Forecasting** (*Irfan.Markets*) | `forecasting` | Forecasters, Analysts, Oracles | `evals`, `yields`, `staged-tx`, `auth-delg`, `creds` | 100% principal protection (`principal_lock`), yield-funded *Ju‘alah* bounties, time-weighted shares, `>= 2` witness resolution, zero-house `charity_sink` | [Irfan.Markets Blueprint](irfan-markets.md) |
| **Verifiable Humanitarian & Zakat Corridor** (*QırımBridge / Ummah Rails*) | `humanitarian` | Donors, Diaspora Relief, Bridge Desks, Verifiers | `creds`, `staged-tx`, `netting`, `payrails` | 100% *Tamlik* zero-fee principal (`ZAKAT_TAMLIK_100`), zero-PII selective disclosure, `>= 2` accredited witnesses, offline `dwal_merkle` receipt proof | [Humanitarian Corridor Blueprint](humanitarian-corridor.md) |
| **Programmable *Waqf* & Masjid Treasury OS** | `endowment` | Endowment Founders, Masjid Boards, Treasurers, Auditors | `waqf`, `auth-delg`, `staged-tx`, `evals`, `payrails`, `creds`, `branding` | Immutable *Hifz Asl al-Waqf* corpus lock, *shurut* category + cap rules, 2-of-3 board quorum, strict-CSP Public Square `sites` UI | [Waqf & Masjid Treasury Blueprint](waqf-masjid-treasury.md) |
| **Commercial Milestone Escrow + *Tahkim* Arbitration** | `b2b-escrow` | SMEs, Suppliers, Investors, Scholars, Arbitrators | `escrow`, `staged-tx`, `creds` | Scholar-attested *Istisna'* / *Mudarabah* template pinning, milestone escrow, zero-plaintext B2B terms, dispute freeze, 2-of-3 *Tahkim* binding award | [Escrow & Tahkim Blueprint](escrow-tahkim.md) |

Scaffold any blueprint in one command:

```bash
node tools/muabase-cli/bin/muabase.mjs init ./my-app --template <rental|dining|coop|forecasting|humanitarian|waqf|escrow|blank> --json
```
