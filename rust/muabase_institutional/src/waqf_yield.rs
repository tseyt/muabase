//! Off-chain *Waqf* brokerage/Sukuk yield attestation & *shurut*-capped bounty tranche unlocks.
//!
//! Enforces strict integer conservation (`gross_yield == net_yield + custody_expenses`),
//! immutable `principal_lock` (`corpus_principal` never mutated), anti-inflation per-period
//! yield bounds, cumulative quarterly *shurut* tranche caps, opt-in CPA co-attestation,
//! unanimous-board statement restatements, and `dwal_merkle` receipt leaves.

use crate::attestation::{DEFAULT_MIN_WITNESS_PRECISION_BPS, DEFAULT_MIN_WITNESS_TRUST_BPS};
use crate::ledger::JournalEntry;
use crate::validation::{validate_non_zero_digest, BPS_DENOMINATOR};
use serde::{Deserialize, Serialize};

pub const WAQF_YIELD_RECEIPT_PREFIX: &str = "receipt/waqf/yield";
pub const WAQF_TRANCHE_RECEIPT_PREFIX: &str = "receipt/waqf/tranche";
pub const DEFAULT_CPA_BADGE_DOMAIN: &str = "cpa-auditor";

/// Companion *shurut* budget policy for an endowment (preserves existing `Endowment` layout).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShurutTranchePolicy {
    pub endowment_id: u64,
    /// Quarterly *shurut* spending ceiling in bps of locked `corpus_principal` (1..=10000).
    pub quarterly_cap_bps: u16,
    /// Per-period anti-inflation yield ceiling in bps of locked `corpus_principal` (1..=10000).
    pub max_period_yield_bps: u16,
    /// Category under `endowment.allowed_categories` funded by unlocked bounty tranches.
    pub bounty_category: String,
    /// Destination evaluation/bounty pool account (defaults to `"evals"`).
    pub evals_pool_account: String,
    /// Accredited CPA `domain_badge` required when `allow_cpa_co_attest` is enabled.
    pub cpa_badge_domain: String,
    /// Opt-in: allows 1 board member + 1 accredited CPA witness to finalize yield attestations.
    pub allow_cpa_co_attest: bool,
    /// Opt-in: allows CPA-attested yield to auto-unlock the quarterly bounty tranche;
    /// when `false`, CPA attestation credits `yield_balance` while 2-of-3 board still unlocks spend.
    pub auto_unlock_on_cpa_attest: bool,
    pub locked: bool,
}

/// Snapshot of immutable endowment fields needed to evaluate pure yield/tranche transitions.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EndowmentContext {
    pub endowment_id: u64,
    pub corpus_principal: u64,
    pub yield_balance: u64,
    pub total_disbursed: u64,
    pub allowed_categories: Vec<String>,
    pub board_members: Vec<String>,
    pub quorum_threshold: u32,
    pub principal_locked: bool,
}

/// Off-chain brokerage/Sukuk yield statement attestation awaiting board or CPA quorum.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct YieldAttestationState {
    pub attestation_id: u64,
    pub endowment_id: u64,
    pub period_id: String,
    pub revision: u32,
    pub supersedes_attestation_id: Option<u64>,
    pub statement_hash: [u8; 32],
    pub gross_yield: u64,
    pub custody_expenses: u64,
    pub net_yield: u64,
    pub proposer: String,
    pub approvals: Vec<String>,
    pub cpa_witness: Option<String>,
    pub auto_unlock_tranche: bool,
    pub finalized: bool,
    pub tranche_unlocked: u64,
    pub yield_receipt_hash: Option<[u8; 32]>,
    pub tranche_receipt_hash: Option<[u8; 32]>,
}

/// Per-period cumulative budget ledger preventing split-draw bypass of quarterly *shurut* caps.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct QuarterlyTrancheLedger {
    pub endowment_id: u64,
    pub period_id: String,
    pub period_cap_amount: u64,
    pub yield_attested: u64,
    pub bounty_budget_unlocked: u64,
}

impl QuarterlyTrancheLedger {
    pub fn new(endowment_id: u64, period_id: impl Into<String>, period_cap_amount: u64) -> Self {
        Self {
            endowment_id,
            period_id: period_id.into(),
            period_cap_amount,
            yield_attested: 0,
            bounty_budget_unlocked: 0,
        }
    }

    pub fn remaining_cap(&self) -> u64 {
        self.period_cap_amount
            .saturating_sub(self.bounty_budget_unlocked)
    }
}

