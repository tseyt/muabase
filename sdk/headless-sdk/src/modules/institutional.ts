import type {
  AggregateTreasury,
  AttestationReceipt,
  AttestBeneficiaryCommitmentInput,
  AttestEvidenceInput,
  BridgeLiquidityDesk,
  CastTahkimVoteInput,
  ConfigureShurutTranchePolicyInput,
  CorridorConservation,
  CreateBountyPayoutSplitInput,
  CreateContractInput,
  CreateEndowmentInput,
  CreateZakatRemittanceSplitInput,
  ListBridgeCorridorsFilter,
  PersonalRemittanceAttestation,
  ProposeDisbursementInput,
  ProposeEvidenceAttestationInput,
  ProposeRemittanceAttestationInput,
  ProposeYieldAttestationInput,
  RegisterBridgeLiquidityDeskInput,
  RegisterTemplateInput,
  UnlockQuarterlyBountyTrancheInput,
  VerifyEvidenceQuorumInput,
  ZakatRemittanceIntent,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertNamespace,
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertWitnessQuorum,
  assertZakatTamlikSplitInvariant,
} from "../guards.js";
import { MUABASE_SERVICES } from "../services.js";

export function createStagedTxNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Propose a tenant-isolated, domain-agnostic 2-witness Bayyinah evidence attestation.
     * Wasm Service: "staged-tx", Action: "proposeEvidenceAttestation"
     */
    proposeEvidenceAttestation: async (
      input: ProposeEvidenceAttestationInput,
    ): Promise<{ attestationId: number }> => {
      const namespace = assertNamespace(input.namespace);
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      const schemaHash = input.schemaHash
        ? assertValidSha256Commitment(input.schemaHash, "schemaHash")
        : null;
      const witnessQuorum = assertWitnessQuorum(input.witnessQuorum ?? 2);

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeEvidenceAttestation", {
        namespace,
        subject_digest: subjectDigest,
        schema_hash: schemaHash,
        required_domain: input.requiredDomain ?? null,
        min_trust_score: input.minTrustScore ?? 8000,
        min_precision_score: input.minPrecisionScore ?? 8000,
        witness_quorum: witnessQuorum,
        conflict_set: input.conflictSet ?? [],
      });
    },

    /**
     * Co-sign a tenant-isolated EvidenceAttestation as an independent witness outside conflictSet.
     * Wasm Service: "staged-tx", Action: "attestEvidence"
     */
    attestEvidence: async (input: AttestEvidenceInput) => {
      const attestationId = assertPositiveInteger(input.attestationId, "attestationId");
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "attestEvidence", {
        attestation_id: attestationId,
        subject_digest: subjectDigest,
        domain_badge: input.domainBadge,
      });
    },

    /**
     * Verify that an EvidenceAttestation belongs to expectedNamespace, matches subjectDigest,
     * and has satisfied witnessQuorum >= 2.
     * Wasm Service: "staged-tx", Action: "verifyEvidenceQuorum"
     */
    verifyEvidenceQuorum: async (input: VerifyEvidenceQuorumInput): Promise<boolean> => {
      const attestationId = assertPositiveInteger(input.attestationId, "attestationId");
      const expectedNamespace = assertNamespace(input.expectedNamespace);
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "verifyEvidenceQuorum", {
        attestation_id: attestationId,
        expected_namespace: expectedNamespace,
        subject_digest: subjectDigest,
      });
    },

    /**
     * Fetch the immutable pull-based AttestationReceipt once quorum is satisfied.
     * Wasm Service: "staged-tx", Action: "getAttestationReceipt"
     */
    getAttestationReceipt: async (attestationId: number): Promise<AttestationReceipt | null> => {
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "getAttestationReceipt", {
        attestation_id: assertPositiveInteger(attestationId, "attestationId"),
      });
    },

    /**
     * Propose a zero-PII `PersonalRemittanceAttestation` Ricardian record (OFAC GL 6 / Non-Commercial P2P).
     * Wasm Service: `"staged-tx"`, Action: `"proposeRemittanceAttestation"`
     */
    proposeRemittanceAttestation: async (
      input: ProposeRemittanceAttestationInput,
    ): Promise<{ attestationId: number }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const nonCommercialPersonalDeclarationHash = assertValidSha256Commitment(
        input.nonCommercialPersonalDeclarationHash,
        "nonCommercialPersonalDeclarationHash",
      );
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      const witnessQuorum = assertWitnessQuorum(input.witnessQuorum ?? 2);

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeRemittanceAttestation", {
        recipient_commitment_hash: recipientCommitmentHash,
        corridor_jurisdiction: corridorJurisdiction,
        non_commercial_personal_declaration_hash: nonCommercialPersonalDeclarationHash,
        asnaf_category: input.asnafCategory ?? null,
        witness_quorum: witnessQuorum,
      });
    },

    /**
     * Co-sign a zero-PII beneficiary commitment as an independent witness holding an active
     * soulbound `domain_badge` (`"humanitarian-verifier"`) and `trust_score >= 8000`.
     * Wasm Service: `"staged-tx"`, Action: `"attestBeneficiaryCommitment"`
     */
    attestBeneficiaryCommitment: async (
      input: AttestBeneficiaryCommitmentInput,
    ): Promise<{ attestationId: number; quorumSatisfied?: boolean }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const domainBadge = input.domainBadge ?? "humanitarian-verifier";

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "attestBeneficiaryCommitment", {
        attestation_id: input.attestationId,
        recipient_commitment_hash: recipientCommitmentHash,
        domain_badge: domainBadge,
      });
    },

    /**
     * Query a single `PersonalRemittanceAttestation` quorum state record via GraphQL.
     * Wasm Query Service: `"staged-tx"` (`RemittanceAttestationTable`)
     */
    getRemittanceAttestation: async (
      attestationId: number,
    ): Promise<PersonalRemittanceAttestation | null> => {
      const data = await rpc.query<{
        remittanceAttestation: PersonalRemittanceAttestation | null;
      }>(
        MUABASE_SERVICES.STAGED_TX,
        `query GetRemittanceAttestation($attestationId: Int!) {
          remittanceAttestation(attestationId: $attestationId) {
            attestationId
            proposer
            recipientCommitmentHash
            corridorJurisdiction
            nonCommercialPersonalDeclarationHash
            asnafCategory
            witnessQuorum
            requiredDomain
            verifiedWitnesses
            quorumSatisfied
            createdAt
          }
        }`,
        { attestationId },
      );
      return data.remittanceAttestation ?? null;
    },
  };
}

