#[allow(clippy::module_inception)]
#[psibase::service_tables]
pub mod tables {
    use async_graphql::SimpleObject;
    use psibase::services::tokens::Quantity;
    use psibase::{AccountNumber, Checksum256, Pack, Table, ToSchema, Unpack};
    use serde::{Deserialize, Serialize};

    pub const CLAIM_STATUS_PENDING: u8 = 0;
    pub const CLAIM_STATUS_APPROVED: u8 = 1;
    pub const CLAIM_STATUS_REJECTED: u8 = 2;
    pub const CLAIM_STATUS_DISBURSED: u8 = 3;

    #[table(name = "InitTable", index = 0)]
    #[derive(Serialize, Deserialize, ToSchema, Pack, Unpack, Debug, Default)]
    pub struct InitRow {}
    impl InitRow {
        #[primary_key]
        fn pk(&self) {}
    }

    #[table(name = "CouncilIdTable", index = 1)]
    #[derive(Serialize, Deserialize, ToSchema, Pack, Unpack, Debug, Default)]
    pub struct CouncilIdRow {
        pub next_id: u64,
    }
    impl CouncilIdRow {
        #[primary_key]
        fn pk(&self) {}

        pub fn next_id() -> u64 {
            let table = CouncilIdTable::new();
            let mut row = table.get_index_pk().get(&()).unwrap_or_default();
            row.next_id += 1;
            table.put(&row).unwrap();
            row.next_id
        }
    }

    /// Mode A: Fast 3-Peer Damage & Dispute Triage (Majlis al-Tahkim)
    #[table(name = "DamageClaimTable", index = 2)]
    #[derive(Serialize, Deserialize, SimpleObject, ToSchema, Pack, Unpack, Debug, Clone)]
    pub struct DamageClaim {
        pub claim_id: u64,
        pub lease_id: u64,
        pub claimant: AccountNumber,
        pub respondent: AccountNumber,
        pub pool_id: u32,
        pub claimed_amount: Quantity,
        pub approved_amount: Quantity,
        pub pre_condition_evidence_hash: Checksum256,
        pub post_condition_evidence_hash: Checksum256,
        pub repair_quote_hash: Checksum256,
        pub status: u8,
        pub approvals: Vec<AccountNumber>,
        pub rejections: Vec<AccountNumber>,
    }
    impl DamageClaim {
        #[primary_key]
        fn pk(&self) -> u64 {
            self.claim_id
        }

        #[secondary_key(1)]
        fn by_lease(&self) -> (u64, u64) {
            (self.lease_id, self.claim_id)
        }
    }

    /// Mode B: Objective Bounty & Deal Verification (Ju'alah Halaqa)
    #[table(name = "BountyEvaluationTable", index = 3)]
    #[derive(Serialize, Deserialize, SimpleObject, ToSchema, Pack, Unpack, Debug, Clone)]
    pub struct BountyEvaluation {
        pub bounty_id: u64,
        pub sponsor: AccountNumber,
        pub contractor: AccountNumber,
        pub reward_amount: Quantity,
        pub deliverable_hash: Checksum256,
        pub witnesses: Vec<AccountNumber>,
        pub condorcet_score: u32,
        pub finalized: bool,
    }
    impl BountyEvaluation {
        #[primary_key]
        fn pk(&self) -> u64 {
            self.bounty_id
        }
    }
}
