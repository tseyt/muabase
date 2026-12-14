#![allow(non_snake_case)]

pub mod domain;
mod tables;
#[cfg(test)]
mod tests;

pub use tables::tables as council_tables;

#[allow(clippy::too_many_arguments)]
#[psibase::service(name = "claims", tables = "tables::tables")]
pub mod service {
    pub use crate::domain::{
        apply_bounty_witness, apply_damage_claim_vote, compute_fault_penalized_score,
        FAULT_TRUST_PENALTY_BPS,
    };
    use crate::tables::tables::*;
    use async_graphql::Object;
    use psibase::services::events;
    use psibase::services::tokens::Quantity;
    use psibase::*;

    #[action]
    fn init() {
        let table = InitTable::new();
        if table.get_index_pk().get(&()).is_none() {
            table.put(&InitRow {}).unwrap();
        }

        let add_index = |method: &str, col: u8| {
            events::Wrapper::call().addIndex(
                EventDb::HistoryEvent,
                Wrapper::SERVICE,
                MethodNumber::from(method),
                col,
            );
        };
        add_index("claimSubmitted", 0);
        add_index("claimResolved", 0);
        add_index("bountyFinalized", 0);
    }

    #[pre_action(exclude(init))]
    fn check_init() {
        InitTable::read()
            .get_index_pk()
            .get(&())
            .expect("claims service not initialized");
    }

    /// Mode A: Submits a damage claim with photographic & invoice proof hashes (Bayyinah)
    #[action]
    pub fn submitDamageClaim(
        lease_id: u64,
        respondent: AccountNumber,
        pool_id: u32,
        claimed_amount: Quantity,
        pre_condition_evidence_hash: Checksum256,
        post_condition_evidence_hash: Checksum256,
        repair_quote_hash: Checksum256,
    ) -> u64 {
        let claimant = get_sender();
        assert_ne!(
            claimant, respondent,
            "Claimant and respondent must be distinct"
        );
        assert!(claimed_amount.value > 0, "Claimed amount must be positive");
        muabase_institutional::validate_non_zero_digest(
            &pre_condition_evidence_hash.0,
            "pre_condition_evidence_hash",
        )
        .unwrap_or_else(|e| panic!("{e}"));
        muabase_institutional::validate_non_zero_digest(
            &post_condition_evidence_hash.0,
            "post_condition_evidence_hash",
        )
        .unwrap_or_else(|e| panic!("{e}"));
        muabase_institutional::validate_non_zero_digest(
            &repair_quote_hash.0,
            "repair_quote_hash",
        )
        .unwrap_or_else(|e| panic!("{e}"));
        let claim_id = CouncilIdRow::next_id();

        let claim = DamageClaim {
            claim_id,
            lease_id,
            claimant,
            respondent,
            pool_id,
            claimed_amount,
            approved_amount: 0.into(),
            pre_condition_evidence_hash,
            post_condition_evidence_hash,
            repair_quote_hash,
            status: CLAIM_STATUS_PENDING,
            approvals: Vec::new(),
            rejections: Vec::new(),
        };

        DamageClaimTable::new().put(&claim).unwrap();
        Wrapper::emit()
            .history()
            .claimSubmitted(claim_id, claimant, claimed_amount);

        claim_id
    }

