# Muabase Reproducible Benchmarks

This directory contains reproducible, open-source benchmarks for Muabase components. Every published number discloses hardware, compiler flags, durability settings, latency percentiles (`p50` / `p99`), and explicit scope boundaries.

> **Scope Notice (Apples-to-Apples Discipline):**
> `veritrie_bench.cpp` benchmarks the **in-process C++20 storage & Merkle engine** (`libraries/veritrie`) against **in-process SQLite 3.45 WAL** on the same machine. It does **not** measure end-to-end network, HTTP/SSE serialization, Wasm VM dispatch, or `3f + 1` BFT consensus. End-to-end `psinode` benchmarks will be published separately once the full multi-node harness is wired.

---

## 1. Workload Specification

To stay directly comparable with modern embedded-logic backend benchmarks (such as SpacetimeDB’s 2026 account-transfer benchmark):

- **Schema:** 10,000 accounts with 64-bit integer balances (`acc/<u32_be>` → `i64`).
- **Transaction:** Read `from` and `to`, verify `from != to` and `from.balance >= amount`, write updated balances for both accounts.
- **Contention profiles:**
  - `alpha = 0.0` (uniform / uncontended): uniform random `(from, to)` pairs.
  - `alpha = 1.5` (Zipf power-law / contended): `P(k) ∝ 1 / k^1.5`, modeling skewed hot-account traffic.
- **Verifiability workload:** Cold canonical Patricia-Radix SHA-256 Merkle root (`N = 10,000`), incremental root after 100 dirty accounts, `prove_inclusion` (`n = 500`), and offline `verify_inclusion` (`n = 500`).

---

## 2. How to Reproduce

Prerequisites: `g++` (C++20), OpenSSL (`libssl-dev`), and optionally SQLite (`libsqlite3-dev`).

```bash
# Build via CMake with VeriTrie tests, proof tool, and SQLite comparison
cmake -G Ninja -S libraries/veritrie -B build-native -DCMAKE_BUILD_TYPE=Release -DVERITRIE_BUILD_BENCH=ON
cmake --build build-native -j

# Run full benchmark (human-readable or machine-readable JSON)
./build-native/veritrie_bench
./build-native/veritrie_bench --json

# Fast CI smoke mode
./build-native/veritrie_bench --fast --json
```

Without `libsqlite3-dev`, `VERITRIE_BUILD_BENCH=ON` automatically builds `veritrie_bench` standalone without SQLite.

---

## 3. Reference Results (2-vCPU VM Baseline)

Measured on: **2-vCPU Intel Xeon @ 2.30 GHz (KVM VM), 7.8 GiB RAM, Ubuntu 24.04, `g++ 13.3.0 -O3 -std=c++20 -DNDEBUG`, OpenSSL 3.0.13, SQLite 3.45.1** (single-threaded, in-process).

### Transfer Throughput & Latency (`N = 10,000` accounts)

| Engine & Durability Mode | `α = 0.0` TPS | `α = 0.0` p50 / p99 | `α = 1.5` TPS | `α = 1.5` p50 / p99 | Durability Guarantee |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `veritrie` DWAL (buffered WAL) | 186,926 | 3.82 µs / 12.65 µs | 331,872 | 2.52 µs / 8.10 µs | CRC32 WAL write to OS page cache (no `fdatasync`) |
| `veritrie` DWAL + `CowArt` + Merkle / 1k | 37,837 | 5.79 µs / 34.53 µs | 154,996 | 2.54 µs / 11.13 µs | Buffered WAL + persistent COW-ART + SHA-256 root / 1k ops |
| `veritrie` DWAL (group-commit / 64 `fdatasync`) | 11,004 | 6.45 µs / 5.17 ms | 10,054 | 2.78 µs / 5.37 ms | `fdatasync` every 64 transfers (amortized durable WAL) |
| `veritrie` `TxSession` (COW snapshot / tx) | 31,631 | 13.79 µs / 68.72 µs | 29,728 | 15.31 µs / 80.83 µs | Per-tx immutable snapshot + `ChangeSet` interval tracking |
| SQLite 3.45 WAL (`synchronous=NORMAL`) | 34,928 | 21.80 µs / 112.78 µs | 46,154 | 17.25 µs / 87.75 µs | WAL write without per-commit `fsync` |
| `veritrie` DWAL (per-tx `fdatasync`) | 195 | 5.11 ms / 6.60 ms | 190 | 5.10 ms / 7.21 ms | 1× `fdatasync` per transfer via `apply_batch(..., sync=true)` |
| SQLite 3.45 WAL (`synchronous=FULL`) | 174 | 5.63 ms / 8.56 ms | 190 | 5.21 ms / 6.73 ms | 1× `fsync` per transfer |

