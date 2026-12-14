# Institutional Reference Implementations & Quickstarts

Muabase provides three composable, verifiable institutional reference implementations—each paired with a hands-on quickstart guide—built on shared primitives (`rust/muabase_institutional`, `libraries/muabase_db` `dwal_merkle` proofs, selective privacy, and `compliance.md` deterministic hooks):

> Looking for consumer marketplaces, social curation apps, real-asset cooperatives, or positive-sum forecasting protocols? See **[Non-Institutional Reference Implementations & Quickstarts](../non-institutional/README.md)**.

| Reference Implementation | Primary Users | Core Services | Key Guarantees | Quickstart |
|---|---|---|---|---|
| **Verifiable Humanitarian & Zakat Corridor** (*QırımBridge / Ummah Rails*) | Donors, Diaspora Relief, Bridge Desks, Verifiers | `creds`, `staged-tx`, `netting`, `ext-vault` | 100% *Tamlik* zero-fee principal (`ZAKAT_TAMLIK_100`), zero-PII selective disclosure, `>= 2` accredited witnesses, offline `dwal_merkle` receipt proof | [Humanitarian Corridor Quickstart](humanitarian-corridor.md) |
| **Programmable *Waqf* & Masjid Treasury OS** | Endowment Founders, Masjid Boards, Treasurers, Auditors | `waqf`, `auth-delg`, `auth-dyn`, `auth-rcovr`, `staged-tx` | Immutable *Hifz Asl al-Waqf* corpus lock, *shurut* category + cap rules, 2-of-3 board quorum, public aggregate conservation, board-quorum key recovery | [Waqf & Masjid Treasury Quickstart](waqf-masjid-treasury.md) |
| **Commercial *Muamalat* + Native *Tahkim* Arbitration** | SMEs, Suppliers, Investors, Scholars, Arbitrators | `escrow`, `staged-tx`, `creds` | Scholar-attested *Istisna'* / *Mudarabah* template pinning, milestone escrow, zero-plaintext B2B terms, dispute freeze, 2-of-3 *Tahkim* binding award | [Muamalat & Tahkim Quickstart](escrow-tahkim.md) |
