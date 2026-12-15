mod tables;

pub const CRED_SYS: psibase::AccountNumber = psibase::account!("cred-sys");

#[psibase::service(name = "creds", tables = "tables::tables")]
pub mod service {
    use crate::tables::tables::*;
    use crate::CRED_SYS;
    use psibase::services::{
        tokens::{Quantity, Wrapper as Tokens},
        transact::{ServiceMethod, Wrapper as Transact},
        virtual_server::Wrapper as VirtualServer,
    };
    use psibase::*;

    const VSERVER: AccountNumber = VirtualServer::SERVICE;

    /// Initial `precision_score` (Dabt, in bps) assigned when a domain badge is first issued.
    pub const DEFAULT_INITIAL_PRECISION_SCORE: u32 = 8500;

    #[action]
    fn init() {
        InitRow::init();
    }

    #[pre_action(exclude(init))]
    fn check_init() {
        let table = InitTable::read();
        assert!(
            table.get_index_pk().get(&()).is_some(),
            "service not inited",
        );
    }

    #[action]
    #[allow(non_snake_case)]
    fn canAuthUserSys(user: AccountNumber) {
        assert_eq!(
            user, CRED_SYS,
            "only {CRED_SYS} can use credentials as an auth service",
        );
    }

    fn now() -> TimePointSec {
        let native = KvHandle::new(psibase::DbId::Native, &[], KvMode::Read);
        let status = kv_get::<psibase::StatusRow, _>(&native, &psibase::status_key())
            .unwrap()
            .unwrap();

        status.current.time.seconds()
    }

    #[action]
    #[allow(non_snake_case)]
    fn checkAuthSys(
        flags: u32,
        sender: AccountNumber,
        action: ServiceMethod,
        claims: Vec<Claim>,
    ) -> bool {
        use psibase::services::transact::auth_interface::*;

        assert_eq!(sender, CRED_SYS, "sender must be {}", CRED_SYS);

        assert_eq!(claims.len(), 1, "Must be exactly one claim");
        let claim = &claims[0];

        let credential = CredentialTable::read()
            .get_index_by_pkh()
            .get(&psibase::sha256(&claim.rawData))
            .expect("Claim uses an invalid credential");

        // FIRST_AUTH_FLAG is set when this check is running for the top-level action and
        // we are NOT executing speculatively.
        if (flags & FIRST_AUTH_FLAG) != 0
            && VirtualServer::call().is_billing_enabled()
            && get_sender() == psibase::services::transact::SERVICE
        {
            VirtualServer::call_as(CRED_SYS).bill_to_sub(credential.id.to_string());
        }

        assert_eq!(
            claim.service,
            psibase::services::verify_sig::SERVICE,
            "Claim must use verify-sig",
        );

        assert_eq!(
            action.service, credential.issuer,
            "Can only call actions on the credential issuer service",
        );
        assert!(
            credential.allowed_actions.contains(&action.method),
            "Action {} not allowed using this credential",
            action.method
        );

        assert!(
            credential.expiry_date.is_none() || credential.expiry_date.unwrap() > now(),
            "Credential expired",
        );
        true
    }

    #[action]
    #[allow(non_snake_case)]
    fn getDlgsSys(_sender: AccountNumber) -> Vec<AccountNumber> {
        Vec::new()
    }

    #[action]
    #[allow(non_snake_case)]
    fn isAuthSys(_sender: AccountNumber, _authorizers: Vec<AccountNumber>) -> bool {
        abort_message("isAuthSys not supported");
    }

    #[action]
    #[allow(non_snake_case)]
    fn isRejectSys(_sender: AccountNumber, _rejecters: Vec<AccountNumber>) -> bool {
        abort_message("isRejectSys not supported");
    }