/// Computes `floor(corpus_principal * bps / 10_000)` in `u128` without overflow.
pub fn compute_shurut_bps_cap(corpus_principal: u64, bps: u16) -> Result<u64, String> {
    if corpus_principal == 0 {
        return Err("corpus_principal must be positive".into());
    }
    if bps == 0 || u128::from(bps) > BPS_DENOMINATOR {
        return Err(format!("bps ({bps}) must be within 1..={BPS_DENOMINATOR}"));
    }
    let cap = (u128::from(corpus_principal) * u128::from(bps)) / BPS_DENOMINATOR;
    u64::try_from(cap).map_err(|_| "shurut cap overflow".into())
}

#[allow(clippy::too_many_arguments)]
pub fn configure_shurut_tranche_policy(
    endowment: &EndowmentContext,
    quarterly_cap_bps: u16,
    max_period_yield_bps: u16,
    bounty_category: impl Into<String>,
    evals_pool_account: impl Into<String>,
    cpa_badge_domain: Option<String>,
    allow_cpa_co_attest: bool,
    auto_unlock_on_cpa_attest: bool,
) -> Result<ShurutTranchePolicy, String> {
    if !endowment.principal_locked {
        return Err("Waqf Corpus Lock Violation: principal_lock must be active".into());
    }
    compute_shurut_bps_cap(endowment.corpus_principal, quarterly_cap_bps)?;
    compute_shurut_bps_cap(endowment.corpus_principal, max_period_yield_bps)?;

    let bounty_category = bounty_category.into().trim().to_string();
    if !endowment
        .allowed_categories
        .iter()
        .any(|c| c == &bounty_category)
    {
        return Err(format!(
            "Shurut Violation: bounty_category '{bounty_category}' is not in endowment.allowed_categories"
        ));
    }

    let evals_pool_account = evals_pool_account.into().trim().to_string();
    if evals_pool_account.is_empty() {
        return Err("evals_pool_account must be non-empty".into());
    }
    if auto_unlock_on_cpa_attest && !allow_cpa_co_attest {
        return Err("auto_unlock_on_cpa_attest requires allow_cpa_co_attest == true".into());
    }

    let cpa_badge_domain = match cpa_badge_domain {
        Some(d) if !d.trim().is_empty() => d.trim().to_string(),
        _ => DEFAULT_CPA_BADGE_DOMAIN.to_string(),
    };

    Ok(ShurutTranchePolicy {
        endowment_id: endowment.endowment_id,
        quarterly_cap_bps,
        max_period_yield_bps,
        bounty_category,
        evals_pool_account,
        cpa_badge_domain,
        allow_cpa_co_attest,
        auto_unlock_on_cpa_attest,
        locked: true,
    })
}

#[allow(clippy::too_many_arguments)]
pub fn propose_yield_attestation(
    attestation_id: u64,
    endowment: &EndowmentContext,
    policy: &ShurutTranchePolicy,
    proposer: impl Into<String>,
    period_id: impl Into<String>,
    statement_hash: [u8; 32],
    gross_yield: u64,
    custody_expenses: u64,
    net_yield: u64,
    auto_unlock_tranche: bool,
    period_already_attested: bool,
    supersedes_attestation_id: Option<u64>,
    previous_revision: u32,
) -> Result<YieldAttestationState, String> {
    if !endowment.principal_locked {
        return Err("Waqf Corpus Lock Violation: principal_lock must be active".into());
    }
    let proposer = proposer.into().trim().to_string();
    if !endowment.board_members.iter().any(|m| m == &proposer) {
        return Err("Only an active board member may propose a yield attestation".into());
    }
    let period_id = period_id.into().trim().to_string();
    if period_id.is_empty() {
        return Err("period_id must be non-empty (e.g. '2026-Q4')".into());
    }
    validate_non_zero_digest(&statement_hash, "statement_hash")?;

    if net_yield == 0 {
        return Err("net_yield must be strictly positive".into());
    }
    let conserved = net_yield
        .checked_add(custody_expenses)
        .ok_or("Yield conservation overflow")?;
    if conserved != gross_yield {
        return Err(format!(
            "Yield Conservation Violation: gross_yield ({gross_yield}) != net_yield ({net_yield}) + custody_expenses ({custody_expenses})"
        ));
    }

    if period_already_attested && supersedes_attestation_id.is_none() {
        return Err(format!(
            "Period Replay Violation: period '{period_id}' already attested; submit a unanimous-board restatement superseding the prior attestation"
        ));
    }

    let max_period_yield =
        compute_shurut_bps_cap(endowment.corpus_principal, policy.max_period_yield_bps)?;
    if net_yield > max_period_yield {
        return Err(format!(
            "Yield Inflation Guard: net_yield ({net_yield}) exceeds max_period_yield ({max_period_yield}) for corpus ({})",
            endowment.corpus_principal
        ));
    }

    let revision = if supersedes_attestation_id.is_some() {
        previous_revision
            .checked_add(1)
            .ok_or("revision overflow")?
    } else {
        1
    };

    Ok(YieldAttestationState {
        attestation_id,
        endowment_id: endowment.endowment_id,
        period_id,
        revision,
        supersedes_attestation_id,
        statement_hash,
        gross_yield,
        custody_expenses,
        net_yield,
        proposer: proposer.clone(),
        approvals: vec![proposer],
        cpa_witness: None,
        auto_unlock_tranche,
        finalized: false,
        tranche_unlocked: 0,
        yield_receipt_hash: None,
        tranche_receipt_hash: None,
    })
}

