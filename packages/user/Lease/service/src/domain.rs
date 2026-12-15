//! Pure UsufructLease validation, commercial split conservation, and Anti-Riba late-return rules.

use crate::tables::tables::{UsufructLease, STATUS_ACTIVE, STATUS_CREATED};
use muabase_core::{
    compute_commercial_split, validate_custodian_fee, validate_non_zero_digest, CommercialSplit,
    DEFAULT_RISK_POOL_FEE_BPS as CORE_DEFAULT_RISK_POOL_FEE_BPS, DEFAULT_SAAS_FEE_BPS,
};
use psibase::{AccountNumber, Checksum256};

pub const DEFAULT_PROTOCOL_SAAS_FEE_BPS: u16 = DEFAULT_SAAS_FEE_BPS;
pub const DEFAULT_RISK_POOL_FEE_BPS: u16 = CORE_DEFAULT_RISK_POOL_FEE_BPS;

#[allow(clippy::too_many_arguments)]
pub fn validate_lease_creation(
    lessee: AccountNumber,
    lessor: AccountNumber,
    duration_sec: u64,
    gross_payment: u64,
    pre_condition_evidence_hash: &Checksum256,
    custodian_account: AccountNumber,
    custodian_fee_bps: u16,
    charity_sink_account: AccountNumber,
) -> CommercialSplit {
    assert_ne!(lessee, lessor, "Lessee and lessor must be distinct");
    assert!(gross_payment > 0, "Gross payment must be positive");
    assert!(duration_sec > 0, "Duration must be positive");
    assert_ne!(
        charity_sink_account, lessor,
        "Riba Violation: Charity sink cannot be the lessor"
    );
    validate_non_zero_digest(&pre_condition_evidence_hash.0, "pre_condition_evidence_hash")
        .unwrap_or_else(|e| panic!("{e}"));
    validate_custodian_fee(custodian_fee_bps, custodian_account.value)
        .unwrap_or_else(|e| panic!("{e}"));
    compute_commercial_split(
        gross_payment,
        DEFAULT_PROTOCOL_SAAS_FEE_BPS,
        DEFAULT_RISK_POOL_FEE_BPS,
        custodian_fee_bps,
    )
    .unwrap_or_else(|e| panic!("{e}"))
}

pub fn validate_settlement_and_compute_split(
    lease: &UsufructLease,
    caller: AccountNumber,
    service_acct: AccountNumber,
) -> CommercialSplit {
    assert!(
        caller == service_acct || caller == lease.lessee,
        "Only lease or lessee may settle lease payment"
    );
    assert_eq!(
        lease.status, STATUS_CREATED,
        "Lease payment already settled or not in CREATED state"
    );
    validate_custodian_fee(lease.custodian_fee_bps, lease.custodian_account.value)
        .unwrap_or_else(|e| panic!("{e}"));
    compute_commercial_split(
        lease.gross_payment.value,
        lease.protocol_saas_fee_bps,
        lease.risk_pool_fee_bps,
        lease.custodian_fee_bps,
    )
    .unwrap_or_else(|e| panic!("{e}"))
}

pub fn validate_return_finalization(
    lease: &UsufructLease,
    caller: AccountNumber,
    service_acct: AccountNumber,
    post_condition_evidence_hash: &Checksum256,
) {
    assert!(
        caller == lease.lessor || caller == service_acct,
        "Only lessor or lease may finalize lease return"
    );
    assert_eq!(lease.status, STATUS_ACTIVE, "Lease not active");
    validate_non_zero_digest(
        &post_condition_evidence_hash.0,
        "post_condition_evidence_hash",
    )
    .unwrap_or_else(|e| panic!("{e}"));
}

pub fn validate_late_return(
    lease: &UsufructLease,
    caller: AccountNumber,
    service_acct: AccountNumber,
    post_condition_evidence_hash: &Checksum256,
) {
    validate_return_finalization(lease, caller, service_acct, post_condition_evidence_hash);
    assert_ne!(
        lease.charity_sink_account, lease.lessor,
        "Riba Violation: Creditor/lessor can never receive late penalties"
    );
}
