# Building Muabase from Source

Most application developers do **not** need to compile `psinode` from source—use `muabase dev` with a prebuilt binary or Docker (`Dockerfile.psinode`). Follow this guide when modifying core C++/Wasm services or `libraries/muabase_db`.

## Fast Native Build (`libraries/muabase_db`, Proof Tool & Benchmarks)

Requires only CMake 3.16+, a C++20 compiler (`g++` / `clang++`), OpenSSL (`libssl-dev`), and optionally SQLite (`libsqlite3-dev`):

```sh
cmake -S libraries/muabase_db -B build-native \
  -DCMAKE_BUILD_TYPE=Release \
  -DMUABASE_DB_BUILD_BENCH=ON
cmake --build build-native -j
ctest --test-dir build-native --output-on-failure
```

## Full `psinode` + Wasm Services Build

### Prerequisites
- **Recommended:** Nix with flakes (`nix develop` provisions exact pinned Rust, `wasi-sdk`, Clang, Boost, ICU, OpenSSL, binaryen, and Node.js 24 / Yarn 4)
- Or manually on Ubuntu 22.04 / 24.04 / WSL2:
  - Clang 16+, CMake 3.22+, Make 4.3+, Boost, ICU, OpenSSL, binaryen, and `WASI_SDK_PREFIX` (wasi-sdk 29)
  - Rust 1.98+ with `wasm32-wasip1` and `wasm32-unknown-unknown` targets
  - Node.js 24+, Yarn 4+
  - *(Note: `@muabase/headless-sdk` lives in `packages/shared-ui/headless-sdk` in this workspace.)*

### Compilation
```sh
git submodule update --init --recursive
# Optional: nix develop
mkdir build && cd build
cmake -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=psidk ..
make -j $(nproc)
ctest -j $(nproc)
make install
```