fn finalize_yield_credit(
    endowment: &mut EndowmentContext,
    policy: &ShurutTranchePolicy,
    att: &mut YieldAttestationState,
    ledger: &mut QuarterlyTrancheLedger,
    perform_unlock: bool,
) -> Result<(), String> {
    if !endowment.principal_locked {
        return Err("Waqf Corpus Lock Violation: principal_lock must be active".into());
    }
    let locked_corpus_before = endowment.corpus_principal;

    let yield_entry = JournalEntry::transfer(
        att.attestation_id,
        format!("yield:{}", att.period_id),
        format!("offchain:statement:{}", att.period_id),
        format!("waqf:{}:yield", endowment.endowment_id),
        att.net_yield,
        att.statement_hash,
    )?;
    let yield_leaf = yield_entry.receipt_leaf_hash(WAQF_YIELD_RECEIPT_PREFIX)?;

    endowment.yield_balance = endowment
        .yield_balance
        .checked_add(att.net_yield)
        .ok_or("yield_balance overflow")?;
    ledger.yield_attested = ledger
        .yield_attested
        .checked_add(att.net_yield)
        .ok_or("ledger yield_attested overflow")?;
    att.yield_receipt_hash = Some(yield_leaf);
    att.finalized = true;

    if perform_unlock {
        let cap_remaining = ledger.remaining_cap();
        let unlock_amount = endowment.yield_balance.min(cap_remaining);
        if unlock_amount > 0 {
            let tranche_leaf = unlock_bounty_tranche(
                endowment,
                policy,
                ledger,
                att.attestation_id,
                unlock_amount,
                att.statement_hash,
            )?;
            att.tranche_unlocked = unlock_amount;
            att.tranche_receipt_hash = Some(tranche_leaf);
        }
    }

    if endowment.corpus_principal != locked_corpus_before {
        return Err("Waqf Corpus Lock Violation: corpus_principal mutated".into());
    }
    Ok(())
}

/// Records an active board member's approval on a `YieldAttestationState`.
/// Standard attestations finalize at `quorum_threshold` (>= 2); restated periods
/// (`supersedes_attestation_id.is_some()`) require unanimous active board approval.
pub fn approve_yield_attestation_board(
    endowment: &mut EndowmentContext,
    policy: &ShurutTranchePolicy,
    att: &mut YieldAttestationState,
    ledger: &mut QuarterlyTrancheLedger,
    approver: &str,
) -> Result<bool, String> {
    if att.finalized {
        return Err("YieldAttestation already finalized".into());
    }
    if !endowment.board_members.iter().any(|m| m == approver) {
        return Err("Only an active board member may approve a yield attestation".into());
    }
    if att.approvals.iter().any(|a| a == approver) {
        return Err("Board member has already approved this yield attestation".into());
    }

    att.approvals.push(approver.to_string());
    let active_approvals = att
        .approvals
        .iter()
        .filter(|m| endowment.board_members.iter().any(|b| b == *m))
        .count();

    let required = if att.supersedes_attestation_id.is_some() {
        endowment.board_members.len()
    } else {
        endowment.quorum_threshold as usize
    };

    if active_approvals >= required {
        finalize_yield_credit(endowment, policy, att, ledger, att.auto_unlock_tranche)?;
        Ok(true)
    } else {
        Ok(false)
    }
}

