# OPINIONS.md — Muabase Design Convictions & Trade-offs

> A compact map of Muabase's durable architectural, commercial, and engineering beliefs.
> Optimized for human contributors and AI agents making design, API, product, or trade-off decisions.
> For exact service slugs and numeric scales, see [`llms.txt`](./llms.txt); for boot rules and commit hygiene, see [`AGENTS.md`](./AGENTS.md); for formal proofs, see [`compliance.md`](./compliance.md).

**How to use this file:** Read it before designing new primitives, APIs, schemas, CLI/MCP surfaces, or major refactors. Do not turn this file into a cookbook of code snippets or implementation details, and do not silently rewrite it during unrelated feature work—when a task appears to conflict with an opinion here, surface the tension explicitly for human judgment.

---

## Architecture & Runtime

- **Eliminate backend middleware instead of automating it.** Fusing Wasm execution, memory-mapped Trie storage, GraphQL/SSE subscriptions, and BFT consensus into one runtime beats stitching together separate app servers, ORMs, caches, REST gateways, and chain indexers. Reach for native `psinode` primitives before introducing another service hop.
- **Composable pull-based primitives over vertical tables in core services.** Core Wasm services should own small, tenant-isolated primitives that emit immutable receipts (`AttestationReceipt`, `TriageReceipt`, `RankingReceipt`) for apps to pull and compose. Reject adding domain-specific or single-vertical tables into core services.
- **Private-by-default state with explicit `#[view]` gates.** Storage tables are internal implementation details, not an accidental public API. Data becomes readable only through explicit typed view gates and generated strict clients.
- **Verifiable frontends belong alongside verifiable state.** A consensus-verified backend fronted by a mutable centralized CDN leaves an obvious supply-chain hole. Prefer consensus-hosted static UIs (`sites`) with strict CSP and signing isolation, while stating gateway TLS/DNS trust boundaries honestly rather than hand-waving them away.
- **Progressive trust over all-or-nothing cluster ceremony.** Developers should start single-node (`standalone`) with zero cluster overhead and opt up into Merkle checkpoint anchoring (`anchor`) or `3f + 1` consensus (`bft`) as multi-party trust demands grow.
- **Make deterministic execution fast and low-cost.** Deterministic, verifiable code is notoriously hard to build and expensive to operate on traditional blockchains. Lower that tax by fusing memory-mapped storage, microsecond offline Merkle proofs, zero-gas resource accounting, progressive trust, and reusable Wasm primitives consumable from plain TypeScript.
- **Own the trade-offs explicitly.** Credibility comes from naming where Muabase is the wrong tool—defer to managed BaaS (Supabase, Firebase) for standard hosted CRUD/SaaS apps without verifiability needs, in-memory engines (SpacetimeDB) for raw unverified game TPS, SQL engines (PostgreSQL, DuckDB) for ad-hoc OLAP joins, and public chains (Ethereum / EVM L2s, Solana) for permissionless AMM liquidity.

## Commercial, Ethical & Regulatory Invariants

- **Enforce ethics at state transitions, never as UI policy.** Fair revenue splits, zero-fee humanitarian principal delivery (`ZAKAT_TAMLIK_100`), tangible backing floors, and immutable endowment locks belong in deterministic Wasm transitions where neither operators nor frontends can quietly bypass them.
- **Zero profiteering from user distress.** When a party defaults or returns late, reimburse proven direct costs to the injured party and route 100% of punitive surcharges to the public charity sink (`"charity"`). Platforms and lenders must never have a financial incentive for users to fail.
- **Non-custodial (0-key) by construction.** Software should validate and emit deterministic multi-party settlement intents rather than taking custody of user funds or holding customer keys. Avoid designs that creep toward custodial intermediaries.
- **No native speculative token.** Transaction capacity and governance should come from bounded resource accounting and earned, non-transferable credentials—never volatile gas tokens, speculative governance coins, or plutocratic voting.
- **Zero PII on-chain, always.** On-chain state records salted 32-byte cryptographic commitments and attestation receipts; personal identity and raw documents stay off-chain. Never treat convenience as a reason to put plaintext PII into consensus state.
- **Rank artifacts, never people** (no global human leaderboards; handle bad actors strictly via evidence-gated binary recall `quorum >= 2` with target recusal, and promote leadership via opt-in single-delegate *Shura* selection inside bounded 3–7 peer Circles). Objective pairwise tournaments (Schulze Condorcet) apply strictly to verifiable work items, claims, and venues. Represent human reliability and domain competence through bounded, soulbound credentials—never global people-ranking leaderboards.
- **Exact integer arithmetic everywhere.** Financial amounts, splits, shares, and basis points use exact scaled integers end to end. Floating-point numbers are never acceptable in money or invariant paths.

## Naming, Tooling & Engineering Craft

- **One immutable protocol vocabulary; isolate presentation in `branding`.** Keep canonical Wasm service slugs terse, English, and permanent across SDKs, docs, and tests. Reserve `"institutional"` vs. `"muamalat"` strictly for the `branding` presentation locale—never split crates, SDK modules, or reference apps into persona silos ("institutional" vs. "non-institutional"); organize by architectural layer and capability tags instead.
- **Pair probabilistic AI agents with deterministic, methodology-grounded validation.** Agent-facing interfaces—CLI commands, MCP tools, structured `--json` outputs, offline invariant validation, and `--dry-run` preflight checks—deserve the same rigor as human UIs. Because AI agents are probabilistic, they pair naturally with Muabase's deterministic verification boundary: rigorous *Fiqh al-Mu‘amalat* evidentiary and commercial methodologies (dual-witness *Bayyinah* attestation, conflict-of-interest recusal, exact integer arithmetic, principal preservation, and offline Merkle proofs) enforce hard guarantees that neither prompts nor UIs can bypass.
- **Zero runtime dependencies in core developer and agent tooling.** Core CLIs, MCP servers, and offline proof verifiers should run directly on standard Node.js without third-party dependency trees that rot, break offline workflows, or expand supply-chain risk.
- **Fast deterministic verification and automated drift guards over manual checklists.** Prefer in-process rollback test harnesses (`muabase_test`), offline cryptographic proof checks, and automated tests that fail whenever docs, quickstarts, schemas, or slugs drift out of sync.
- **Small, single-behavior changes with a separate cleanup pass.** Keep diffs reviewable, back behavior changes with minimal behavior-driven tests or docs, and separate behavior-preserving cleanup from feature work so intent stays legible in history.