    /// Mode A: Casts vote in 3-peer rapid damage triage.
    /// When 2-of-3 peers approve: triggers instant MutualShield payout and decrements respondent trust_score.
    #[action]
    pub fn voteDamageClaim(claim_id: u64, approve: bool, approved_payout: Quantity) {
        let voter = get_sender();
        let claim = DamageClaimTable::read()
            .get_index_pk()
            .get(&claim_id)
            .expect("Claim DNE");

        let mut claim = apply_damage_claim_vote(claim, voter, approve, approved_payout);

        if claim.status == CLAIM_STATUS_APPROVED {
            // Trigger instant payout via MutualShield (takaful verifies sender == claims)
            psibase::services::mutual_shield::Wrapper::call().disbursePayout(
                claim.claim_id,
                claim.pool_id,
                claim.claimant,
                claim.approved_amount,
                claim.post_condition_evidence_hash.clone(),
            );
            claim.status = CLAIM_STATUS_DISBURSED;

            // Update respondent trust_score in Credentials (penalize fault) relative to
            // their actual current score rather than overwriting it with a fixed value.
            let credentials = psibase::services::credentials::Wrapper::call();
            let current = credentials.trustScoreOf(claim.respondent);
            let penalized = compute_fault_penalized_score(current);
            credentials.updateTrustScore(claim.respondent, penalized, false);

            Wrapper::emit()
                .history()
                .claimResolved(claim_id, true, claim.approved_amount);
        } else if claim.status == CLAIM_STATUS_REJECTED {
            Wrapper::emit()
                .history()
                .claimResolved(claim_id, false, 0.into());
        }

        DamageClaimTable::new().put(&claim).unwrap();
    }

    /// Mode B: Submits completed bounty / RWA deal deliverable for Halaqa ranking
    #[action]
    pub fn submitBountyDeliverable(
        bounty_id: u64,
        contractor: AccountNumber,
        reward_amount: Quantity,
        deliverable_hash: Checksum256,
    ) {
        let sponsor = get_sender();
        assert_ne!(
            sponsor, contractor,
            "Sponsor and contractor must be distinct"
        );
        assert!(reward_amount.value > 0, "Reward amount must be positive");
        muabase_institutional::validate_non_zero_digest(&deliverable_hash.0, "deliverable_hash")
            .unwrap_or_else(|e| panic!("{e}"));
        let table = BountyEvaluationTable::new();
        assert!(
            table.get_index_pk().get(&bounty_id).is_none(),
            "Bounty already exists"
        );
        let bounty = BountyEvaluation {
            bounty_id,
            sponsor,
            contractor,
            reward_amount,
            deliverable_hash,
            witnesses: Vec::new(),
            condorcet_score: 0,
            finalized: false,
        };
        table.put(&bounty).unwrap();
    }

    /// Mode B: Attests as witness to bounty deliverable (Binary Bayyinah - 2 witnesses required)
    #[action]
    pub fn attestBountyWitness(bounty_id: u64) {
        let witness = get_sender();
        let bounty = BountyEvaluationTable::read()
            .get_index_pk()
            .get(&bounty_id)
            .expect("Bounty DNE");

        let bounty = apply_bounty_witness(bounty, witness);
        if bounty.finalized {
            Wrapper::emit().history().bountyFinalized(
                bounty_id,
                bounty.contractor,
                bounty.reward_amount,
            );
        }

        BountyEvaluationTable::new().put(&bounty).unwrap();
    }

    #[event(history)]
    pub fn claimSubmitted(claim_id: u64, claimant: AccountNumber, amount: Quantity) {}

    #[event(history)]
    pub fn claimResolved(claim_id: u64, approved: bool, amount: Quantity) {}

    #[event(history)]
    pub fn bountyFinalized(bounty_id: u64, contractor: AccountNumber, reward: Quantity) {}

    struct Query;

    #[Object]
    impl Query {
        async fn get_damage_claim(&self, claim_id: u64) -> Option<DamageClaim> {
            DamageClaimTable::read().get_index_pk().get(&claim_id)
        }

        async fn get_bounty_evaluation(&self, bounty_id: u64) -> Option<BountyEvaluation> {
            BountyEvaluationTable::read().get_index_pk().get(&bounty_id)
        }
    }

    #[action]
    #[allow(non_snake_case)]
    fn serveSys(
        request: HttpRequest,
        _socket: Option<i32>,
        _user: Option<AccountNumber>,
    ) -> Option<HttpReply> {
        None.or_else(|| serve_graphql(&request, Query))
    }
}

#[cfg(all(test, target_family = "wasm"))]
mod wasm_tests {
    #[psibase::test_case(packages("ClaimCouncil"))]
    fn package_installs(_chain: psibase::Chain) -> Result<(), psibase::Error> {
        Ok(())
    }
}