export function createExtVaultNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Generate non-custodial multi-party split intent (93% Owner / 4% Takaful / 3% SaaS).
     * Wasm Service: "ext-vault", Action: "generateSplitIntent"
     */
    generateSplitIntent: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateSplitIntent", args);
    },
    generateInvestmentIntent: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateInvestmentIntent", args);
    },

    /**
     * Generate a non-custodial Zakat *Tamlik* (`ZAKAT_TAMLIK_100`) or Humanitarian Corridor split intent.
     * Wasm Service: `"ext-vault"`, Action: `"createZakatRemittanceSplit"`
     */
    createZakatRemittanceSplit: async (
      input: CreateZakatRemittanceSplitInput,
    ): Promise<ZakatRemittanceIntent & { intentId: number }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      if (!input.recipientBridgeVault || input.recipientBridgeVault.trim().length === 0) {
        throw new Error(
          "recipientBridgeVault must be a non-empty non-custodial Safe, Taproot, Squads, or licensed bridge address",
        );
      }
      const { mode, zakatPrincipalAmount, sadaqahTipAmount, protocolFeeDeduction } =
        assertZakatTamlikSplitInvariant(input);

      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "createZakatRemittanceSplit", {
        attestation_id: input.attestationId,
        mode,
        rail_type: input.railType,
        corridor_jurisdiction: corridorJurisdiction,
        recipient_bridge_vault: input.recipientBridgeVault,
        infra_ops_vault: input.infraOpsVault ?? null,
        zakat_principal_amount: zakatPrincipalAmount,
        sadaqah_tip_amount: sadaqahTipAmount,
        protocol_fee_deduction: protocolFeeDeduction,
        recipient_commitment_hash: recipientCommitmentHash,
      });
    },

    /**
     * Confirm external non-custodial settlement of a Zakat / Humanitarian remittance split.
     * Wasm Service: `"ext-vault"`, Action: `"confirmRemittanceSettlement"`
     */
    confirmRemittanceSettlement: async (args: {
      intentId: number;
      externalTxRef: string;
    }): Promise<{ intentId: number; settled: boolean; externalTxRef: string }> => {
      if (!args.externalTxRef || args.externalTxRef.trim().length === 0) {
        throw new Error("externalTxRef settlement confirmation hash must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "confirmRemittanceSettlement", {
        intent_id: args.intentId,
        external_tx_ref: args.externalTxRef,
      });
    },

    /**
     * Query aggregate conservation totals for a humanitarian corridor (zero PII).
     * Wasm Service: `"ext-vault"`, GraphQL Query: `corridorConservation`
     */
    getCorridorConservation: async (corridorJurisdiction: string): Promise<CorridorConservation> => {
      assertValidCorridorJurisdiction(corridorJurisdiction);
      const data = await rpc.query<{ corridorConservation: CorridorConservation }>(
        MUABASE_SERVICES.EXT_VAULT,
        `query CorridorConservation($corridorJurisdiction: String!) {
          corridorConservation(corridorJurisdiction: $corridorJurisdiction) {
            corridorJurisdiction
            settledCount
            totalPrincipalDelivered
            totalSadaqahTips
            totalFeesDeducted
          }
        }`,
        { corridorJurisdiction },
      );
      return data.corridorConservation;
    },

    /**
     * Emit a quorum-gated, zero-fee non-custodial bounty payout intent (`ext-vault::createBountyPayoutSplit`).
     */
    createBountyPayoutSplit: async (input: CreateBountyPayoutSplitInput) => {
      const namespace = assertNamespace(input.namespace);
      assertPositiveInteger(input.attestationId, "attestationId");
      assertPositiveInteger(input.bountyId, "bountyId");
      assertPositiveInteger(input.payoutAmountCents, "payoutAmountCents");
      if (!input.recipientVault || input.recipientVault.trim().length === 0) {
        throw new Error("recipientVault must be a non-empty non-custodial destination");
      }
      const deliverableDigest = assertValidSha256Commitment(
        input.deliverableDigest,
        "deliverableDigest",
      );
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "createBountyPayoutSplit", {
        attestation_id: input.attestationId,
        namespace,
        bounty_id: input.bountyId,
        rail_type: input.railType,
        recipient_vault: input.recipientVault.trim(),
        payout_amount_cents: input.payoutAmountCents,
        deliverable_digest: deliverableDigest,
      });
    },
  };
}