/// Allows an accredited external CPA witness (`domain_badge == policy.cpa_badge_domain`,
/// `trust_score >= 8000`, `precision_score >= 8000`, not on the endowment board) to co-attest
/// alongside the proposing board member when `policy.allow_cpa_co_attest` is enabled.
///
/// To preserve trustee sovereignty, auto-unlock into `evals` only triggers when
/// `policy.auto_unlock_on_cpa_attest` is ALSO explicitly enabled.
#[allow(clippy::too_many_arguments)]
pub fn attest_yield_as_cpa(
    endowment: &mut EndowmentContext,
    policy: &ShurutTranchePolicy,
    att: &mut YieldAttestationState,
    ledger: &mut QuarterlyTrancheLedger,
    cpa_witness: &str,
    domain_badge: &str,
    has_active_badge: bool,
    trust_score: u32,
    precision_score: u32,
) -> Result<bool, String> {
    if att.finalized {
        return Err("YieldAttestation already finalized".into());
    }
    if !policy.allow_cpa_co_attest {
        return Err("CPA co-attestation is not enabled on this endowment's shurut policy".into());
    }
    if att.supersedes_attestation_id.is_some() {
        return Err("Restated period amendments require unanimous board approval".into());
    }
    if endowment.board_members.iter().any(|m| m == cpa_witness) || att.proposer == cpa_witness {
        return Err("CPA witness must be independent of the endowment board and proposer".into());
    }
    if domain_badge != policy.cpa_badge_domain || !has_active_badge {
        return Err(format!(
            "CPA witness must hold active domain_badge '{}'",
            policy.cpa_badge_domain
        ));
    }
    if trust_score < DEFAULT_MIN_WITNESS_TRUST_BPS {
        return Err(format!(
            "CPA witness trust_score ({trust_score}) is below required {DEFAULT_MIN_WITNESS_TRUST_BPS}"
        ));
    }
    if precision_score < DEFAULT_MIN_WITNESS_PRECISION_BPS {
        return Err(format!(
            "CPA witness precision_score ({precision_score}) is below required {DEFAULT_MIN_WITNESS_PRECISION_BPS}"
        ));
    }

    att.cpa_witness = Some(cpa_witness.to_string());
    let perform_unlock = att.auto_unlock_tranche && policy.auto_unlock_on_cpa_attest;
    finalize_yield_credit(endowment, policy, att, ledger, perform_unlock)?;
    Ok(true)
}

/// Unlocks a *shurut*-capped quarterly bounty tranche from `yield_balance` into `evals`
/// while strictly enforcing cumulative quarterly cap conservation and `principal_lock`.
pub fn unlock_bounty_tranche(
    endowment: &mut EndowmentContext,
    policy: &ShurutTranchePolicy,
    ledger: &mut QuarterlyTrancheLedger,
    entry_id: u64,
    amount: u64,
    evidence_hash: [u8; 32],
) -> Result<[u8; 32], String> {
    if !endowment.principal_locked {
        return Err("Waqf Corpus Lock Violation: principal_lock must be active".into());
    }
    validate_non_zero_digest(&evidence_hash, "evidence_hash")?;
    if amount == 0 {
        return Err("Tranche unlock amount must be strictly positive".into());
    }
    if amount > endowment.yield_balance {
        return Err(format!(
            "Waqf Corpus Lock Violation: tranche ({amount}) exceeds available yield ({}); corpus ({}) is locked",
            endowment.yield_balance, endowment.corpus_principal
        ));
    }
    let remaining = ledger.remaining_cap();
    if amount > remaining {
        return Err(format!(
            "Shurut Quarterly Cap Violation: tranche ({amount}) exceeds remaining period cap ({remaining} of {})",
            ledger.period_cap_amount
        ));
    }

    let entry = JournalEntry::transfer(
        entry_id,
        policy.bounty_category.clone(),
        format!("waqf:{}:yield", endowment.endowment_id),
        format!("bounty-pool:{}:{}", policy.evals_pool_account, ledger.period_id),
        amount,
        evidence_hash,
    )?;
    let leaf = entry.receipt_leaf_hash(WAQF_TRANCHE_RECEIPT_PREFIX)?;

    endowment.yield_balance -= amount;
    endowment.total_disbursed = endowment
        .total_disbursed
        .checked_add(amount)
        .ok_or("total_disbursed overflow")?;
    ledger.bounty_budget_unlocked = ledger
        .bounty_budget_unlocked
        .checked_add(amount)
        .ok_or("bounty_budget_unlocked overflow")?;

    Ok(leaf)
}
