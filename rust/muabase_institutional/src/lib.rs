//! Shared institutional primitives reused across Muabase domain services:
//! - Cryptographic digests, hex codecs, and `dwal_merkle`-compatible leaf hashing (`codec`)
//! - Zero-PII commitment guards, ISO corridor validation, and overflow-safe commercial splits (`validation`)
//! - Double-entry append-only ledger conservation & audit receipt digests (`ledger`)
//! - Scholar/auditor `ReviewerAttestation` & deterministic compliance policy hooks (`compliance`)
//! - Pluggable 2-of-3 `TahkimPanel` dispute resolution (`tahkim`)
//! - Salted SHA-256 commitment + view-key selective-disclosure encrypted envelopes (`privacy`)

//! - Tenant-isolated 2-witness *Bayyinah* evidence attestation (`attestation`)
//! - Tenant-isolated *k*-of-*n* bounded triage (`triage`)
//! - Tenant-isolated Schulze Condorcet pairwise ranking over artifact digests (`condorcet`)

pub mod attestation;
pub mod codec;
pub mod compliance;
pub mod condorcet;
pub mod ledger;
pub mod privacy;
pub mod sponsorship;
pub mod tahkim;
pub mod triage;
pub mod validation;
pub mod views;
pub mod waqf_yield;
pub mod webauthn;

