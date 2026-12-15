#![allow(non_snake_case)]

pub mod domain;
mod tables;
#[cfg(test)]
mod tests;

pub use tables::tables as waqf_tables;

#[allow(clippy::too_many_arguments)]
#[psibase::service(name = "waqf", tables = "tables::tables")]
pub mod service {
    pub use crate::domain::{
        apply_disbursement_approval, apply_key_recovery_approval, settle_disbursement,
        validate_disbursement_rules, validate_endowment_params, validate_key_recovery_proposal,
    };
    use crate::tables::tables::*;
    use async_graphql::Object;
    use psibase::services::{credentials::Wrapper as CredentialsSvc, events};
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
        add_index("endowmentCreated", 0);
        add_index("yieldRecorded", 0);
        add_index("disbursementSettled", 0);
        add_index("boardKeyRotated", 0);
        add_index("yieldAttested", 0);
        add_index("bountyTrancheUnlocked", 0);
    }

    #[pre_action(exclude(init))]
    fn check_init() {
        InitTable::read()
            .get_index_pk()
            .get(&())
            .expect("waqf service not initialized");
    }

    /// Creates a rule-locked Waqf / Masjid endowment whose `corpus_principal` is immutably preserved.
    #[action]
    pub fn createEndowment(
        label: String,
        corpus_principal: u64,
        shurut_hash: Checksum256,
        scholar_attestation_hash: Checksum256,
        allowed_categories: Vec<String>,
        max_single_disbursement: u64,
        board_members: Vec<AccountNumber>,
        quorum_threshold: u32,
    ) -> u64 {
        validate_endowment_params(
            &label,
            corpus_principal,
            &shurut_hash,
            &scholar_attestation_hash,
            &allowed_categories,
            &board_members,
            quorum_threshold,
        );
        let endowment_id = SeqIdRow::next_endowment();
        let row = Endowment {
            endowment_id,
            founder: get_sender(),
            label,
            corpus_principal,
            yield_balance: 0,
            total_disbursed: 0,
            shurut_hash,
            scholar_attestation_hash,
            allowed_categories,
            max_single_disbursement,
            board_members,
            quorum_threshold,
            principal_locked: true,
        };
        EndowmentTable::new().put(&row).unwrap();
        Wrapper::emit()
            .history()
            .endowmentCreated(endowment_id, row.founder, corpus_principal);
        endowment_id
    }

    /// Credits distributable yield into an endowment without altering its locked corpus principal.
    #[action]
    pub fn recordYieldInflow(endowment_id: u64, amount: u64, source_ref: String) {
        assert!(amount > 0, "Yield inflow must be strictly positive");
        assert!(!source_ref.trim().is_empty(), "source_ref must be non-empty");
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        let sender = get_sender();
        assert!(
            sender == endowment.founder || endowment.board_members.contains(&sender),
            "Only founder or board member may record yield inflow"
        );
        endowment.yield_balance = endowment
            .yield_balance
            .checked_add(amount)
            .expect("yield_balance overflow");
        EndowmentTable::new().put(&endowment).unwrap();
        Wrapper::emit()
            .history()
            .yieldRecorded(endowment_id, amount, source_ref);
    }

    /// Proposes a yield disbursement subject to immutable *shurut* categories, spending cap, and corpus lock.
    #[action]
    pub fn proposeDisbursement(
        endowment_id: u64,
        recipient: AccountNumber,
        category: String,
        amount: u64,
        evidence_commitment_hash: Checksum256,
    ) -> u64 {
        let sender = get_sender();
        let endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        assert!(
            endowment.board_members.contains(&sender),
            "Only an active board member may propose a disbursement"
        );
        validate_disbursement_rules(
            &endowment,
            recipient,
            &category,
            amount,
            &evidence_commitment_hash,
        );

        let proposal_id = SeqIdRow::next_proposal();
        let prop = DisbursementProposal {
            proposal_id,
            endowment_id,
            proposer: sender,
            recipient,
            category,
            amount,
            evidence_commitment_hash,
            approvals: vec![sender],
            executed: false,
            receipt_leaf_hash: None,
        };
        DisbursementTable::new().put(&prop).unwrap();
        proposal_id
    }

    /// Approves a pending disbursement; settles automatically once active `approvals >= quorum_threshold`.
    #[action]
    pub fn approveDisbursement(proposal_id: u64) -> Option<Checksum256> {
        let sender = get_sender();
        let mut prop = DisbursementTable::read()
            .get_index_pk()
            .get(&proposal_id)
            .expect("DisbursementProposal DNE");
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&prop.endowment_id)
            .expect("Endowment DNE");

        let receipt = apply_disbursement_approval(&mut endowment, &mut prop, sender);
        EndowmentTable::new().put(&endowment).unwrap();
        DisbursementTable::new().put(&prop).unwrap();
        if let Some(leaf) = receipt.clone() {
            Wrapper::emit().history().disbursementSettled(
                proposal_id,
                endowment.endowment_id,
                prop.recipient,
                prop.amount,
                leaf,
            );
        }
        receipt
    }

    /// Direct execution path for `staged-tx` / `auth-dyn` multisig-authorized board accounts.
    #[action]
    pub fn executeStagedDisbursement(
        endowment_id: u64,
        recipient: AccountNumber,
        category: String,
        amount: u64,
        evidence_commitment_hash: Checksum256,
    ) -> Checksum256 {
        let sender = get_sender();
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        assert!(
            sender == endowment.founder,
            "executeStagedDisbursement must be sent by the multisig/staged-tx endowment founder account"
        );
        validate_disbursement_rules(
            &endowment,
            recipient,
            &category,
            amount,
            &evidence_commitment_hash,
        );

        let proposal_id = SeqIdRow::next_proposal();
        let mut prop = DisbursementProposal {
            proposal_id,
            endowment_id,
            proposer: sender,
            recipient,
            category,
            amount,
            evidence_commitment_hash,
            approvals: vec![sender],
            executed: false,
            receipt_leaf_hash: None,
        };
        let leaf = settle_disbursement(&mut endowment, &mut prop);
        EndowmentTable::new().put(&endowment).unwrap();
        DisbursementTable::new().put(&prop).unwrap();
        Wrapper::emit().history().disbursementSettled(
            proposal_id,
            endowment_id,
            recipient,
            amount,
            leaf.clone(),
        );
        leaf
    }

    /// Initiates a board-quorum treasurer key rotation / member recovery proposal.
    #[action]
    pub fn proposeKeyRecovery(
        endowment_id: u64,
        old_member: AccountNumber,
        new_member: AccountNumber,
        new_pubkey_spki_hash: Checksum256,
    ) -> u64 {
        let sender = get_sender();
        let endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        validate_key_recovery_proposal(
            &endowment,
            sender,
            old_member,
            new_member,
            &new_pubkey_spki_hash,
        );

        let recovery_id = SeqIdRow::next_recovery();
        let rec = KeyRecoveryProposal {
            recovery_id,
            endowment_id,
            old_member,
            new_member,
            new_pubkey_spki_hash,
            approvals: vec![sender],
            executed: false,
        };
        KeyRecoveryTable::new().put(&rec).unwrap();
        recovery_id
    }

    /// Approves a board-quorum key recovery; rotates the seat atomically once quorum is met.
    #[action]
    pub fn approveKeyRecovery(recovery_id: u64) -> bool {
        let sender = get_sender();
        let mut rec = KeyRecoveryTable::read()
            .get_index_pk()
            .get(&recovery_id)
            .expect("KeyRecoveryProposal DNE");
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&rec.endowment_id)
            .expect("Endowment DNE");

        let executed = apply_key_recovery_approval(&mut endowment, &mut rec, sender);
        EndowmentTable::new().put(&endowment).unwrap();
        KeyRecoveryTable::new().put(&rec).unwrap();
        if executed {
            Wrapper::emit().history().boardKeyRotated(
                endowment.endowment_id,
                rec.old_member,
                rec.new_member,
                rec.new_pubkey_spki_hash,
            );
        }
        executed
    }

    fn endowment_to_context(e: &Endowment) -> muabase_institutional::EndowmentContext {
        muabase_institutional::EndowmentContext {
            endowment_id: e.endowment_id,
            corpus_principal: e.corpus_principal,
            yield_balance: e.yield_balance,
            total_disbursed: e.total_disbursed,
            allowed_categories: e.allowed_categories.clone(),
            board_members: e.board_members.iter().map(|m| m.to_string()).collect(),
            quorum_threshold: e.quorum_threshold,
            principal_locked: e.principal_locked,
        }
    }

    fn policy_to_model(p: &ShurutTranchePolicyRow) -> muabase_institutional::ShurutTranchePolicy {
        muabase_institutional::ShurutTranchePolicy {
            endowment_id: p.endowment_id,
            quarterly_cap_bps: p.quarterly_cap_bps,
            max_period_yield_bps: p.max_period_yield_bps,
            bounty_category: p.bounty_category.clone(),
            evals_pool_account: p.evals_pool_account.to_string(),
            cpa_badge_domain: p.cpa_badge_domain.clone(),
            allow_cpa_co_attest: p.allow_cpa_co_attest,
            auto_unlock_on_cpa_attest: p.auto_unlock_on_cpa_attest,
            locked: p.locked,
        }
    }

    fn attestation_to_model(a: &YieldAttestationRow) -> muabase_institutional::YieldAttestationState {
        muabase_institutional::YieldAttestationState {
            attestation_id: a.attestation_id,
            endowment_id: a.endowment_id,
            period_id: a.period_id.clone(),
            revision: a.revision,
            supersedes_attestation_id: a.supersedes_attestation_id,
            statement_hash: a.statement_hash.0,
            gross_yield: a.gross_yield,
            custody_expenses: a.custody_expenses,
            net_yield: a.net_yield,
            proposer: a.proposer.to_string(),
            approvals: a.approvals.iter().map(|m| m.to_string()).collect(),
            cpa_witness: a.cpa_witness.map(|w| w.to_string()),
            auto_unlock_tranche: a.auto_unlock_tranche,
            finalized: a.finalized,
            tranche_unlocked: a.tranche_unlocked,
            yield_receipt_hash: a.yield_receipt_hash.as_ref().map(|h| h.0),
            tranche_receipt_hash: a.tranche_receipt_hash.as_ref().map(|h| h.0),
        }
    }

    /// Configures an immutable *shurut* quarterly bounty tranche & anti-inflation yield policy.
    #[action]
    pub fn configureShurutTranchePolicy(
        endowment_id: u64,
        quarterly_cap_bps: u16,
        max_period_yield_bps: u16,
        bounty_category: String,
        evals_pool_account: AccountNumber,
        cpa_badge_domain: Option<String>,
        allow_cpa_co_attest: bool,
        auto_unlock_on_cpa_attest: bool,
    ) {
        let sender = get_sender();
        let endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        assert!(
            sender == endowment.founder || endowment.board_members.contains(&sender),
            "Only founder or board member may configure shurut tranche policy"
        );
        let policy_table = ShurutTranchePolicyTable::new();
        assert!(
            policy_table
                .get_index_pk()
                .get(&endowment_id)
                .map_or(true, |p| !p.locked),
            "Shurut tranche policy is immutable once locked"
        );

        let ctx = endowment_to_context(&endowment);
        let validated = muabase_institutional::configure_shurut_tranche_policy(
            &ctx,
            quarterly_cap_bps,
            max_period_yield_bps,
            bounty_category,
            evals_pool_account.to_string(),
            cpa_badge_domain,
            allow_cpa_co_attest,
            auto_unlock_on_cpa_attest,
        )
        .unwrap_or_else(|e| panic!("{e}"));

        policy_table
            .put(&ShurutTranchePolicyRow {
                endowment_id,
                quarterly_cap_bps: validated.quarterly_cap_bps,
                max_period_yield_bps: validated.max_period_yield_bps,
                bounty_category: validated.bounty_category,
                evals_pool_account,
                cpa_badge_domain: validated.cpa_badge_domain,
                allow_cpa_co_attest: validated.allow_cpa_co_attest,
                auto_unlock_on_cpa_attest: validated.auto_unlock_on_cpa_attest,
                locked: validated.locked,
            })
            .unwrap();
    }

    /// Proposes an off-chain brokerage/Sukuk yield statement attestation (zero PII; 32-byte digest).
    #[action]
    pub fn proposeYieldAttestation(
        endowment_id: u64,
        period_id: String,
        statement_hash: Checksum256,
        gross_yield: u64,
        custody_expenses: u64,
        net_yield: u64,
        auto_unlock_tranche: bool,
        supersedes_attestation_id: Option<u64>,
    ) -> u64 {
        let sender = get_sender();
        let endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        let policy_row = ShurutTranchePolicyTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("ShurutTranchePolicy DNE");

        let existing_ledger = QuarterlyTrancheTable::read()
            .get_index_pk()
            .get(&(endowment_id, period_id.clone()));
        let previous_revision = supersedes_attestation_id
            .and_then(|prev_id| YieldAttestationTable::read().get_index_pk().get(&prev_id))
            .map(|r| r.revision)
            .unwrap_or(0);

        let attestation_id = YieldSeqRow::next_attestation();
        let ctx = endowment_to_context(&endowment);
        let policy = policy_to_model(&policy_row);

        let state = muabase_institutional::propose_yield_attestation(
            attestation_id,
            &ctx,
            &policy,
            sender.to_string(),
            period_id,
            statement_hash.0,
            gross_yield,
            custody_expenses,
            net_yield,
            auto_unlock_tranche,
            existing_ledger.is_some(),
            supersedes_attestation_id,
            previous_revision,
        )
        .unwrap_or_else(|e| panic!("{e}"));

        YieldAttestationTable::new()
            .put(&YieldAttestationRow {
                attestation_id,
                endowment_id,
                period_id: state.period_id,
                revision: state.revision,
                supersedes_attestation_id: state.supersedes_attestation_id,
                statement_hash,
                gross_yield: state.gross_yield,
                custody_expenses: state.custody_expenses,
                net_yield: state.net_yield,
                proposer: sender,
                approvals: vec![sender],
                cpa_witness: None,
                auto_unlock_tranche: state.auto_unlock_tranche,
                finalized: false,
                tranche_unlocked: 0,
                yield_receipt_hash: None,
                tranche_receipt_hash: None,
            })
            .unwrap();

        attestation_id
    }

    fn persist_finalized_yield(
        endowment: &mut Endowment,
        policy_row: &ShurutTranchePolicyRow,
        att_row: &mut YieldAttestationRow,
        ctx: &muabase_institutional::EndowmentContext,
        att_model: &muabase_institutional::YieldAttestationState,
        ledger: &muabase_institutional::QuarterlyTrancheLedger,
    ) {
        endowment.yield_balance = ctx.yield_balance;
        endowment.total_disbursed = ctx.total_disbursed;
        att_row.finalized = att_model.finalized;
        att_row.tranche_unlocked = att_model.tranche_unlocked;
        att_row.yield_receipt_hash = att_model.yield_receipt_hash.map(Checksum256::from);
        att_row.tranche_receipt_hash = att_model.tranche_receipt_hash.map(Checksum256::from);

        EndowmentTable::new().put(endowment).unwrap();
        YieldAttestationTable::new().put(att_row).unwrap();
        QuarterlyTrancheTable::new()
            .put(&QuarterlyTrancheRow {
                endowment_id: ledger.endowment_id,
                period_id: ledger.period_id.clone(),
                period_cap_amount: ledger.period_cap_amount,
                yield_attested: ledger.yield_attested,
                bounty_budget_unlocked: ledger.bounty_budget_unlocked,
            })
            .unwrap();

        if let Some(y_leaf) = att_row.yield_receipt_hash.clone() {
            Wrapper::emit().history().yieldAttested(
                att_row.attestation_id,
                att_row.endowment_id,
                att_row.period_id.clone(),
                att_row.net_yield,
                y_leaf,
            );
        }
        if att_row.tranche_unlocked > 0 {
            if let Some(t_leaf) = att_row.tranche_receipt_hash.clone() {
                Wrapper::emit().history().bountyTrancheUnlocked(
                    att_row.endowment_id,
                    att_row.period_id.clone(),
                    att_row.tranche_unlocked,
                    policy_row.evals_pool_account,
                    t_leaf,
                );
            }
        }
    }

    fn load_or_init_ledger(
        endowment: &Endowment,
        policy_row: &ShurutTranchePolicyRow,
        period_id: &str,
    ) -> muabase_institutional::QuarterlyTrancheLedger {
        let cap = muabase_institutional::compute_shurut_bps_cap(
            endowment.corpus_principal,
            policy_row.quarterly_cap_bps,
        )
        .unwrap_or_else(|e| panic!("{e}"));
        QuarterlyTrancheTable::read()
            .get_index_pk()
            .get(&(endowment.endowment_id, period_id.to_string()))
            .map(|r| muabase_institutional::QuarterlyTrancheLedger {
                endowment_id: r.endowment_id,
                period_id: r.period_id,
                period_cap_amount: r.period_cap_amount,
                yield_attested: r.yield_attested,
                bounty_budget_unlocked: r.bounty_budget_unlocked,
            })
            .unwrap_or_else(|| {
                muabase_institutional::QuarterlyTrancheLedger::new(
                    endowment.endowment_id,
                    period_id,
                    cap,
                )
            })
    }

    /// Approves a pending yield attestation as an active board member; finalizes at quorum
    /// (or unanimous board for restated periods) and unlocks the *shurut*-capped bounty tranche.
    #[action]
    pub fn approveYieldAttestation(attestation_id: u64) -> bool {
        let sender = get_sender();
        let mut att_row = YieldAttestationTable::read()
            .get_index_pk()
            .get(&attestation_id)
            .expect("YieldAttestation DNE");
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&att_row.endowment_id)
            .expect("Endowment DNE");
        let policy_row = ShurutTranchePolicyTable::read()
            .get_index_pk()
            .get(&att_row.endowment_id)
            .expect("ShurutTranchePolicy DNE");

        let mut ctx = endowment_to_context(&endowment);
        let policy = policy_to_model(&policy_row);
        let mut att_model = attestation_to_model(&att_row);
        let mut ledger = load_or_init_ledger(&endowment, &policy_row, &att_row.period_id);

        let finalized = muabase_institutional::approve_yield_attestation_board(
            &mut ctx,
            &policy,
            &mut att_model,
            &mut ledger,
            &sender.to_string(),
        )
        .unwrap_or_else(|e| panic!("{e}"));

        att_row.approvals.push(sender);
        if finalized {
            persist_finalized_yield(
                &mut endowment,
                &policy_row,
                &mut att_row,
                &ctx,
                &att_model,
                &ledger,
            );
        } else {
            YieldAttestationTable::new().put(&att_row).unwrap();
        }
        finalized
    }

    /// Co-attests a pending yield statement as an accredited independent CPA witness
    /// (`creds` active `cpa_badge_domain`, `trust_score >= 8000`, `precision_score >= 8000`).
    #[action]
    pub fn attestYieldAsCpa(attestation_id: u64, domain_badge: String) -> bool {
        let witness = get_sender();
        let mut att_row = YieldAttestationTable::read()
            .get_index_pk()
            .get(&attestation_id)
            .expect("YieldAttestation DNE");
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&att_row.endowment_id)
            .expect("Endowment DNE");
        let policy_row = ShurutTranchePolicyTable::read()
            .get_index_pk()
            .get(&att_row.endowment_id)
            .expect("ShurutTranchePolicy DNE");

        let creds = CredentialsSvc::call();
        let has_badge = creds.hasDomainBadge(witness, domain_badge.clone());
        let trust_score = creds.trustScoreOf(witness);
        let precision_score = creds.precisionScoreOf(witness, domain_badge.clone());

        let mut ctx = endowment_to_context(&endowment);
        let policy = policy_to_model(&policy_row);
        let mut att_model = attestation_to_model(&att_row);
        let mut ledger = load_or_init_ledger(&endowment, &policy_row, &att_row.period_id);

        let finalized = muabase_institutional::attest_yield_as_cpa(
            &mut ctx,
            &policy,
            &mut att_model,
            &mut ledger,
            &witness.to_string(),
            &domain_badge,
            has_badge,
            trust_score,
            precision_score,
        )
        .unwrap_or_else(|e| panic!("{e}"));

        att_row.cpa_witness = Some(witness);
        persist_finalized_yield(
            &mut endowment,
            &policy_row,
            &mut att_row,
            &ctx,
            &att_model,
            &ledger,
        );
        finalized
    }

    /// Unlocks a *shurut*-capped quarterly bounty tranche into `evals` from `yield_balance`
    /// via `staged-tx` / multisig founder execution while keeping `corpus_principal` locked.
    #[action]
    pub fn unlockQuarterlyBountyTranche(
        endowment_id: u64,
        period_id: String,
        amount: u64,
        evidence_hash: Checksum256,
    ) -> Checksum256 {
        let sender = get_sender();
        let mut endowment = EndowmentTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("Endowment DNE");
        assert!(
            sender == endowment.founder,
            "unlockQuarterlyBountyTranche must be executed by the multisig/staged-tx endowment founder account"
        );
        let policy_row = ShurutTranchePolicyTable::read()
            .get_index_pk()
            .get(&endowment_id)
            .expect("ShurutTranchePolicy DNE");

        let mut ctx = endowment_to_context(&endowment);
        let policy = policy_to_model(&policy_row);
        let mut ledger = load_or_init_ledger(&endowment, &policy_row, &period_id);
        let entry_id = YieldSeqRow::next_attestation();

        let leaf_bytes = muabase_institutional::unlock_bounty_tranche(
            &mut ctx,
            &policy,
            &mut ledger,
            entry_id,
            amount,
            evidence_hash.0,
        )
        .unwrap_or_else(|e| panic!("{e}"));
        let leaf = Checksum256::from(leaf_bytes);

        endowment.yield_balance = ctx.yield_balance;
        endowment.total_disbursed = ctx.total_disbursed;
        EndowmentTable::new().put(&endowment).unwrap();
        QuarterlyTrancheTable::new()
            .put(&QuarterlyTrancheRow {
                endowment_id: ledger.endowment_id,
                period_id: ledger.period_id,
                period_cap_amount: ledger.period_cap_amount,
                yield_attested: ledger.yield_attested,
                bounty_budget_unlocked: ledger.bounty_budget_unlocked,
            })
            .unwrap();
        Wrapper::emit().history().bountyTrancheUnlocked(
            endowment_id,
            period_id,
            amount,
            policy_row.evals_pool_account,
            leaf.clone(),
        );
        leaf
    }

    #[event(history)]
    pub fn endowmentCreated(endowment_id: u64, founder: AccountNumber, corpus_principal: u64) {}

    #[event(history)]
    pub fn yieldRecorded(endowment_id: u64, amount: u64, source_ref: String) {}

    #[event(history)]
    pub fn disbursementSettled(
        proposal_id: u64,
        endowment_id: u64,
        recipient: AccountNumber,
        amount: u64,
        receipt_leaf_hash: Checksum256,
    ) {
    }

    #[event(history)]
    pub fn boardKeyRotated(
        endowment_id: u64,
        old_member: AccountNumber,
        new_member: AccountNumber,
        new_pubkey_spki_hash: Checksum256,
    ) {
    }

    #[event(history)]
    pub fn yieldAttested(
        attestation_id: u64,
        endowment_id: u64,
        period_id: String,
        net_yield: u64,
        receipt_leaf_hash: Checksum256,
    ) {
    }

    #[event(history)]
    pub fn bountyTrancheUnlocked(
        endowment_id: u64,
        period_id: String,
        tranche_amount: u64,
        evals_pool_account: AccountNumber,
        receipt_leaf_hash: Checksum256,
    ) {
    }

    struct Query;

    #[Object]
    impl Query {
        async fn endowment(&self, endowment_id: u64) -> Option<Endowment> {
            EndowmentTable::read().get_index_pk().get(&endowment_id)
        }

        async fn endowments(&self) -> Vec<Endowment> {
            EndowmentTable::read().get_index_pk().iter().collect()
        }

        async fn disbursement(&self, proposal_id: u64) -> Option<DisbursementProposal> {
            DisbursementTable::read().get_index_pk().get(&proposal_id)
        }

        async fn disbursements(&self, endowment_id: Option<u64>) -> Vec<DisbursementProposal> {
            DisbursementTable::read()
                .get_index_pk()
                .iter()
                .filter(|p| endowment_id.map_or(true, |id| p.endowment_id == id))
                .collect()
        }

        async fn key_recovery(&self, recovery_id: u64) -> Option<KeyRecoveryProposal> {
            KeyRecoveryTable::read().get_index_pk().get(&recovery_id)
        }

        async fn shurut_tranche_policy(
            &self,
            endowment_id: u64,
        ) -> Option<ShurutTranchePolicyRow> {
            ShurutTranchePolicyTable::read()
                .get_index_pk()
                .get(&endowment_id)
        }

        async fn yield_attestations(
            &self,
            endowment_id: Option<u64>,
        ) -> Vec<YieldAttestationRow> {
            YieldAttestationTable::read()
                .get_index_pk()
                .iter()
                .filter(|a| endowment_id.map_or(true, |id| a.endowment_id == id))
                .collect()
        }

        async fn quarterly_tranches(
            &self,
            endowment_id: Option<u64>,
        ) -> Vec<QuarterlyTrancheRow> {
            QuarterlyTrancheTable::read()
                .get_index_pk()
                .iter()
                .filter(|t| endowment_id.map_or(true, |id| t.endowment_id == id))
                .collect()
        }

        async fn aggregate_treasury(&self) -> AggregateTreasury {
            let mut agg = AggregateTreasury::default();
            for e in EndowmentTable::read().get_index_pk().iter() {
                agg.endowment_count = agg.endowment_count.saturating_add(1);
                agg.total_corpus_locked = agg.total_corpus_locked.saturating_add(e.corpus_principal);
                agg.total_yield_available = agg.total_yield_available.saturating_add(e.yield_balance);
                agg.total_disbursed = agg.total_disbursed.saturating_add(e.total_disbursed);
            }
            agg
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