export function createNettingNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Execute bilateral B2B invoice set-off (Muqassah).
     * Wasm Service: "netting", Action: "executeBilateralNetting"
     */
    executeBilateralNetting: async (args: { invoice1Id: number; invoice2Id: number }) => {
      return rpc.transact(MUABASE_SERVICES.NETTING, "executeBilateralNetting", {
        invoice_1_id: args.invoice1Id,
        invoice_2_id: args.invoice2Id,
      });
    },

    /**
     * Register a licensed bridge-country liquidity desk publishing non-custodial vaults.
     * Wasm Service: `"netting"`, Action: `"registerBridgeLiquidityDesk"`
     */
    registerBridgeLiquidityDesk: async (
      input: RegisterBridgeLiquidityDeskInput,
    ): Promise<{ deskId: number }> => {
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      if (!input.deskLabel || input.deskLabel.trim().length === 0) {
        throw new Error("deskLabel must be non-empty");
      }
      assertPositiveInteger(input.maxPerTxUsdcCents, "maxPerTxUsdcCents");
      const licenseRegistryHash = assertValidSha256Commitment(
        input.licenseRegistryHash,
        "licenseRegistryHash",
      );
      const evmSafeAddress = input.evmSafeAddress ?? "";
      const btcTaprootDescriptor = input.btcTaprootDescriptor ?? "";
      const solanaSquadsPda = input.solanaSquadsPda ?? "";
      if (
        evmSafeAddress.trim().length === 0 &&
        btcTaprootDescriptor.trim().length === 0 &&
        solanaSquadsPda.trim().length === 0
      ) {
        throw new Error(
          "Non-Custodial Safe Harbor Violation: BridgeLiquidityDesk must publish at least one Safe, Taproot, or Squads multisig address",
        );
      }

      return rpc.transact(MUABASE_SERVICES.NETTING, "registerBridgeLiquidityDesk", {
        corridor_jurisdiction: corridorJurisdiction,
        desk_label: input.deskLabel,
        license_registry_hash: licenseRegistryHash,
        evm_safe_address: evmSafeAddress,
        btc_taproot_descriptor: btcTaprootDescriptor,
        solana_squads_pda: solanaSquadsPda,
        fx_spread_bps: input.fxSpreadBps,
        max_per_tx_usdc_cents: input.maxPerTxUsdcCents,
        sadaqah_fee_subsidy_supported: input.sadaqahFeeSubsidySupported ?? true,
      });
    },

    /**
     * Discover active licensed non-custodial bridge-country liquidity desks and live FX spreads.
     * Wasm Service: `"netting"`, GraphQL Query: `listBridgeCorridors`
     */
    listBridgeCorridors: async (
      filter: ListBridgeCorridorsFilter = {},
    ): Promise<BridgeLiquidityDesk[]> => {
      if (filter.corridorJurisdiction !== undefined) {
        assertValidCorridorJurisdiction(filter.corridorJurisdiction);
      }
      const data = await rpc.query<{ listBridgeCorridors: BridgeLiquidityDesk[] }>(
        MUABASE_SERVICES.NETTING,
        `query ListBridgeCorridors($corridorJurisdiction: String, $activeOnly: Boolean) {
          listBridgeCorridors(corridorJurisdiction: $corridorJurisdiction, activeOnly: $activeOnly) {
            deskId
            operator
            corridorJurisdiction
            deskLabel
            licenseRegistryHash
            evmSafeAddress
            btcTaprootDescriptor
            solanaSquadsPda
            fxSpreadBps
            maxPerTxUsdcCents
            sadaqahFeeSubsidySupported
            active
            lastUpdated
          }
        }`,
        {
          corridorJurisdiction: filter.corridorJurisdiction ?? null,
          activeOnly: filter.activeOnly ?? true,
        },
      );
      return data.listBridgeCorridors ?? [];
    },
  };
}

