use crate::domain::{
    apply_bounty_witness, apply_damage_claim_vote, compute_fault_penalized_score,
};
use crate::tables::tables::{
    BountyEvaluation, DamageClaim, CLAIM_STATUS_APPROVED, CLAIM_STATUS_PENDING,
    CLAIM_STATUS_REJECTED,
};
use psibase::{account, Checksum256};

fn sample_claim(claim_id: u64, claimed_amount: u64) -> DamageClaim {
    DamageClaim {
        claim_id,
        lease_id: 100 + claim_id,
        claimant: account!("alice"),
        respondent: account!("bob"),
        pool_id: 1,
        claimed_amount: claimed_amount.into(),
        approved_amount: 0.into(),
        pre_condition_evidence_hash: Checksum256::from([0x11; 32]),
        post_condition_evidence_hash: Checksum256::from([0x22; 32]),
        repair_quote_hash: Checksum256::from([0x33; 32]),
        status: CLAIM_STATUS_PENDING,
        approvals: Vec::new(),
        rejections: Vec::new(),
    }
}

#[test]
fn test_fault_penalty_decrements_relative_to_current_score() {
    assert_eq!(compute_fault_penalized_score(9000), 8500);
    assert_eq!(compute_fault_penalized_score(7500), 7000);
}

#[test]
fn test_fault_penalty_saturates_at_zero() {
    assert_eq!(compute_fault_penalized_score(300), 0);
    assert_eq!(compute_fault_penalized_score(0), 0);
}

#[test]
fn test_two_of_three_approvals_clamp_payout_to_minimum_and_approve_claim() {
    let claim = sample_claim(1, 50_000);

    let after_first = apply_damage_claim_vote(claim, account!("peer1"), true, 45_000.into());
    assert_eq!(after_first.status, CLAIM_STATUS_PENDING);
    assert_eq!(after_first.approved_amount.value, 45_000);

    let after_second = apply_damage_claim_vote(after_first, account!("peer2"), true, 40_000.into());
    assert_eq!(after_second.status, CLAIM_STATUS_APPROVED);
    assert_eq!(after_second.approved_amount.value, 40_000);
}

#[test]
fn given_pending_claim_when_two_peers_reject_then_claim_is_rejected_with_zero_payout() {
    let c1 = apply_damage_claim_vote(sample_claim(3, 20_000), account!("peer1"), false, 0.into());
    let c2 = apply_damage_claim_vote(c1, account!("peer2"), false, 0.into());
    assert_eq!(c2.status, CLAIM_STATUS_REJECTED);
    assert_eq!(c2.approved_amount.value, 0);
}

#[test]
#[cfg(not(target_family = "wasm"))]
#[should_panic(expected = "Approved payout must be within 1..=claimed_amount")]
fn given_pending_claim_when_approving_payout_exceeds_claimed_or_is_zero_then_rejected() {
    let _ = apply_damage_claim_vote(
        sample_claim(4, 10_000),
        account!("peer1"),
        true,
        10_001.into(),
    );
}

#[test]
#[cfg(not(target_family = "wasm"))]
#[should_panic(expected = "Respondent cannot vote on own claim")]
fn test_respondent_cannot_vote_on_own_damage_claim() {
    let _ = apply_damage_claim_vote(sample_claim(2, 10_000), account!("bob"), false, 0.into());
}

#[test]
#[cfg(not(target_family = "wasm"))]
#[should_panic(expected = "Bounty already finalized")]
fn given_finalized_bounty_when_extra_witness_attests_then_rejected() {
    let b = BountyEvaluation {
        bounty_id: 1,
        sponsor: account!("sponsor"),
        contractor: account!("dev"),
        reward_amount: 5_000.into(),
        deliverable_hash: Checksum256::from([0xaa; 32]),
        witnesses: Vec::new(),
        condorcet_score: 0,
        finalized: false,
    };
    let b1 = apply_bounty_witness(b, account!("w1"));
    let b2 = apply_bounty_witness(b1, account!("w2"));
    assert!(b2.finalized);
    let _ = apply_bounty_witness(b2, account!("w3"));
}