    /// Issues a credential
    ///
    /// Parameters:
    /// - `pubkey_fingerprint`: The fingerprint of the credential public key
    /// - `expires`: The number of seconds until the credential expires
    /// - `allowed_actions`: The actions that the credential is allowed to call on the issuer service
    ///
    /// This action is meant to be called inline by another service.
    /// The caller service is the credential issuer.
    ///
    /// A transaction sent from the CREDENTIAL_SENDER account must include a proof for a claim
    /// that matches the specified public key.
    #[action]
    fn issue(
        pubkey_fingerprint: Checksum256,
        expires: Option<u32>,
        allowed_actions: Vec<MethodNumber>,
    ) -> u32 {
        Credential::add(pubkey_fingerprint, expires, allowed_actions)
    }

    /// Notifies the credentials service that tokens have been credited to a credential
    ///
    /// This notification must be called after crediting the credential's service, or else
    /// the credited tokens will not be aplied to a particular credential.
    #[action]
    fn resource(id: u32, amount: Quantity) {
        let credential = CredentialTable::read()
            .get_index_pk()
            .get(&id)
            .expect("Credential not found");

        assert_eq!(
            credential.issuer,
            get_sender(),
            "Only the issuer can credit this credential",
        );
        let sys = Tokens::call()
            .getSysToken()
            .expect("System token not found")
            .id;

        Tokens::call().debit(sys, get_sender(), amount, "".into());
        Tokens::call().credit(sys, CRED_SYS, amount, "".into());
        Tokens::call_as(CRED_SYS).debit(sys, SERVICE, amount, "".into());
        Tokens::call_as(CRED_SYS).credit(sys, VSERVER, amount, "".into());
        VirtualServer::call_as(CRED_SYS).buy_res_sub(amount, id.to_string());
    }

    /// Gets the fingerprint of the specified credential pubkey
    #[allow(non_snake_case)]
    #[action]
    fn getFingerprint(id: u32) -> Checksum256 {
        CredentialTable::read()
            .get_index_pk()
            .get(&id)
            .expect("Credential DNE")
            .pubkey_fingerprint
    }

    /// Gets the `expiry_date` of the specified credential
    #[action]
    fn get_expiry_date(id: u32) -> Option<TimePointSec> {
        CredentialTable::read()
            .get_index_pk()
            .get(&id)
            .expect("Credential DNE")
            .expiry_date
    }

    /// Gets the `id` of the active credential
    #[action]
    fn get_active() -> Option<u32> {
        let claims = Transact::call().getTransaction().claims;
        let table = CredentialTable::read().get_index_by_pkh();

        let mut active_id = None;
        let now = Transact::call().currentBlock().time.seconds();
        for claim in claims {
            if let Some(credential) = table.get(&psibase::sha256(&claim.rawData)) {
                assert!(
                    active_id.is_none(),
                    "Only one active credential is supported",
                );
                assert!(
                    credential.expiry_date.is_none() || credential.expiry_date.unwrap() > now,
                    "Credential expired",
                );
                active_id = Some(credential.id);
            }
        }

        active_id
    }

    /// Deletes the specified credential.
    /// Can only be called by the credential's issuer.
    #[action]
    fn consume(id: u32) {
        let table = CredentialTable::read_write();

        let credential = table.get_index_pk().get(&id).expect("Credential DNE");
        assert_eq!(credential.issuer, get_sender(), "Unauthorized");
        table.remove(&credential);

        // Avoid orphaned resources
        VirtualServer::call_as(CRED_SYS).del_res_sub(id.to_string());
    }

    const PRODS_STRONG: AccountNumber = psibase::account!("producers+3");
    const GLOBAL_ISSUER_DOMAIN: &str = "*";

    fn lookup_issuer_accreditation(
        table: &AuthorizedIssuerTable,
        issuer: AccountNumber,
        domain: Option<&str>,
    ) -> (bool, bool) {
        let pk = table.get_index_pk();
        let global_ok = pk
            .get(&(issuer, GLOBAL_ISSUER_DOMAIN.to_string()))
            .map(|r| r.active)
            .unwrap_or(false);
        let domain_ok = domain
            .and_then(|d| pk.get(&(issuer, d.to_string())))
            .map(|r| r.active)
            .unwrap_or(false);
        (global_ok, domain_ok)
    }