pub use attestation::{
    apply_evidence_witness, build_attestation_receipt, ensure_unique_subject_digest,
    propose_evidence_attestation, validate_bounty_payout_params, validate_witness_credentials,
    verify_evidence_quorum, AttestationReceipt, EvidenceAttestation,
    DEFAULT_MIN_WITNESS_PRECISION_BPS, DEFAULT_MIN_WITNESS_TRUST_BPS, MIN_EVIDENCE_WITNESS_QUORUM,
};
pub use codec::{
    dwal_merkle_leaf_hash, from_hex, from_hex_fixed, sha256_bytes, to_hex, DWAL_LEAF_DOMAIN_TAG,
    DWAL_VALUE_TAG_BYTES,
};
pub use compliance::{record_active_member_approval, CompliancePolicy, ReviewerAttestation};
pub use condorcet::{
    create_ranking_round, finalize_ranking_round, record_pairwise_ballot, PairwiseBallot,
    RankedCandidate, RankingReceipt, RankingRound,
};
pub use ledger::{JournalEntry, JournalLine};
pub use privacy::{
    compute_salted_commitment, SelectiveDisclosureEnvelope, ViewKeyGrant, PRIVACY_ENVELOPE_VERSION,
};
pub use sponsorship::{
    authorize_sponsored_usage, configure_sponsor_policy, SponsorAccountUsage, SponsorPolicy,
};
pub use tahkim::{TahkimPanel, TahkimRuling, TahkimVote};
pub use triage::{
    apply_triage_vote, build_triage_receipt, create_triage_case, TriageCase, TriageReceipt,
    TriageStatus, MIN_TRIAGE_QUORUM,
};
pub use validation::{
    compute_commercial_split, next_seq_id, parse_non_zero_digest_hex, validate_custodian_fee,
    validate_iso_country_code, validate_non_zero_digest, CommercialSplit, BPS_DENOMINATOR,
    CANONICAL_CHARITY_SINK, CANONICAL_PLATFORM_ACCOUNT, CANONICAL_TAKAFUL_ACCOUNT,
    DEFAULT_SAAS_FEE_BPS, DEFAULT_SHIELD_FEE_BPS, MIN_TANGIBLE_RATIO_BPS,
};
pub use views::{
    AccessError, ActionAbi, FieldAbi, ScalarType, ServiceAbiSchema, TableAbi, TableAccessGate,
    TableVisibility, ViewAbi, ViewContext, SERVICE_ABI_VERSION,
};
pub use waqf_yield::{
    approve_yield_attestation_board, attest_yield_as_cpa, compute_shurut_bps_cap,
    configure_shurut_tranche_policy, propose_yield_attestation, unlock_bounty_tranche,
    EndowmentContext, QuarterlyTrancheLedger, ShurutTranchePolicy, YieldAttestationState,
    DEFAULT_CPA_BADGE_DOMAIN, WAQF_TRANCHE_RECEIPT_PREFIX, WAQF_YIELD_RECEIPT_PREFIX,
};
pub use webauthn::{
    encode_base64url_no_pad, register_passkey_policy, validate_p256_spki,
    validate_webauthn_assertion, PasskeyRegistration, VerifiedWebAuthnEnvelope, WebAuthnAssertion,
    MIN_AUTH_DATA_LEN, P256_SPKI_DER_LEN, P256_SPKI_PREFIX, WEBAUTHN_FLAG_UP, WEBAUTHN_FLAG_UV,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn given_hex_and_digest_guards_when_validated_then_accepts_canonical_and_rejects_malformed_or_zero() {
        let digest = sha256_bytes(b"beneficiary-packet-1");
        let hex = to_hex(&digest);
        assert_eq!(parse_non_zero_digest_hex(&hex, "commitment").unwrap(), digest);
        assert_eq!(
            parse_non_zero_digest_hex(&format!("0x{hex}"), "commitment").unwrap(),
            digest
        );
        assert_eq!(
            parse_non_zero_digest_hex(&format!("0X{}", hex.to_uppercase()), "commitment").unwrap(),
            digest
        );

        assert!(validate_non_zero_digest(&[0u8; 32], "commitment").is_err());
        assert!(parse_non_zero_digest_hex(&"0".repeat(64), "commitment").is_err());
        assert!(parse_non_zero_digest_hex("0x123", "commitment").is_err());
        assert!(parse_non_zero_digest_hex("Amina Qirimli", "commitment").is_err());

        assert!(validate_iso_country_code("TR", "corridor").is_ok());
        assert!(validate_iso_country_code("tr", "corridor").is_err());
        assert!(validate_iso_country_code("TUR", "corridor").is_err());
        assert!(validate_iso_country_code("T1", "corridor").is_err());

        assert!(validate_custodian_fee(0, 0).is_ok());
        assert!(validate_custodian_fee(150, 42).is_ok());
        assert!(validate_custodian_fee(150, 0).is_err());

        assert_eq!(next_seq_id(0).unwrap(), 1);
        assert!(next_seq_id(u64::MAX).is_err());
    }

    #[test]
    fn given_commercial_gross_amount_when_split_computed_then_conserves_exact_total_without_u64_overflow() {
        let split = compute_commercial_split(1_001, 300, 400, 0).unwrap();
        assert_eq!(split.saas_amount, 30);
        assert_eq!(split.shield_amount, 40);
        assert_eq!(split.custodian_amount, 0);
        assert_eq!(split.net_owner_amount, 931);
        assert_eq!(
            split.net_owner_amount + split.shield_amount + split.saas_amount + split.custodian_amount,
            1_001
        );

        // Overflow-safe even at u64::MAX
        let huge = compute_commercial_split(u64::MAX, 300, 400, 100).unwrap();
        assert_eq!(
            (huge.net_owner_amount as u128)
                + (huge.shield_amount as u128)
                + (huge.saas_amount as u128)
                + (huge.custodian_amount as u128),
            u64::MAX as u128
        );

        assert!(compute_commercial_split(0, 300, 400, 0).is_err());
        assert!(compute_commercial_split(10_000, 5_000, 5_000, 0).is_err());
    }

    #[test]
    fn given_double_entry_journal_when_balanced_then_conserves_and_emits_dwal_receipt_hash() {
        let entry = JournalEntry::transfer(
            7,
            "zakat_fuqara",
            "corridor-pool",
            "bridge-tr",
            100_000,
            [0x11; 32],
        )
        .unwrap();
        assert!(entry.validate_balanced().is_ok());
        let h1 = entry.receipt_leaf_hash("receipt/corridor").unwrap();
        let h2 = entry.receipt_leaf_hash("receipt/corridor").unwrap();
        assert_eq!(h1, h2);
        assert_ne!(h1, [0u8; 32]);

        // Fan-out omits zero legs and rejects zero commitment or overflow
        let fan = JournalEntry::fan_out(
            9,
            "corridor:TR",
            "donor:ali",
            &[("bridge:0x1".into(), 100_000), ("ops:0x2".into(), 0)],
            [0x22; 32],
        )
        .unwrap();
        assert_eq!(fan.lines.len(), 2);
        assert!(JournalEntry::transfer(10, "x", "a", "b", 100, [0u8; 32]).is_err());
        assert!(JournalEntry::transfer(11, "x", "a", "b", u64::MAX, [0x11; 32]).is_err());

        let unbalanced = JournalEntry {
            entry_id: 8,
            category: "zakat_fuqara".into(),
            lines: vec![
                JournalLine { account: "corridor-pool".into(), delta: -100_000 },
                JournalLine { account: "bridge-tr".into(), delta: 99_000 },
            ],
            commitment_hash: [0x11; 32],
        };
        assert!(unbalanced.validate_balanced().is_err());
    }

    #[test]
    fn given_compliance_policy_and_scholar_attestation_when_enforced_then_violations_fail_deterministically() {
        let tpl = sha256_bytes(b"istisna-milestone-v1");
        let att = ReviewerAttestation {
            reviewer_account: "shariah-brd".into(),
            template_hash: tpl,
            certificate_hash: sha256_bytes(b"aaoifi-cert-2026"),
            standard_ref: "AAOIFI-11".into(),
            revoked: false,
        };
        assert!(att.validate_active(&tpl).is_ok());
        assert!(att.validate_active(&[0xaa; 32]).is_err());

        let mut revoked_att = att.clone();
        revoked_att.revoked = true;
        assert!(revoked_att.validate_active(&tpl).is_err());

        let mut empty_ref_att = att;
        empty_ref_att.standard_ref = "   ".into();
        assert!(empty_ref_att.validate_active(&tpl).is_err());

        let policy = CompliancePolicy {
            max_single_disbursement: 500_000,
            allowed_categories: vec!["scholarship".into(), "utility".into()],
            allowlist_recipients: vec!["masjid-ops".into()],
            require_zero_fee_tamlik: true,
        };
        assert!(policy.validate_disbursement("masjid-ops", "scholarship", 250_000, 0).is_ok());
        assert!(policy.validate_disbursement("masjid-ops", "scholarship", 250_000, 1).is_err());
        assert!(policy.validate_disbursement("masjid-ops", "unapproved", 10_000, 0).is_err());
        assert!(policy.validate_disbursement("masjid-ops", "utility", 600_000, 0).is_err());
        assert!(policy.validate_disbursement("outsider", "utility", 10_000, 0).is_err());

        // Active-board quorum counting ignores rotated-out and excluded seats
        let board = vec!["chair", "treas2", "trustee"];
        let mut approvals = vec!["treas_rotated"];
        assert!(record_active_member_approval(&board, &mut approvals, "outsider", None, 2).is_err());
        assert!(record_active_member_approval(&board, &mut approvals, "chair", Some(&"chair"), 2).is_err());
        assert!(!record_active_member_approval(&board, &mut approvals, "chair", None, 2).unwrap());
        assert!(record_active_member_approval(&board, &mut approvals, "chair", None, 2).is_err());
        assert!(record_active_member_approval(&board, &mut approvals, "treas2", None, 2).unwrap());
    }

    #[test]
    fn given_tahkim_panel_when_two_of_three_agree_then_ruling_resolves_and_rejects_overflow_or_post_quorum_votes() {
        assert!(TahkimPanel::new(["arb1".into(), "arb1".into(), "arb3".into()]).is_err());

        let mut panel = TahkimPanel::new(["arb1".into(), "arb2".into(), "arb3".into()]).unwrap();
        // Overflowing split must fail even when total_escrow == u64::MAX
        let overflowing_split = TahkimRuling::Split {
            funder_amount: u64::MAX,
            counterparty_amount: 1,
        };
        assert!(panel.cast_vote("arb1", overflowing_split, u64::MAX).is_err());

        let split = TahkimRuling::Split {
            funder_amount: 40_000,
            counterparty_amount: 60_000,
        };
        assert_eq!(panel.cast_vote("arb1", split.clone(), 100_000).unwrap(), None);
        assert!(panel.cast_vote("arb1", split.clone(), 100_000).is_err());
        assert!(panel.cast_vote("outsider", split.clone(), 100_000).is_err());
        assert_eq!(
            panel.cast_vote("arb2", split.clone(), 100_000).unwrap(),
            Some(split.clone())
        );
        // Post-quorum third vote must be rejected
        assert!(panel.cast_vote("arb3", split, 100_000).is_err());
    }

    #[test]
    fn given_selective_disclosure_envelope_when_opened_with_view_key_then_pii_matches_commitment_and_tampering_fails() {
        let pii = br#"{"beneficiary":"Amina Q.","iban":"TR0012345"}"#;
        let salt = [0x42u8; 32];
        let content_key = [0x77u8; 32];
        let nonce = [0x99u8; 16];
        let auditor_secret = [0x12u8; 32];
        let wrong_secret = [0x34u8; 32];

        let env = SelectiveDisclosureEnvelope::seal(
            pii,
            &salt,
            &content_key,
            &nonce,
            &[("auditor-1", auditor_secret)],
        );
        let serialized = serde_json::to_string(&env).unwrap();
        assert!(!serialized.contains("Amina"));
        assert!(!serialized.contains("TR0012345"));

        let opened = env.open_for_viewer("auditor-1", &auditor_secret).unwrap();
        assert_eq!(opened, pii);

        assert!(env.open_for_viewer("auditor-1", &wrong_secret).is_err());
        assert!(env.open_for_viewer("random-user", &auditor_secret).is_err());

        let mut tampered_ct = env.clone();
        tampered_ct.ciphertext_hex.replace_range(0..2, "ff");
        assert!(tampered_ct.open_for_viewer("auditor-1", &auditor_secret).is_err());

        let mut bad_ver = env;
        bad_ver.version = "muabase.privacy.v99".into();
        assert!(bad_ver.open_for_viewer("auditor-1", &auditor_secret).is_err());
    }

    #[test]
    fn given_triage_case_when_voted_by_independent_peers_then_clamps_to_min_and_emits_receipt() {
        // Rejects quorum < 2, empty evidence, zero digest, or zero cap
        assert!(create_triage_case(1, "rental-app", "alice", vec!["bob".into()], vec![[0x11; 32]], 50_000, 1).is_err());
        assert!(create_triage_case(1, "rental-app", "alice", vec!["bob".into()], vec![], 50_000, 2).is_err());
        assert!(create_triage_case(1, "rental-app", "alice", vec!["bob".into()], vec![[0u8; 32]], 50_000, 2).is_err());
        assert!(create_triage_case(1, "rental-app", "alice", vec!["bob".into()], vec![[0x11; 32]], 0, 2).is_err());

        let case = create_triage_case(
            7,
            "rental-app",
            "alice",
            vec!["bob".into()],
            vec![[0x11; 32], [0x22; 32]],
            50_000,
            2,
        )
        .unwrap();

        // Conflict recusal: proposer & counterparty cannot vote
        assert!(apply_triage_vote(case.clone(), "alice", true, 40_000).is_err());
        assert!(apply_triage_vote(case.clone(), "bob", false, 0).is_err());
        // Cap bound enforced
        assert!(apply_triage_vote(case.clone(), "peer1", true, 50_001).is_err());
        assert!(apply_triage_vote(case.clone(), "peer1", true, 0).is_err());

        let (c1, r1) = apply_triage_vote(case, "peer1", true, 45_000).unwrap();
        assert_eq!(c1.status, TriageStatus::Pending);
        assert!(r1.is_none());
        // Double-vote rejected
        assert!(apply_triage_vote(c1.clone(), "peer1", true, 40_000).is_err());

        let (c2, r2) = apply_triage_vote(c1, "peer2", true, 40_000).unwrap();
        assert_eq!(c2.status, TriageStatus::Approved);
        assert_eq!(c2.approved_amount, 40_000);
        let receipt = r2.expect("finalizing vote emits TriageReceipt");
        assert!(receipt.approved);
        assert_eq!(receipt.namespace, "rental-app");
        assert_eq!(receipt.approved_amount, 40_000);
        assert_ne!(receipt.receipt_hash, [0u8; 32]);
        // Post-finalization vote rejected
        assert!(apply_triage_vote(c2, "peer3", true, 30_000).is_err());
    }

    #[test]
    fn given_evidence_attestation_when_two_qualified_witnesses_attest_then_quorum_receipt_passes() {
        let digest = sha256_bytes(b"halal-batch-409");
        assert!(propose_evidence_attestation(
            1,
            "halal-trace",
            "producer",
            digest,
            None,
            Some("food-auditor".into()),
            8000,
            8000,
            1,
            vec![],
        )
        .is_err());

        let att = propose_evidence_attestation(
            1,
            "halal-trace",
            "producer",
            digest,
            Some(sha256_bytes(b"batch-schema-v1")),
            Some("food-auditor".into()),
            8000,
            8000,
            2,
            vec!["distributor".into()],
        )
        .unwrap();

        // Recusal, wrong badge, low trust, and wrong digest all fail
        assert!(apply_evidence_witness(att.clone(), "producer", &digest, "food-auditor", true, 9000, 9000).is_err());
        assert!(apply_evidence_witness(att.clone(), "distributor", &digest, "food-auditor", true, 9000, 9000).is_err());
        assert!(apply_evidence_witness(att.clone(), "aud1", &digest, "wrong-badge", true, 9000, 9000).is_err());
        assert!(apply_evidence_witness(att.clone(), "aud1", &digest, "food-auditor", true, 7500, 9000).is_err());
        assert!(apply_evidence_witness(att.clone(), "aud1", &[0x99; 32], "food-auditor", true, 9000, 9000).is_err());

        let (a1, r1) = apply_evidence_witness(att, "aud1", &digest, "food-auditor", true, 9200, 8800).unwrap();
        assert!(r1.is_none());
        assert!(verify_evidence_quorum(&a1, "halal-trace", &digest).is_err());

        let (a2, r2) = apply_evidence_witness(a1, "aud2", &digest, "food-auditor", true, 8500, 8100).unwrap();
        let receipt = r2.expect("second witness satisfies quorum and emits receipt");
        assert_eq!(receipt.namespace, "halal-trace");
        assert_ne!(receipt.receipt_hash, [0u8; 32]);
        assert!(verify_evidence_quorum(&a2, "halal-trace", &digest).is_ok());
        // Cross-namespace verification rejected
        assert!(verify_evidence_quorum(&a2, "other-app", &digest).is_err());
        // Replay of duplicate (namespace, subject_digest) rejected
        assert!(ensure_unique_subject_digest(false, "halal-trace").is_ok());
        assert!(ensure_unique_subject_digest(true, "halal-trace").is_err());

        // Quorum-gated bounty payout validation rejects zero amount, zero digest, empty vault, or replay
        assert!(validate_bounty_payout_params(7, "evm_safe", "0xsafe", 250_000, &digest, false).is_ok());
        assert!(validate_bounty_payout_params(7, "evm_safe", "0xsafe", 250_000, &digest, true).is_err());
        assert!(validate_bounty_payout_params(0, "evm_safe", "0xsafe", 250_000, &digest, false).is_err());
        assert!(validate_bounty_payout_params(7, "evm_safe", "   ", 250_000, &digest, false).is_err());
        assert!(validate_bounty_payout_params(7, "evm_safe", "0xsafe", 0, &digest, false).is_err());
        assert!(validate_bounty_payout_params(7, "evm_safe", "0xsafe", 250_000, &[0u8; 32], false).is_err());
        // Direct validate_witness_credentials checks (covering staged-tx require_active_badge_always)
        assert!(validate_witness_credentials(None, "master_appraiser", false, false, 9000, 8000, 9000, 8000).is_ok());
        assert_eq!(
            validate_witness_credentials(None, "master_appraiser", false, true, 9000, 8000, 9000, 8000).unwrap_err(),
            "Witness does not hold an active domain badge: master_appraiser"
        );
        assert_eq!(
            validate_witness_credentials(Some("master_appraiser"), "wrong", true, true, 9000, 8000, 9000, 8000).unwrap_err(),
            "Witness must attest with the required domain badge: master_appraiser"
        );
        assert_eq!(
            validate_witness_credentials(None, "master_appraiser", true, true, 7999, 8000, 9000, 8000).unwrap_err(),
            "Witness trust_score 7999 is below the required 8000"
        );
        assert_eq!(
            validate_witness_credentials(Some("master_appraiser"), "master_appraiser", true, true, 9500, 8000, 7999, 8000).unwrap_err(),
            "Witness precision_score 7999 is below the required 8000"
        );
    }

    #[test]
    fn given_condorcet_ranking_round_when_ballots_recorded_then_schulze_resolves_deterministic_receipt() {
        let a = sha256_bytes(b"proposal-a");
        let b = sha256_bytes(b"proposal-b");
        let c = sha256_bytes(b"proposal-c");

        // Rejects <2 candidates or duplicate candidates
        assert!(create_ranking_round(1, "grants", "board", vec![a], vec![], None, 7000).is_err());
        assert!(create_ranking_round(1, "grants", "board", vec![a, a], vec![], None, 7000).is_err());

        let round = create_ranking_round(
            1,
            "grants",
            "board",
            vec![a, b, c],
            vec!["applicant".into()],
            Some("grant-reviewer".into()),
            7000,
        )
        .unwrap();

        // Recusal and self-comparison fail
        assert!(record_pairwise_ballot(round.clone(), "applicant", a, b, None).is_err());
        assert!(record_pairwise_ballot(round.clone(), "v1", a, a, None).is_err());

        // Strong Condorcet winner A beats B (3-0) and C (2-1); B beats C (2-1)
        let mut r = record_pairwise_ballot(round, "v1", a, b, None).unwrap();
        // Duplicate voter pair fails even in reverse order
        assert!(record_pairwise_ballot(r.clone(), "v1", b, a, None).is_err());
        r = record_pairwise_ballot(r, "v2", a, b, None).unwrap();
        r = record_pairwise_ballot(r, "v3", a, b, None).unwrap();
        r = record_pairwise_ballot(r, "v1", a, c, None).unwrap();
        r = record_pairwise_ballot(r, "v2", a, c, None).unwrap();
        r = record_pairwise_ballot(r, "v3", c, a, None).unwrap();
        r = record_pairwise_ballot(r, "v1", b, c, None).unwrap();
        r = record_pairwise_ballot(r, "v2", b, c, None).unwrap();
        r = record_pairwise_ballot(r, "v3", c, b, None).unwrap();

        let (finalized, receipt) = finalize_ranking_round(r).unwrap();
        assert!(finalized.finalized);
        assert_eq!(receipt.namespace, "grants");
        assert_eq!(receipt.total_ballots, 9);
        assert_eq!(receipt.rankings[0].candidate_digest, a);
        assert_eq!(receipt.rankings[0].rank, 1);
        assert_eq!(receipt.rankings[1].candidate_digest, b);
        assert_eq!(receipt.rankings[1].rank, 2);
        assert_eq!(receipt.rankings[2].candidate_digest, c);
        assert_eq!(receipt.rankings[2].rank, 3);
        assert_ne!(receipt.receipt_hash, [0u8; 32]);
    }

    #[test]
    fn given_webauthn_passkey_when_verifying_assertion_then_enforces_challenge_rpid_scope_and_sign_count() {
        let mut spki = P256_SPKI_PREFIX.to_vec();
        spki.push(0x04);
        spki.extend_from_slice(&[0xab; 64]);
        let cred_hash = sha256_bytes(b"cred-passkey-1");
        let rp_hash = sha256_bytes(b"waqf.muabase.org");
        let tx_hash = sha256_bytes(b"staged-tx-propose-42");

        // Self-recovery, bad SPKI, or empty scope rejected
        assert!(register_passkey_policy("alice", cred_hash, rp_hash, spki.clone(), vec!["staged-tx".into()], "alice", false).is_err());
        assert!(register_passkey_policy("alice", cred_hash, rp_hash, vec![0u8; 10], vec!["staged-tx".into()], "board", false).is_err());
        assert!(register_passkey_policy("alice", cred_hash, rp_hash, spki.clone(), vec![], "board", false).is_err());

        let mut reg = register_passkey_policy(
            "alice",
            cred_hash,
            rp_hash,
            spki,
            vec!["staged-tx".into(), "evals".into()],
            "board-recover",
            false,
        )
        .unwrap();

        let build_assertion = |rp: [u8; 32], flags: u8, sign_count: u32, challenge_bytes: &[u8; 32], origin: &str| {
            let mut auth_data = Vec::with_capacity(37);
            auth_data.extend_from_slice(&rp);
            auth_data.push(flags);
            auth_data.extend_from_slice(&sign_count.to_be_bytes());
            let client_data_json = format!(
                r#"{{"type":"webauthn.get","challenge":"{}","origin":"{}"}}"#,
                encode_base64url_no_pad(challenge_bytes),
                origin
            )
            .into_bytes();
            WebAuthnAssertion {
                credential_id_hash: cred_hash,
                authenticator_data: auth_data,
                client_data_json,
            }
        };

        // Synced passkey (signCount 0 -> 0) succeeds for allowed service
        let synced = build_assertion(rp_hash, WEBAUTHN_FLAG_UP | WEBAUTHN_FLAG_UV, 0, &tx_hash, "https://waqf.muabase.org");
        let v0 = validate_webauthn_assertion(&reg, &synced, "staged-tx", &tx_hash, Some("https://waqf.muabase.org")).unwrap();
        assert_eq!(v0.new_sign_count, 0);
        assert!(v0.user_verified);
        assert_ne!(v0.signed_digest, [0u8; 32]);

        // Hardware authenticator monotonic bump (0 -> 5) succeeds, then rollback (5 -> 5) reverts
        let hw1 = build_assertion(rp_hash, WEBAUTHN_FLAG_UP, 5, &tx_hash, "https://waqf.muabase.org");
        let v1 = validate_webauthn_assertion(&reg, &hw1, "evals", &tx_hash, None).unwrap();
        reg.sign_count = v1.new_sign_count;
        assert!(validate_webauthn_assertion(&reg, &hw1, "evals", &tx_hash, None).is_err());

        // Disallowed service, wrong rpIdHash, wrong challenge, missing UP flag, wrong origin all revert
        let hw2 = build_assertion(rp_hash, WEBAUTHN_FLAG_UP, 6, &tx_hash, "https://waqf.muabase.org");
        assert!(validate_webauthn_assertion(&reg, &hw2, "tokens", &tx_hash, None).is_err());
        assert!(validate_webauthn_assertion(&reg, &hw2, "staged-tx", &tx_hash, Some("https://evil.example")).is_err());
        let bad_rp = build_assertion([0x99; 32], WEBAUTHN_FLAG_UP, 6, &tx_hash, "https://waqf.muabase.org");
        assert!(validate_webauthn_assertion(&reg, &bad_rp, "staged-tx", &tx_hash, None).is_err());
        let bad_up = build_assertion(rp_hash, 0x00, 6, &tx_hash, "https://waqf.muabase.org");
        assert!(validate_webauthn_assertion(&reg, &bad_up, "staged-tx", &tx_hash, None).is_err());
        let bad_chal = build_assertion(rp_hash, WEBAUTHN_FLAG_UP, 6, &[0x77; 32], "https://waqf.muabase.org");
        assert!(validate_webauthn_assertion(&reg, &bad_chal, "staged-tx", &tx_hash, None).is_err());
    }

    #[test]
    fn given_sponsor_policy_when_enforcing_quotas_then_allows_badged_or_voucher_members_and_blocks_sybil_drain() {
        // Open anonymous faucet (neither badge nor voucher) rejected
        assert!(configure_sponsor_policy(
            "waqf",
            None,
            false,
            vec!["staged-tx::attestEvidence".into()],
            5,
            1_000_000,
            16_384,
            3600,
            5_000_000,
            20_000_000,
        )
        .is_err());

        let policy = configure_sponsor_policy(
            "waqf",
            Some("contributor".into()),
            true,
            vec![
                "staged-tx::proposeEvidenceAttestation".into(),
                "evals::recordPairwiseVote".into(),
            ],
            2,
            1_000_000,
            8_192,
            3_600,
            2_500_000,
            3_000_000,
        )
        .unwrap();

        // Unbadged account without voucher rejected
        assert!(authorize_sponsored_usage(
            policy.clone(),
            None,
            "sybil",
            "evals::recordPairwiseVote",
            false,
            false,
            400_000,
            1024,
            7_200,
        )
        .is_err());

        // Disallowed action rejected even with badge
        assert!(authorize_sponsored_usage(
            policy.clone(),
            None,
            "alice",
            "tokens::credit",
            true,
            false,
            400_000,
            1024,
            7_200,
        )
        .is_err());

        // Walk-up voucher user succeeds within caps, hits per-account tx cap on 3rd tx, then resets on next epoch
        let (p1, u1) = authorize_sponsored_usage(
            policy,
            None,
            "newcomer",
            "evals::recordPairwiseVote",
            false,
            true,
            400_000,
            4_096,
            7_200,
        )
        .unwrap();
        let (p2, u2) = authorize_sponsored_usage(
            p1,
            Some(u1),
            "newcomer",
            "evals::recordPairwiseVote",
            false,
            true,
            400_000,
            4_096,
            7_250,
        )
        .unwrap();
        assert_eq!(u2.tx_count_in_epoch, 2);
        // 3rd tx in same epoch blocked by max_tx_per_epoch == 2
        assert!(authorize_sponsored_usage(
            p2.clone(),
            Some(u2.clone()),
            "newcomer",
            "evals::recordPairwiseVote",
            false,
            true,
            100_000,
            0,
            7_300,
        )
        .is_err());
        // Storage cap blocks extra byte allocation even on next epoch
        assert!(authorize_sponsored_usage(
            p2.clone(),
            Some(u2.clone()),
            "newcomer",
            "evals::recordPairwiseVote",
            false,
            true,
            400_000,
            1,
            10_800,
        )
        .is_err());
        // Next epoch resets tx/CPU counter when storage delta is 0
        let (p3, u3) = authorize_sponsored_usage(
            p2,
            Some(u2),
            "newcomer",
            "evals::recordPairwiseVote",
            false,
            true,
            900_000,
            0,
            10_800,
        )
        .unwrap();
        assert_eq!(u3.tx_count_in_epoch, 1);
        assert_eq!(p3.total_spent_cpu_ns, 1_700_000);

        // Lifetime sponsor budget ceiling protects against multi-account Sybil drain
        let (p4, _) = authorize_sponsored_usage(
            p3,
            None,
            "member2",
            "staged-tx::proposeEvidenceAttestation",
            true,
            false,
            1_000_000,
            1024,
            10_800,
        )
        .unwrap();
        assert!(authorize_sponsored_usage(
            p4,
            None,
            "member3",
            "staged-tx::proposeEvidenceAttestation",
            true,
            false,
            500_000,
            1024,
            10_800,
        )
        .is_err());
    }

    #[test]
    fn given_waqf_yield_attestation_when_quorum_or_cpa_approves_then_enforces_conservation_caps_and_principal_lock() {
        let mut endowment = EndowmentContext {
            endowment_id: 1,
            corpus_principal: 10_000_000, // $100,000.00 in cents
            yield_balance: 0,
            total_disbursed: 0,
            allowed_categories: vec!["bounties".into(), "scholarship".into()],
            board_members: vec!["chair".into(), "treas".into(), "trustee".into()],
            quorum_threshold: 2,
            principal_locked: true,
        };

        // Category outside shurut rejected; auto_unlock without allow_cpa rejected
        assert!(configure_shurut_tranche_policy(
            &endowment,
            200,
            500,
            "luxury",
            "evals",
            None,
            false,
            false,
        )
        .is_err());
        assert!(configure_shurut_tranche_policy(
            &endowment,
            200,
            500,
            "bounties",
            "evals",
            None,
            false,
            true,
        )
        .is_err());

        // 2% quarterly shurut cap ($2,000), 5% max period yield anti-inflation ceiling ($5,000),
        // opt-in CPA co-attestation with trustee-only spend unlock (auto_unlock_on_cpa_attest = false)
        let policy = configure_shurut_tranche_policy(
            &endowment,
            200,
            500,
            "bounties",
            "evals",
            None,
            true,
            false,
        )
        .unwrap();

        let stmt = sha256_bytes(b"sukuk-statement-2026-Q4");

        // Conservation mismatch (gross != net + expenses) & yield inflation (> 5%) rejected
        assert!(propose_yield_attestation(1, &endowment, &policy, "treas", "2026-Q4", stmt, 300_000, 10_000, 280_000, true, false, None, 0).is_err());
        assert!(propose_yield_attestation(1, &endowment, &policy, "treas", "2026-Q4", stmt, 600_000, 0, 600_000, true, false, None, 0).is_err());
        // Duplicate period without restatement rejected
        assert!(propose_yield_attestation(1, &endowment, &policy, "treas", "2026-Q4", stmt, 300_000, 20_000, 280_000, true, true, None, 1).is_err());

        // Path A: 2-of-3 board quorum credits $2,800 net yield and auto-unlocks $2,000 capped tranche
        let mut att1 = propose_yield_attestation(
            1,
            &endowment,
            &policy,
            "treas",
            "2026-Q4",
            stmt,
            300_000,
            20_000,
            280_000,
            true,
            false,
            None,
            0,
        )
        .unwrap();
        let cap_q4 = compute_shurut_bps_cap(endowment.corpus_principal, policy.quarterly_cap_bps).unwrap();
        assert_eq!(cap_q4, 200_000);
        let mut ledger_q4 = QuarterlyTrancheLedger::new(1, "2026-Q4", cap_q4);

        // Duplicate board vote rejected
        assert!(approve_yield_attestation_board(&mut endowment, &policy, &mut att1, &mut ledger_q4, "treas").is_err());
        assert!(approve_yield_attestation_board(&mut endowment, &policy, &mut att1, &mut ledger_q4, "chair").unwrap());
        assert!(att1.finalized);
        assert_eq!(endowment.corpus_principal, 10_000_000); // Principal untouched!
        assert_eq!(att1.tranche_unlocked, 200_000);         // Clamped strictly to quarterly shurut cap!
        assert_eq!(endowment.yield_balance, 80_000);        // $800 remaining yield
        assert_eq!(ledger_q4.remaining_cap(), 0);
        assert!(att1.yield_receipt_hash.is_some());
        assert!(att1.tranche_receipt_hash.is_some());

        // Split-draw attempt in same quarter rejected because cumulative cap is exhausted
        assert!(unlock_bounty_tranche(&mut endowment, &policy, &mut ledger_q4, 99, 1_000, stmt).is_err());

        // Path B: Q1 2027 CPA co-attestation credits yield WITHOUT auto-unlocking spend
        let stmt_q1 = sha256_bytes(b"sukuk-statement-2027-Q1");
        let mut att2 = propose_yield_attestation(
            2,
            &endowment,
            &policy,
            "treas",
            "2027-Q1",
            stmt_q1,
            150_000,
            0,
            150_000,
            true,
            false,
            None,
            0,
        )
        .unwrap();
        let mut ledger_q1 = QuarterlyTrancheLedger::new(1, "2027-Q1", cap_q4);

        // Board member cannot pose as independent CPA; low trust_score CPA rejected
        assert!(attest_yield_as_cpa(&mut endowment, &policy, &mut att2, &mut ledger_q1, "chair", "cpa-auditor", true, 9000, 9000).is_err());
        assert!(attest_yield_as_cpa(&mut endowment, &policy, &mut att2, &mut ledger_q1, "cpa-firm", "cpa-auditor", true, 7500, 9000).is_err());
        assert!(attest_yield_as_cpa(&mut endowment, &policy, &mut att2, &mut ledger_q1, "cpa-firm", "cpa-auditor", true, 9200, 8800).unwrap());
        assert!(att2.finalized);
        assert_eq!(att2.tranche_unlocked, 0);          // Board sovereignty preserved
        assert_eq!(endowment.yield_balance, 230_000);  // $800 carry + $1,500 Q1 yield

        // Restated period requires unanimous 3-of-3 board approval (2 approvals not enough)
        let stmt_restated = sha256_bytes(b"sukuk-statement-2026-Q4-amended");
        let mut att3 = propose_yield_attestation(
            3,
            &endowment,
            &policy,
            "treas",
            "2026-Q4",
            stmt_restated,
            10_000,
            0,
            10_000,
            false,
            true,
            Some(1),
            1,
        )
        .unwrap();
        assert_eq!(att3.revision, 2);
        assert!(!approve_yield_attestation_board(&mut endowment, &policy, &mut att3, &mut ledger_q4, "chair").unwrap());
        assert!(approve_yield_attestation_board(&mut endowment, &policy, &mut att3, &mut ledger_q4, "trustee").unwrap());
        assert_eq!(endowment.corpus_principal, 10_000_000);
    }
}
