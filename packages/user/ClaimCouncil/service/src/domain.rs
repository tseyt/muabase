use crate::tables::tables::{
    TriageCase, TriageReceipt, TRIAGE_STATUS_APPROVED, TRIAGE_STATUS_PENDING,
    TRIAGE_STATUS_REJECTED,
};
use psibase::services::tokens::Quantity;
use psibase::{AccountNumber, Checksum256};

/// Minimum quorum floor for independent triage voters (Binary *Bayyinah* >= 2).
pub const MIN_TRIAGE_QUORUM: u8 = muabase_institutional::MIN_TRIAGE_QUORUM;

pub fn build_triage_case(
    case_id: u64,
    namespace: AccountNumber,
    proposer: AccountNumber,
    conflict_set: Vec<AccountNumber>,
    evidence_digests: Vec<Checksum256>,
    cap_amount: Quantity,
    required_approvals: u8,
) -> TriageCase {
    assert!(cap_amount.value > 0, "cap_amount must be positive");
    assert!(
        required_approvals >= MIN_TRIAGE_QUORUM,
        "Bayyinah Violation: required_approvals must be >= {MIN_TRIAGE_QUORUM}"
    );
    assert!(
        !evidence_digests.is_empty(),
        "evidence_digests must contain at least one non-zero SHA-256 digest"
    );
    for (idx, digest) in evidence_digests.iter().enumerate() {
        muabase_institutional::validate_non_zero_digest(
            &digest.0,
            &format!("evidence_digests[{idx}]"),
        )
        .unwrap_or_else(|e| panic!("{e}"));
    }

    let mut normalized_conflicts = Vec::with_capacity(conflict_set.len() + 1);
    normalized_conflicts.push(proposer);
    for acct in conflict_set {
        if !normalized_conflicts.contains(&acct) {
            normalized_conflicts.push(acct);
        }
    }

    TriageCase {
        case_id,
        namespace,
        proposer,
        conflict_set: normalized_conflicts,
        evidence_digests,
        cap_amount,
        approved_amount: 0.into(),
        required_approvals,
        status: TRIAGE_STATUS_PENDING,
        approvals: Vec::new(),
        rejections: Vec::new(),
    }
}

pub fn apply_triage_vote(
    mut case: TriageCase,
    voter: AccountNumber,
    approve: bool,
    approved_amount: Quantity,
) -> (TriageCase, Option<TriageReceipt>) {
    assert_eq!(case.status, TRIAGE_STATUS_PENDING, "Triage case already finalized");
    assert!(
        !case.conflict_set.contains(&voter),
        "Conflict recusal violation: voter is in conflict_set"
    );
    assert!(
        !case.approvals.contains(&voter) && !case.rejections.contains(&voter),
        "Already voted on this triage case"
    );

    if approve {
        assert!(
            approved_amount.value > 0 && approved_amount.value <= case.cap_amount.value,
            "Approved amount must be within 1..=cap_amount"
        );
        case.approvals.push(voter);
        if case.approved_amount.value == 0 || approved_amount.value < case.approved_amount.value {
            case.approved_amount = approved_amount;
        }
    } else {
        case.rejections.push(voter);
    }

    let threshold = usize::from(case.required_approvals);
    let receipt = if case.approvals.len() >= threshold {
        case.status = TRIAGE_STATUS_APPROVED;
        Some(build_receipt(&case, true, case.approved_amount, case.approvals.clone()))
    } else if case.rejections.len() >= threshold {
        case.status = TRIAGE_STATUS_REJECTED;
        case.approved_amount = 0.into();
        Some(build_receipt(&case, false, 0.into(), case.rejections.clone()))
    } else {
        None
    };

    (case, receipt)
}

fn build_receipt(
    case: &TriageCase,
    approved: bool,
    approved_amount: Quantity,
    deciding_voters: Vec<AccountNumber>,
) -> TriageReceipt {
    let key = format!("triage/{}/{}", case.namespace, case.case_id);
    let payload = serde_json::json!({
        "case_id": case.case_id,
        "namespace": case.namespace.to_string(),
        "approved": approved,
        "approved_amount": approved_amount.value,
        "evidence_digests": case.evidence_digests.iter().map(|d| muabase_institutional::to_hex(&d.0)).collect::<Vec<_>>(),
        "deciding_voters": deciding_voters.iter().map(|v| v.to_string()).collect::<Vec<_>>(),
    });
    let value = serde_json::to_vec(&payload).expect("serialize triage receipt");
    let receipt_hash = Checksum256::from(muabase_institutional::dwal_merkle_leaf_hash(
        key.as_bytes(),
        &value,
    ));

    TriageReceipt {
        case_id: case.case_id,
        namespace: case.namespace,
        approved,
        approved_amount,
        evidence_digests: case.evidence_digests.clone(),
        deciding_voters,
        receipt_hash,
    }
}
