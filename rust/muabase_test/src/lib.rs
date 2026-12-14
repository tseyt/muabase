//! In-process deterministic unit-test harness (`TestContext`) for Muabase Rust services.
//!
//! Runs actions, caller-scoped views, private/public table access checks, controllable clock,
//! deterministic PRNG, and stubbed outbound HTTP calls in milliseconds without booting `psinode`.

use muabase_institutional::{AccessError, ServiceAbiSchema, TableAccessGate, ViewContext};
use serde::{de::DeserializeOwned, Serialize};
use std::collections::BTreeMap;
use std::fmt;
use std::panic::{catch_unwind, AssertUnwindSafe};

pub const DEFAULT_EPOCH_SECS: u64 = 1_700_000_000;
pub const DEFAULT_RNG_SEED: u64 = 0x5EED_CAFE_BABE_1234;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TestClock {
    now_secs: u64,
}

impl TestClock {
    pub const fn new(initial_secs: u64) -> Self {
        Self {
            now_secs: initial_secs,
        }
    }

    pub const fn now_secs(&self) -> u64 {
        self.now_secs
    }

    pub fn set_secs(&mut self, secs: u64) {
        self.now_secs = secs;
    }

    pub fn advance_secs(&mut self, delta: u64) {
        self.now_secs = self.now_secs.saturating_add(delta);
    }
}

/// Deterministic SplitMix64 PRNG for reproducible tests.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TestRng {
    state: u64,
}

impl TestRng {
    pub const fn new(seed: u64) -> Self {
        Self { state: seed }
    }

    pub fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
}

/// Ordered in-memory multi-table key-value store matching Triedent/CowArt prefix semantics.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct TableStore {
    tables: BTreeMap<String, BTreeMap<Vec<u8>, Vec<u8>>>,
}

impl TableStore {
    pub fn put(&mut self, table: &str, key: impl AsRef<[u8]>, value: impl AsRef<[u8]>) {
        self.tables
            .entry(table.to_string())
            .or_default()
            .insert(key.as_ref().to_vec(), value.as_ref().to_vec());
    }

    pub fn get(&self, table: &str, key: impl AsRef<[u8]>) -> Option<&[u8]> {
        self.tables
            .get(table)
            .and_then(|t| t.get(key.as_ref()))
            .map(|v| v.as_slice())
    }

    pub fn remove(&mut self, table: &str, key: impl AsRef<[u8]>) -> bool {
        self.tables
            .get_mut(table)
            .and_then(|t| t.remove(key.as_ref()))
            .is_some()
    }

    pub fn put_json<T: Serialize>(
        &mut self,
        table: &str,
        key: impl AsRef<[u8]>,
        value: &T,
    ) -> Result<(), String> {
        let bytes = serde_json::to_vec(value).map_err(|e| format!("JSON encode failed: {e}"))?;
        self.put(table, key, bytes);
        Ok(())
    }

    pub fn get_json<T: DeserializeOwned>(
        &self,
        table: &str,
        key: impl AsRef<[u8]>,
    ) -> Result<Option<T>, String> {
        let Some(bytes) = self.get(table, key) else {
            return Ok(None);
        };
        serde_json::from_slice(bytes)
            .map(Some)
            .map_err(|e| format!("JSON decode failed: {e}"))
    }

    pub fn list_json<T: DeserializeOwned>(&self, table: &str) -> Result<Vec<T>, String> {
        let Some(rows) = self.tables.get(table) else {
            return Ok(Vec::new());
        };
        rows.values()
            .map(|raw| {
                serde_json::from_slice(raw).map_err(|e| format!("JSON decode failed: {e}"))
            })
            .collect()
    }

    pub fn scan_prefix_json<T: DeserializeOwned>(
        &self,
        table: &str,
        prefix: impl AsRef<[u8]>,
    ) -> Result<Vec<T>, String> {
        let Some(rows) = self.tables.get(table) else {
            return Ok(Vec::new());
        };
        let p = prefix.as_ref();
        rows.iter()
            .filter(|(k, _)| k.starts_with(p))
            .map(|(_, raw)| {
                serde_json::from_slice(raw).map_err(|e| format!("JSON decode failed: {e}"))
            })
            .collect()
    }

    pub fn len(&self, table: &str) -> usize {
        self.tables.get(table).map_or(0, BTreeMap::len)
    }
}

/// Immutable read-only datastore view passed into `#[view]` functions.
pub struct ReadOnlyTableStore<'a> {
    inner: &'a TableStore,
}

impl<'a> ReadOnlyTableStore<'a> {
    pub fn get(&self, table: &str, key: impl AsRef<[u8]>) -> Option<&[u8]> {
        self.inner.get(table, key)
    }

    pub fn get_json<T: DeserializeOwned>(
        &self,
        table: &str,
        key: impl AsRef<[u8]>,
    ) -> Result<Option<T>, String> {
        self.inner.get_json(table, key)
    }

    pub fn list_json<T: DeserializeOwned>(&self, table: &str) -> Result<Vec<T>, String> {
        self.inner.list_json(table)
    }

    pub fn scan_prefix_json<T: DeserializeOwned>(
        &self,
        table: &str,
        prefix: impl AsRef<[u8]>,
    ) -> Result<Vec<T>, String> {
        self.inner.scan_prefix_json(table, prefix)
    }

    pub fn len(&self, table: &str) -> usize {
        self.inner.len(table)
    }