    fn enforce_issuer_policy(sender: AccountNumber, domain: Option<&str>) {
        if sender == SERVICE || sender == PRODS_STRONG {
            return;
        }
        let table = AuthorizedIssuerTable::read();
        let any_configured = table.get_index_pk().iter().any(|r| r.active);
        if !any_configured {
            // Uninitialized governance bootstrap mode
            return;
        }
        let (global_ok, domain_ok) = lookup_issuer_accreditation(&table, sender, domain);
        assert!(
            validate_authorized_issuer(sender, any_configured, global_ok, domain_ok),
            "Unauthorized credential issuer: sender '{}' is not accredited for domain '{}'",
            sender,
            domain.unwrap_or(GLOBAL_ISSUER_DOMAIN)
        );
    }

    /// Accredits an institutional issuer for a specific domain (or `"*"` for all domains).
    /// Callable by `credential` service itself or `producers+3` strong consensus.
    #[action]
    #[allow(non_snake_case)]
    fn authorizeIssuer(issuer: AccountNumber, domain: String) {
        let sender = get_sender();
        assert!(
            sender == SERVICE || sender == PRODS_STRONG,
            "Only credential governance or producers+3 may accredit issuers"
        );
        assert!(!domain.is_empty(), "Domain must not be empty");
        AuthorizedIssuerTable::read_write()
            .put(&AuthorizedIssuerRecord {
                issuer,
                domain,
                active: true,
                authorized_by: sender,
            })
            .unwrap();
    }

    /// Revokes an accredited issuer for a domain.
    #[action]
    #[allow(non_snake_case)]
    fn revokeIssuer(issuer: AccountNumber, domain: String) {
        let sender = get_sender();
        assert!(
            sender == SERVICE || sender == PRODS_STRONG,
            "Only credential governance or producers+3 may revoke issuers"
        );
        let table = AuthorizedIssuerTable::read_write();
        if let Some(mut rec) = table.get_index_pk().get(&(issuer, domain)) {
            rec.active = false;
            table.put(&rec).unwrap();
        }
    }

    /// Returns true if `issuer` is accredited for `domain` (or globally via `"*"`).
    #[action]
    #[allow(non_snake_case)]
    fn isAuthorizedIssuer(issuer: AccountNumber, domain: String) -> bool {
        let table = AuthorizedIssuerTable::read();
        let (global_ok, domain_ok) = lookup_issuer_accreditation(&table, issuer, Some(&domain));
        global_ok || domain_ok
    }

    /// Updates or initializes a soulbound trust score (Adalah) reliability record
    #[action]
    #[allow(non_snake_case)]
    fn updateTrustScore(account: AccountNumber, score: u32, is_success: bool) {
        enforce_issuer_policy(get_sender(), None);
        validate_trust_score_update(get_sender(), account, score);

        let table = TrustScoreTable::read_write();
        let current = table.get_index_pk().get(&account);
        let record = apply_trust_score_update(current, account, score, is_success, now());

        table.put(&record).unwrap();
    }

    /// Fetches the trust score reliability record for an account
    #[action]
    #[allow(non_snake_case)]
    fn getTrustScore(account: AccountNumber) -> Option<TrustScoreRecord> {
        TrustScoreTable::read().get_index_pk().get(&account)
    }

    /// Returns the account's current trust score, or 0 if it has no record.
    /// Accounts with no audit history are untrusted by default.
    #[action]
    #[allow(non_snake_case)]
    fn trustScoreOf(account: AccountNumber) -> u32 {
        TrustScoreTable::read()
            .get_index_pk()
            .get(&account)
            .map(|r| r.score)
            .unwrap_or(0)
    }

