use psibase::services::tokens::Quantity;

pub const DEFAULT_SURPLUS_REBATE_BPS: u16 = 5000;

/// Validates a Tabarru' contribution amount.
pub fn validate_contribution(amount: Quantity) {
    assert!(amount.value > 0, "Contribution must be positive");
}

/// Validates payout amount and pool reserve solvency prior to disbursement.
pub fn validate_payout(amount: Quantity, reserve_balance: Quantity) {
    assert!(amount.value > 0, "Payout amount must be positive");
    assert!(
        reserve_balance >= amount,
        "Insufficient shield pool reserves"
    );
}

/// Computes the pro-rata underwriting surplus eligible for epoch-end rebate.
pub fn compute_distributable_surplus(
    total_in: u64,
    total_out: u64,
    surplus_rebate_bps: u16,
) -> u64 {
    assert!(
        (surplus_rebate_bps as u128) <= muabase_institutional::BPS_DENOMINATOR,
        "surplus_rebate_bps must be within 0..=10000"
    );
    if total_in > total_out {
        let surplus = total_in - total_out;
        (surplus as u128 * surplus_rebate_bps as u128 / muabase_institutional::BPS_DENOMINATOR)
            as u64
    } else {
        0
    }
}
