use crate::domain::{compute_distributable_surplus, validate_contribution, validate_payout};

#[test]
fn test_surplus_distribution_when_contributions_exceed_claims() {
    // 10,000 in, 4,000 out -> 6,000 surplus * 50% (5000 bps) = 3,000 distributable
    assert_eq!(compute_distributable_surplus(10_000, 4_000, 5000), 3_000);
}

#[test]
fn test_surplus_distribution_zero_when_claims_equal_or_exceed_contributions() {
    assert_eq!(compute_distributable_surplus(5_000, 5_000, 5000), 0);
    assert_eq!(compute_distributable_surplus(4_000, 6_000, 5000), 0);
}

#[test]
#[cfg(not(target_family = "wasm"))]
#[should_panic(expected = "surplus_rebate_bps must be within 0..=10000")]
fn given_rebate_bps_over_10000_when_computing_surplus_then_rejected() {
    let _ = compute_distributable_surplus(10_000, 1_000, 10_001);
}

#[test]
fn test_validate_contribution_and_payout_guards() {
    validate_contribution(100.into());
    validate_payout(250.into(), 500.into());
}

#[test]
#[cfg(not(target_family = "wasm"))]
#[should_panic(expected = "Insufficient shield pool reserves")]
fn given_payout_exceeding_reserve_when_validated_then_rejected() {
    validate_payout(501.into(), 500.into());
}