    /// Issues a non-transferable domain competence badge (Ikhtisas)
    #[action]
    #[allow(non_snake_case)]
    fn issueDomainBadge(account: AccountNumber, domain: String, cert_hash: Checksum256) {
        enforce_issuer_policy(get_sender(), Some(&domain));
        validate_domain_badge_issuance(get_sender(), account, &domain);
        muabase_institutional::validate_non_zero_digest(&cert_hash.0, "cert_hash")
            .unwrap_or_else(|e| panic!("{e}"));
        let table = DomainBadgeTable::read_write();
        let record = DomainBadgeRecord {
            account,
            domain: domain.clone(),
            issuer: get_sender(),
            issued_at: now(),
            cert_hash,
            active: true,
            precision_score: DEFAULT_INITIAL_PRECISION_SCORE,
            accurate_deliveries: 0,
            regressions_recorded: 0,
        };
        table.put(&record).unwrap();
    }

    /// Updates the domain-scoped execution accuracy score (precision_score / Dabt) on an active badge
    #[action]
    #[allow(non_snake_case)]
    fn updatePrecisionScore(
        account: AccountNumber,
        domain: String,
        score: u32,
        is_accurate: bool,
    ) {
        enforce_issuer_policy(get_sender(), Some(&domain));
        let table = DomainBadgeTable::read_write();
        let existing = table
            .get_index_pk()
            .get(&(account, domain.clone()))
            .expect("Domain badge DNE");
        let updated = apply_precision_score_update(get_sender(), existing, score, is_accurate);
        table.put(&updated).unwrap();
    }

    /// Returns the account's current domain-scoped precision_score (Dabt), or 0 if inactive/missing
    #[action]
    #[allow(non_snake_case)]
    fn precisionScoreOf(account: AccountNumber, domain: String) -> u32 {
        DomainBadgeTable::read()
            .get_index_pk()
            .get(&(account, domain))
            .filter(|r| r.active)
            .map(|r| r.precision_score)
            .unwrap_or(0)
    }

    /// Revokes a domain competence badge
    #[action]
    #[allow(non_snake_case)]
    fn revokeDomainBadge(account: AccountNumber, domain: String) {
        let table = DomainBadgeTable::read_write();
        if let Some(mut record) = table.get_index_pk().get(&(account, domain.clone())) {
            assert!(
                get_sender() == record.issuer || get_sender() == account,
                "Unauthorized to revoke badge"
            );
            record.active = false;
            table.put(&record).unwrap();
        }
    }

    /// Checks whether an account holds an active domain badge
    #[action]
    #[allow(non_snake_case)]
    fn hasDomainBadge(account: AccountNumber, domain: String) -> bool {
        DomainBadgeTable::read()
            .get_index_pk()
            .get(&(account, domain))
            .map(|r| r.active)
            .unwrap_or(false)
    }

    /// Configures an anti-Sybil sponsored onboarding quota policy for the calling sponsor account.
    #[action]
    #[allow(non_snake_case, clippy::too_many_arguments)]
    fn configureSponsorPolicy(
        required_domain_badge: Option<String>,
        allow_voucher_onboarding: bool,
        allowed_actions: Vec<String>,
        max_tx_per_epoch: u32,
        max_cpu_ns_per_epoch: u64,
        max_storage_bytes_per_account: u64,
        epoch_duration_sec: u64,
        epoch_budget_cpu_ns: u64,
        total_budget_cpu_ns: u64,
    ) {
        let sponsor = get_sender();
        let validated = muabase_institutional::configure_sponsor_policy(
            sponsor.to_string(),
            required_domain_badge,
            allow_voucher_onboarding,
            allowed_actions,
            max_tx_per_epoch,
            max_cpu_ns_per_epoch,
            max_storage_bytes_per_account,
            epoch_duration_sec,
            epoch_budget_cpu_ns,
            total_budget_cpu_ns,
        )
        .unwrap_or_else(|e| panic!("{e}"));

        SponsorPolicyTable::read_write()
            .put(&SponsorPolicyRecord {
                sponsor,
                required_domain_badge: validated.required_domain_badge,
                allow_voucher_onboarding: validated.allow_voucher_onboarding,
                allowed_actions: validated.allowed_actions,
                max_tx_per_epoch: validated.max_tx_per_epoch,
                max_cpu_ns_per_epoch: validated.max_cpu_ns_per_epoch,
                max_storage_bytes_per_account: validated.max_storage_bytes_per_account,
                epoch_duration_sec: validated.epoch_duration_sec,
                epoch_budget_cpu_ns: validated.epoch_budget_cpu_ns,
                total_budget_cpu_ns: validated.total_budget_cpu_ns,
                current_epoch: validated.current_epoch,
                current_epoch_spent_cpu_ns: validated.current_epoch_spent_cpu_ns,
                total_spent_cpu_ns: validated.total_spent_cpu_ns,
                active: validated.active,
            })
            .unwrap();
    }

