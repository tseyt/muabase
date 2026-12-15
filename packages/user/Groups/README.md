# Groups & Concentric Circles (`groups`)

## 1. Architectural Purpose

`packages/user/Groups` (`"groups"`) is Muabase's canonical, composable governance primitive replacing legacy `Guilds`, `Subgroups`, and `Fractals`.

It cleanly separates **who belongs** from **who deliberates and signs**:
- **`Group` (`group`):** Recursive, scale-free community, trade guild, chapter, or time-bounded cohort (`parent_group_id`, optional `ends_at`, `charter_hash`, `creds` badge/trust floor, concentric depth bounded by `MAX_CONCENTRIC_DEPTH = 8`).
- **`Circle` (`circle`):** Bounded peer deliberation, review, and stewardship unit (*Halaqat al-Shura* / Roundtable / Panel), **defaulting to 3–7 peers** (`min_size = 3`, `max_size = 7`) and flexibly configurable (`1 <= min_size <= max_size <= 64`) for concentric trust rings, 2-of-3 boards, and 2-witness gates.

```mermaid
graph TD
    Group["Group (Recursive / Concentric, depth < 8)\nTrade Guild -> Chapter -> Cohort"]
    Partition["Inlined gmp_partition (default [3,4,5,6,7])"]
    Circle["Circle (default 3–7 peers, standalone or nested)\nMulti-Call Video + creds Gate"]
    AuthDyn["auth-dyn Policy Hook (get_policy / has_policy)\n(service, method) -> (service, *) -> (*, *)"]
    Recall["proposeRecall / voteRecall\nEvidence-Gated Bayyinah >= 2"]
    Shura["openDelegateSelection / optInCandidate / voteDelegate\nTerm-Limited Mandate (Zero People-Ranking)"]

    Group -->|"partitionGroupIntoCircles"| Partition
    Partition --> Circle
    Group --> Circle
    Circle -->|"bindAuthPolicy"| AuthDyn
    Circle --> Recall
    Circle --> Shura
```

---

## 2. Synchronous Multi-Call Video Governance & Hanafi-Maturidi Alignment

1. **Multi-Call Persistence (`CircleCallTable`):** A `Circle` stays `Active` across $k \ge 1$ sequential encrypted synchronous video calls (`startCircleCall` with `room_key_hash` and per-member `encrypted_keys`) until a milestone/decision completes (`closeCircle(decision_receipt_hash)`).
2. **Concentric Permissions (`auth-dyn`):** A single treasury or guild account can map different concentric Circles to exact `(service, method)` pairs, service wildcards `(service, "*")`, or fallback `("*", "*")` via `bindAuthPolicy`.
3. **No Global People-Ranking:**
   - **Bad-actor accountability:** Evidence-gated binary recall (`proposeRecall` / `voteRecall` requiring non-zero 32-byte `evidence_digest`, `required_approvals >= 2`, and target recusal).
   - **Leadership selection:** Opt-in single-delegate *Shura* consensus (`openDelegateSelection` / `optInCandidate` / `voteDelegate`) with a 32-byte `mandate_hash` and bounded `term_end_sec`, emitting no persistent human rank score or loser ordering.

---

## 3. Dual-Locale `Branding` Keys

| Canonical Key | Institutional Label | Muamalat Label | Service |
| :--- | :--- | :--- | :--- |
| `group` | **Group / Trade Guild & Cooperative** | *Jama‘ah / Niqabah (Sharikah)* | `"groups"` |
| `circle` | **Decision Circle / Roundtable & Review Panel** | *Halaqat al-Shura / Majlis* | `"groups"` |