    pub fn is_empty(&self, table: &str) -> bool {
        self.len(table) == 0
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HttpStubRequest {
    pub method: String,
    pub url: String,
    pub body: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HttpStubResponse {
    pub status: u16,
    pub body: String,
}

#[derive(Debug, Clone, Default)]
pub struct HttpStubResponder {
    stubs: Vec<(String, String, HttpStubResponse)>,
    recorded: Vec<HttpStubRequest>,
}

impl HttpStubResponder {
    pub fn register(
        &mut self,
        method: impl Into<String>,
        url_prefix: impl Into<String>,
        status: u16,
        body: impl Into<String>,
    ) {
        self.stubs.push((
            method.into().to_uppercase(),
            url_prefix.into(),
            HttpStubResponse {
                status,
                body: body.into(),
            },
        ));
    }

    pub fn fetch(
        &mut self,
        method: &str,
        url: &str,
        body: impl Into<String>,
    ) -> Result<HttpStubResponse, String> {
        let method_upper = method.to_uppercase();
        let req = HttpStubRequest {
            method: method_upper.clone(),
            url: url.to_string(),
            body: body.into(),
        };
        self.recorded.push(req);

        for (m, prefix, resp) in &self.stubs {
            if m == &method_upper && url.starts_with(prefix.as_str()) {
                return Ok(resp.clone());
            }
        }
        Err(format!("No HTTP stub registered for {method_upper} {url}"))
    }

    pub fn recorded_requests(&self) -> &[HttpStubRequest] {
        &self.recorded
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TxError<E> {
    Action(E),
    Panicked(String),
}

impl<E: fmt::Display> fmt::Display for TxError<E> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Action(err) => write!(f, "Action error: {err}"),
            Self::Panicked(msg) => write!(f, "Action panicked (rolled back): {msg}"),
        }
    }
}

impl<E: fmt::Debug + fmt::Display> std::error::Error for TxError<E> {}

/// Active transactional context passed into `TestContext::with_action_tx`.
pub struct ActionTx<'a> {
    pub db: &'a mut TableStore,
    sender: &'a str,
    now_secs: u64,
    rng: &'a mut TestRng,
}

impl<'a> ActionTx<'a> {
    pub const fn sender(&self) -> &'a str {
        self.sender
    }

    pub const fn now_secs(&self) -> u64 {
        self.now_secs
    }

    pub fn next_u64(&mut self) -> u64 {
        self.rng.next_u64()
    }
}

/// Self-contained in-process test harness for Muabase services.
pub struct TestContext {
    service: String,
    sender: String,
    pub clock: TestClock,
    pub rng: TestRng,
    pub db: TableStore,
    pub http: HttpStubResponder,
    abi: Option<ServiceAbiSchema>,
    committed_txs: u64,
}

impl TestContext {
    pub fn new(service: impl Into<String>) -> Self {
        Self {
            service: service.into(),
            sender: "alice".to_string(),
            clock: TestClock::new(DEFAULT_EPOCH_SECS),
            rng: TestRng::new(DEFAULT_RNG_SEED),
            db: TableStore::default(),
            http: HttpStubResponder::default(),
            abi: None,
            committed_txs: 0,
        }
    }

    pub fn with_abi(mut self, abi: ServiceAbiSchema) -> Self {
        self.abi = Some(abi);
        self
    }

    pub fn as_account(&mut self, account: impl Into<String>) -> &mut Self {
        self.sender = account.into();
        self
    }

    pub fn sender(&self) -> &str {
        &self.sender
    }

    pub fn service(&self) -> &str {
        &self.service
    }

    pub fn committed_tx_count(&self) -> u64 {
        self.committed_txs
    }

    /// Executes an action closure atomically. Any `Err` or panic unwind rolls back
    /// all writes to `self.db` and `self.rng` completely.
    pub fn with_action_tx<T, E, F>(&mut self, f: F) -> Result<T, TxError<E>>
    where
        F: FnOnce(&mut ActionTx<'_>) -> Result<T, E>,
    {
        let db_snapshot = self.db.clone();
        let rng_snapshot = self.rng;
        let sender = self.sender.clone();
        let now = self.clock.now_secs();

        let result = catch_unwind(AssertUnwindSafe(|| {
            let mut tx = ActionTx {
                db: &mut self.db,
                sender: &sender,
                now_secs: now,
                rng: &mut self.rng,
            };
            f(&mut tx)
        }));

        match result {
            Ok(Ok(val)) => {
                self.committed_txs += 1;
                Ok(val)
            }
            Ok(Err(err)) => {
                self.db = db_snapshot;
                self.rng = rng_snapshot;
                Err(TxError::Action(err))
            }
            Err(payload) => {
                self.db = db_snapshot;
                self.rng = rng_snapshot;
                let msg = payload
                    .downcast_ref::<&str>()
                    .map(|s| (*s).to_string())
                    .or_else(|| payload.downcast_ref::<String>().cloned())
                    .unwrap_or_else(|| "non-string panic".to_string());
                Err(TxError::Panicked(msg))
            }
        }
    }

    /// Executes a read-only `#[view]` closure scoped to the active caller.
    pub fn call_view<T, F>(&self, f: F) -> T
    where
        F: FnOnce(&ViewContext<'_>, &ReadOnlyTableStore<'_>) -> T,
    {
        let vctx = ViewContext::new(&self.service, &self.sender);
        let ro = ReadOnlyTableStore { inner: &self.db };
        f(&vctx, &ro)
    }

    /// Simulates a direct client read of a table, enforcing `TableAccessGate` when an ABI is attached.
    pub fn direct_read_json<T: DeserializeOwned>(&self, table: &str) -> Result<Vec<T>, String> {
        if let Some(abi) = &self.abi {
            TableAccessGate::assert_direct_read(abi, table, &self.sender)
                .map_err(|e: AccessError| e.to_string())?;
        }
        self.db.list_json(table)
    }
}