    /// Validates eligibility (`domain_badge` or active `creds::issue` voucher) and charges a
    /// beneficiary's rolling epoch CPU/storage quota under `sponsor`.
    #[action]
    #[allow(non_snake_case)]
    fn authorizeSponsoredAction(
        sponsor: AccountNumber,
        beneficiary: AccountNumber,
        service: AccountNumber,
        method: MethodNumber,
        cpu_ns: u64,
        storage_bytes_delta: u64,
        voucher_credential_id: Option<u32>,
    ) {
        let caller = get_sender();
        assert!(
            caller == sponsor || caller == SERVICE,
            "Only the sponsor or creds service may charge sponsored quota"
        );

        let policy_table = SponsorPolicyTable::read_write();
        let rec = policy_table
            .get_index_pk()
            .get(&sponsor)
            .expect("SponsorPolicy DNE");

        let has_required_badge = rec
            .required_domain_badge
            .as_ref()
            .map(|badge| hasDomainBadge(beneficiary, badge.clone()))
            .unwrap_or(false);

        let now_sec = now().seconds as u64;
        let has_active_voucher = voucher_credential_id
            .and_then(|cid| CredentialTable::read().get_index_pk().get(&cid))
            .map(|cred| {
                cred.issuer == sponsor
                    && (cred.expiry_date.is_none() || cred.expiry_date.unwrap().seconds as u64 > now_sec)
            })
            .unwrap_or(false);

        let usage_table = SponsorUsageTable::read_write();
        let existing_usage = usage_table.get_index_pk().get(&(sponsor, beneficiary)).map(|u| {
            muabase_institutional::SponsorAccountUsage {
                sponsor: u.sponsor.to_string(),
                beneficiary: u.beneficiary.to_string(),
                epoch_index: u.epoch_index,
                tx_count_in_epoch: u.tx_count_in_epoch,
                cpu_ns_in_epoch: u.cpu_ns_in_epoch,
                total_storage_bytes: u.total_storage_bytes,
            }
        });

        let model = muabase_institutional::SponsorPolicy {
            sponsor: rec.sponsor.to_string(),
            required_domain_badge: rec.required_domain_badge.clone(),
            allow_voucher_onboarding: rec.allow_voucher_onboarding,
            allowed_actions: rec.allowed_actions.clone(),
            max_tx_per_epoch: rec.max_tx_per_epoch,
            max_cpu_ns_per_epoch: rec.max_cpu_ns_per_epoch,
            max_storage_bytes_per_account: rec.max_storage_bytes_per_account,
            epoch_duration_sec: rec.epoch_duration_sec,
            epoch_budget_cpu_ns: rec.epoch_budget_cpu_ns,
            total_budget_cpu_ns: rec.total_budget_cpu_ns,
            current_epoch: rec.current_epoch,
            current_epoch_spent_cpu_ns: rec.current_epoch_spent_cpu_ns,
            total_spent_cpu_ns: rec.total_spent_cpu_ns,
            active: rec.active,
        };

        let action_key = format!("{service}::{method}");
        let (updated_policy, updated_usage) = muabase_institutional::authorize_sponsored_usage(
            model,
            existing_usage,
            beneficiary.to_string(),
            &action_key,
            has_required_badge,
            has_active_voucher,
            cpu_ns,
            storage_bytes_delta,
            now_sec,
        )
        .unwrap_or_else(|e| panic!("{e}"));

        policy_table
            .put(&SponsorPolicyRecord {
                sponsor,
                required_domain_badge: updated_policy.required_domain_badge,
                allow_voucher_onboarding: updated_policy.allow_voucher_onboarding,
                allowed_actions: updated_policy.allowed_actions,
                max_tx_per_epoch: updated_policy.max_tx_per_epoch,
                max_cpu_ns_per_epoch: updated_policy.max_cpu_ns_per_epoch,
                max_storage_bytes_per_account: updated_policy.max_storage_bytes_per_account,
                epoch_duration_sec: updated_policy.epoch_duration_sec,
                epoch_budget_cpu_ns: updated_policy.epoch_budget_cpu_ns,
                total_budget_cpu_ns: updated_policy.total_budget_cpu_ns,
                current_epoch: updated_policy.current_epoch,
                current_epoch_spent_cpu_ns: updated_policy.current_epoch_spent_cpu_ns,
                total_spent_cpu_ns: updated_policy.total_spent_cpu_ns,
                active: updated_policy.active,
            })
            .unwrap();

        usage_table
            .put(&SponsorUsageRecord {
                sponsor,
                beneficiary,
                epoch_index: updated_usage.epoch_index,
                tx_count_in_epoch: updated_usage.tx_count_in_epoch,
                cpu_ns_in_epoch: updated_usage.cpu_ns_in_epoch,
                total_storage_bytes: updated_usage.total_storage_bytes,
            })
            .unwrap();
    }