export function createWaqfNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a rule-locked Waqf / Masjid endowment (`waqf::createEndowment`).
     */
    createEndowment: async (args: CreateEndowmentInput) => {
      if (!args.label || args.label.trim().length === 0) {
        throw new Error("Endowment label must be non-empty");
      }
      assertPositiveInteger(args.corpusPrincipal, "corpusPrincipal");
      if (args.allowedCategories.length === 0) {
        throw new Error("allowedCategories must contain at least one category");
      }
      if (
        !Number.isInteger(args.quorumThreshold) ||
        args.quorumThreshold < 2 ||
        args.quorumThreshold > args.boardMembers.length
      ) {
        throw new Error("quorumThreshold must be >= 2 and <= boardMembers.length");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "createEndowment", {
        label: args.label,
        corpus_principal: args.corpusPrincipal,
        shurut_hash: assertValidSha256Commitment(args.shurutHash, "shurutHash"),
        scholar_attestation_hash: assertValidSha256Commitment(
          args.scholarAttestationHash,
          "scholarAttestationHash",
        ),
        allowed_categories: args.allowedCategories,
        max_single_disbursement: args.maxSingleDisbursement,
        board_members: args.boardMembers,
        quorum_threshold: args.quorumThreshold,
      });
    },
    proposeDisbursement: async (args: ProposeDisbursementInput) => {
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.WAQF, "proposeDisbursement", {
        endowment_id: args.endowmentId,
        recipient: args.recipient,
        category: args.category,
        amount: args.amount,
        evidence_commitment_hash: assertValidSha256Commitment(
          args.evidenceCommitmentHash,
          "evidenceCommitmentHash",
        ),
      });
    },
    approveDisbursement: async (proposalId: number) => {
      return rpc.transact(MUABASE_SERVICES.WAQF, "approveDisbursement", {
        proposal_id: proposalId,
      });
    },
    getAggregateTreasury: async (): Promise<AggregateTreasury> => {
      const data = await rpc.query<{ aggregateTreasury: AggregateTreasury }>(
        MUABASE_SERVICES.WAQF,
        `{ aggregateTreasury { endowmentCount totalCorpusLocked totalYieldAvailable totalDisbursed } }`,
      );
      return data.aggregateTreasury;
    },
    configureShurutTranchePolicy: async (args: ConfigureShurutTranchePolicyInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      if (
        !Number.isInteger(args.quarterlyCapBps) ||
        args.quarterlyCapBps < 1 ||
        args.quarterlyCapBps > 10000
      ) {
        throw new Error("quarterlyCapBps must be an integer in 1..=10000");
      }
      if (
        !Number.isInteger(args.maxPeriodYieldBps) ||
        args.maxPeriodYieldBps < 1 ||
        args.maxPeriodYieldBps > 10000
      ) {
        throw new Error("maxPeriodYieldBps must be an integer in 1..=10000");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "configureShurutTranchePolicy", {
        endowment_id: args.endowmentId,
        quarterly_cap_bps: args.quarterlyCapBps,
        max_period_yield_bps: args.maxPeriodYieldBps,
        bounty_category: args.bountyCategory,
        evals_pool_account: args.evalsPoolAccount ?? MUABASE_SERVICES.EVALS,
        cpa_badge_domain: args.cpaBadgeDomain ?? null,
        allow_cpa_co_attest: args.allowCpaCoAttest ?? false,
        auto_unlock_on_cpa_attest: args.autoUnlockOnCpaAttest ?? false,
      });
    },
    proposeYieldAttestation: async (args: ProposeYieldAttestationInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      assertPositiveInteger(args.grossYield, "grossYield");
      assertPositiveInteger(args.netYield, "netYield");
      if (!Number.isInteger(args.custodyExpenses) || args.custodyExpenses < 0) {
        throw new Error("custodyExpenses must be a non-negative integer");
      }
      if (args.netYield + args.custodyExpenses !== args.grossYield) {
        throw new Error("Yield Conservation Violation: grossYield must equal netYield + custodyExpenses");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "proposeYieldAttestation", {
        endowment_id: args.endowmentId,
        period_id: args.periodId,
        statement_hash: assertValidSha256Commitment(args.statementHash, "statementHash"),
        gross_yield: args.grossYield,
        custody_expenses: args.custodyExpenses,
        net_yield: args.netYield,
        auto_unlock_tranche: args.autoUnlockTranche ?? true,
        supersedes_attestation_id: args.supersedesAttestationId ?? null,
      });
    },
    approveYieldAttestation: async (attestationId: number) => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "approveYieldAttestation", {
        attestation_id: attestationId,
      });
    },
    attestYieldAsCpa: async (attestationId: number, domainBadge = "cpa-auditor") => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "attestYieldAsCpa", {
        attestation_id: attestationId,
        domain_badge: domainBadge,
      });
    },
    unlockQuarterlyBountyTranche: async (args: UnlockQuarterlyBountyTrancheInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.WAQF, "unlockQuarterlyBountyTranche", {
        endowment_id: args.endowmentId,
        period_id: args.periodId,
        amount: args.amount,
        evidence_hash: assertValidSha256Commitment(args.evidenceHash, "evidenceHash"),
      });
    },
  };
}