### Execution Mode Comparison (`--mode standalone | anchor | bft`, `--fast` `N = 2,000` accounts)

Measured on the same 2-vCPU VM (`--fast`, in-process storage & Merkle sealing without network consensus round trips):

| Execution Mode Profile | `α = 0.0` TPS | `α = 0.0` p50 | `α = 1.5` TPS | `α = 1.5` p50 | Sealing Policy |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **Standalone** (`--mode standalone`) | 237,646 | 3.18 µs | 337,053 | 2.49 µs | Buffered DWAL, zero BFT wait, WAL replay on restart |
| **Anchor** (`--mode anchor --anchor-interval 64`) | 7,981 | 5.66 µs | 9,951 | 3.65 µs | Group-commit `fdatasync` + Merkle checkpoint every 64 commits |
| **BFT-seal** (storage layer of `--mode bft`) | 162 | 5.90 ms | 161 | 5.49 ms | Per-commit `fdatasync` + Merkle root seal (network consensus adds RTT) |

### Realtime `ChangeSet` → SSE Fanout (`realtime_fanout_bench`, 1,000 commits)

```bash
./build-native/realtime_fanout_bench
./build-native/realtime_fanout_bench --fast --json
```

| Concurrent Subscribers | Commits/sec | Commit-to-SSE p50 | Commit-to-SSE p99 | Frames Delivered |
| :--- | ---: | ---: | ---: | ---: |
| 100 subscribers | 14,871 | 62.16 µs | 128.96 µs | 100,000 |
| 1,000 subscribers | 1,525 | 645.13 µs | 832.18 µs | 1,000,000 |

### Cryptographic Verifiability Overhead (`N = 10,000` accounts)

| Operation (`Merkleizer`) | Latency | Details |
| :--- | ---: | :--- |
| Full Merkle root (cold) | 16.85 ms | `nodes_hashed = 10,041` |
| Incremental Merkle root (100 dirty accounts) | 2.78 ms | `delta_hashed = 139`, `cache_hits = 9,630` (98.6% memoized) |
| `prove_inclusion` (`n = 500`, warm cache) | **21.00 µs p50** / 59.53 µs p99 | Avg 2.00 proof steps; off-path siblings served from `_memo` |
| `verify_inclusion` (`n = 500`, offline SHA-256) | **56.56 µs p50** / 106.40 µs p99 | Zero-trust client verification without node trust |

---

## 4. Context vs. SpacetimeDB 2.0 (Architectural Comparison)

SpacetimeDB’s May 2026 benchmark reports **279k–304k TPS end-to-end** (p50 ~7.4–8.1 ms) on a 24-vCPU Intel 14900K using 64 clients with 40-deep pipelining (2,560 inflight) and a pipelined durable WAL. Do **not** compare the in-process storage numbers above directly against SpacetimeDB’s end-to-end numbers:

| Dimension | SpacetimeDB 2.0 | Muabase (`psinode` + `VeriTrie`) |
| :--- | :--- | :--- |
| **Execution model** | In-process V8/Wasm reducers over in-memory tables | Deterministic Wasm services over ordered VeriTrie COW-ART storage (`libraries/veritrie`) |
| **Consensus / Replication** | Single-node (Standalone) or CFT replication (Cloud) | `3f + 1` Byzantine Fault Tolerant (BFT) consensus |
| **Cryptographic state proofs** | Not provided | Per-block canonical SHA-256 Merkle roots + offline inclusion/non-inclusion proofs (`veritrie.state_proof.v1`) |
| **Primary optimization target** | Maximum mutable real-time throughput (games, chat, live state) | Verifiable, non-custodial multi-party state transitions with consensus-enforced invariants |