    pub fn validate_trust_score_update(sender: AccountNumber, account: AccountNumber, score: u32) {
        // A soulbound reputation is only meaningful if it is attested by someone else
        assert!(sender != account, "Cannot report on your own trust score");
        assert!(
            score <= psibase::services::credentials::MAX_TRUST_SCORE,
            "trust_score must be within 0..=10000 bps"
        );
    }

    pub fn apply_trust_score_update(
        existing: Option<TrustScoreRecord>,
        account: AccountNumber,
        score: u32,
        is_success: bool,
        timestamp: TimePointSec,
    ) -> TrustScoreRecord {
        let mut record = existing.unwrap_or(TrustScoreRecord {
            account,
            score: 0,
            total_audits: 0,
            successful_audits: 0,
            disputes_involved: 0,
            last_updated: timestamp,
        });

        record.total_audits += 1;
        if is_success {
            record.successful_audits += 1;
        } else {
            record.disputes_involved += 1;
        }
        record.score = score;
        record.last_updated = timestamp;
        record
    }

    pub fn validate_domain_badge_issuance(
        sender: AccountNumber,
        account: AccountNumber,
        domain: &str,
    ) {
        assert!(sender != account, "Cannot issue a domain badge to yourself");
        assert!(!domain.is_empty(), "Domain must not be empty");
    }

    pub fn apply_precision_score_update(
        sender: AccountNumber,
        mut record: DomainBadgeRecord,
        score: u32,
        is_accurate: bool,
    ) -> DomainBadgeRecord {
        assert!(
            sender != record.account,
            "Cannot report on your own precision score"
        );
        assert!(
            record.active,
            "Cannot update precision_score on an inactive domain badge"
        );
        assert!(
            score <= psibase::services::credentials::MAX_TRUST_SCORE,
            "precision_score must be within 0..=10000 bps"
        );

        if is_accurate {
            record.accurate_deliveries += 1;
        } else {
            record.regressions_recorded += 1;
        }
        record.precision_score = score;
        record
    }

    pub fn validate_authorized_issuer(
        sender: AccountNumber,
        any_configured: bool,
        global_ok: bool,
        domain_ok: bool,
    ) -> bool {
        if sender == SERVICE || sender == PRODS_STRONG || !any_configured {
            return true;
        }
        global_ok || domain_ok
    }
}

#[cfg(test)]
mod tests;
