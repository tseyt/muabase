use crate::tables::tables::{
    BountyEvaluation, DamageClaim, CLAIM_STATUS_APPROVED, CLAIM_STATUS_PENDING,
    CLAIM_STATUS_REJECTED,
};
use psibase::services::tokens::Quantity;
use psibase::AccountNumber;

/// trust_score deduction (bps) applied to a respondent found at fault by the triage quorum
pub const FAULT_TRUST_PENALTY_BPS: u32 = 500;

pub fn compute_fault_penalized_score(current_score: u32) -> u32 {
    current_score.saturating_sub(FAULT_TRUST_PENALTY_BPS)
}

pub fn apply_damage_claim_vote(
    mut claim: DamageClaim,
    voter: AccountNumber,
    approve: bool,
    approved_payout: Quantity,
) -> DamageClaim {
    assert_eq!(claim.status, CLAIM_STATUS_PENDING, "Claim already resolved");
    assert_ne!(voter, claim.claimant, "Claimant cannot vote on own claim");
    assert_ne!(
        voter, claim.respondent,
        "Respondent cannot vote on own claim"
    );
    assert!(
        !claim.approvals.contains(&voter) && !claim.rejections.contains(&voter),
        "Already voted"
    );

    if approve {
        assert!(
            approved_payout.value > 0 && approved_payout.value <= claim.claimed_amount.value,
            "Approved payout must be within 1..=claimed_amount"
        );
        claim.approvals.push(voter);
        if claim.approved_amount.value == 0 || approved_payout.value < claim.approved_amount.value {
            claim.approved_amount = approved_payout;
        }
    } else {
        claim.rejections.push(voter);
    }

    if claim.approvals.len() >= 2 {
        claim.status = CLAIM_STATUS_APPROVED;
    } else if claim.rejections.len() >= 2 {
        claim.status = CLAIM_STATUS_REJECTED;
    }

    claim
}

pub fn apply_bounty_witness(
    mut bounty: BountyEvaluation,
    witness: AccountNumber,
) -> BountyEvaluation {
    assert!(!bounty.finalized, "Bounty already finalized");
    assert_ne!(witness, bounty.sponsor, "Sponsor cannot witness");
    assert_ne!(witness, bounty.contractor, "Contractor cannot witness");
    assert!(!bounty.witnesses.contains(&witness), "Already witnessed");

    bounty.witnesses.push(witness);
    if bounty.witnesses.len() >= 2 {
        bounty.finalized = true;
    }
    bounty
}