export function createEscrowNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Register a scholar-attested commercial contract template (`escrow::registerTemplate`).
     */
    registerTemplate: async (args: RegisterTemplateInput) => {
      if (!args.standardRef || args.standardRef.trim().length === 0) {
        throw new Error("standardRef must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.ESCROW, "registerTemplate", {
        contract_kind: args.contractKind,
        template_hash: assertValidSha256Commitment(args.templateHash, "templateHash"),
        certificate_hash: assertValidSha256Commitment(args.certificateHash, "certificateHash"),
        standard_ref: args.standardRef,
      });
    },
    createContract: async (args: CreateContractInput) => {
      if (new Set(args.arbitrators).size !== 3) {
        throw new Error("Tahkim panel requires exactly 3 distinct arbitrators");
      }
      if (
        args.milestoneAmounts.length === 0 ||
        args.milestoneAmounts.some((m) => !Number.isInteger(m) || m <= 0)
      ) {
        throw new Error("milestoneAmounts must contain positive integer amounts");
      }
      return rpc.transact(MUABASE_SERVICES.ESCROW, "createContract", {
        template_id: args.templateId,
        expected_template_hash: assertValidSha256Commitment(
          args.expectedTemplateHash,
          "expectedTemplateHash",
        ),
        contractor: args.contractor,
        arbitrators: args.arbitrators,
        milestone_amounts: args.milestoneAmounts,
        terms_commitment_hash: assertValidSha256Commitment(
          args.termsCommitmentHash,
          "termsCommitmentHash",
        ),
      });
    },
    castTahkimVote: async (args: CastTahkimVoteInput) => {
      return rpc.transact(MUABASE_SERVICES.ESCROW, "castTahkimVote", {
        contract_id: args.contractId,
        ruling_kind: args.rulingKind,
        funder_amount: args.funderAmount ?? 0,
        contractor_amount: args.contractorAmount ?? 0,
      });
    },
  };
}
