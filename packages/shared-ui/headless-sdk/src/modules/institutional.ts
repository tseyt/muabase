import type {
  AggregateTreasury,
  AttestBeneficiaryCommitmentInput,
  BridgeLiquidityDesk,
  CastTahkimVoteInput,
  CorridorConservation,
  CreateContractInput,
  CreateEndowmentInput,
  CreateZakatRemittanceSplitInput,
  ListBridgeCorridorsFilter,
  PersonalRemittanceAttestation,
  ProposeDisbursementInput,
  ProposeRemittanceAttestationInput,
  RegisterBridgeLiquidityDeskInput,
  RegisterTemplateInput,
  ZakatRemittanceIntent,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertZakatTamlikSplitInvariant,
} from "../guards.js";
import { MUABASE_SERVICES } from "../services.js";

export function createStagedTxNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Record a Ricardian evidence attestation with dual-witness Bayyinah gate.
     * Wasm Service: "staged-tx", Action: "recordAttestation"
     */
    recordAttestation: async (args: {
      service: string;
      entityId: number;
      evidenceHash: string;
      attester?: string;
      witnessQuorum?: number;
      metadata?: any;
    }) => {
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "recordAttestation", args);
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
      const witnessQuorum = input.witnessQuorum ?? 2;
      if (!Number.isInteger(witnessQuorum) || witnessQuorum < 2) {
        throw new Error(
          `Bayyinah Violation: PersonalRemittanceAttestation requires witnessQuorum >= 2, got ${witnessQuorum}`,
        );
      }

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

export function createExternalVaultNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Generate non-custodial multi-party split intent (93% Owner / 4% Takaful / 3% SaaS).
     * Wasm Service: "ext-vault", Action: "generateSplitIntent"
     */
    generateSplitIntent: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EXTERNAL_VAULT, "generateSplitIntent", args);
    },
    generateInvestmentIntent: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EXTERNAL_VAULT, "generateInvestmentIntent", args);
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

      return rpc.transact(MUABASE_SERVICES.EXTERNAL_VAULT, "createZakatRemittanceSplit", {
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
      return rpc.transact(MUABASE_SERVICES.EXTERNAL_VAULT, "confirmRemittanceSettlement", {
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
        MUABASE_SERVICES.EXTERNAL_VAULT,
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
  };
}

export function createCreditClearNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Execute bilateral B2B invoice set-off (Muqassah).
     * Wasm Service: "cred-clear", Action: "executeBilateralNetting"
     */
    executeBilateralNetting: async (args: { invoice1Id: number; invoice2Id: number }) => {
      return rpc.transact(MUABASE_SERVICES.CREDIT_CLEAR, "executeBilateralNetting", args);
    },

    /**
     * Register a licensed bridge-country liquidity desk publishing non-custodial vaults.
     * Wasm Service: `"cred-clear"`, Action: `"registerBridgeLiquidityDesk"`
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

      return rpc.transact(MUABASE_SERVICES.CREDIT_CLEAR, "registerBridgeLiquidityDesk", {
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
     * Wasm Service: `"cred-clear"`, GraphQL Query: `listBridgeCorridors`
     */
    listBridgeCorridors: async (
      filter: ListBridgeCorridorsFilter = {},
    ): Promise<BridgeLiquidityDesk[]> => {
      if (filter.corridorJurisdiction !== undefined) {
        assertValidCorridorJurisdiction(filter.corridorJurisdiction);
      }
      const data = await rpc.query<{ listBridgeCorridors: BridgeLiquidityDesk[] }>(
        MUABASE_SERVICES.CREDIT_CLEAR,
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

export function createWaqfTreasuryNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a rule-locked Waqf / Masjid endowment (`waqf-treas::createEndowment`).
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
      return rpc.transact(MUABASE_SERVICES.WAQF_TREASURY, "createEndowment", {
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
      return rpc.transact(MUABASE_SERVICES.WAQF_TREASURY, "proposeDisbursement", {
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
      return rpc.transact(MUABASE_SERVICES.WAQF_TREASURY, "approveDisbursement", {
        proposal_id: proposalId,
      });
    },
    getAggregateTreasury: async (): Promise<AggregateTreasury> => {
      const data = await rpc.query<{ aggregateTreasury: AggregateTreasury }>(
        MUABASE_SERVICES.WAQF_TREASURY,
        `{ aggregateTreasury { endowmentCount totalCorpusLocked totalYieldAvailable totalDisbursed } }`,
      );
      return data.aggregateTreasury;
    },
  };
}

export function createMuamalatTahkimNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Register a scholar-attested commercial contract template (`muamalat::registerTemplate`).
     */
    registerTemplate: async (args: RegisterTemplateInput) => {
      if (!args.standardRef || args.standardRef.trim().length === 0) {
        throw new Error("standardRef must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.MUAMALAT_TAHKIM, "registerTemplate", {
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
      return rpc.transact(MUABASE_SERVICES.MUAMALAT_TAHKIM, "createContract", {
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
      return rpc.transact(MUABASE_SERVICES.MUAMALAT_TAHKIM, "castTahkimVote", {
        contract_id: args.contractId,
        ruling_kind: args.rulingKind,
        funder_amount: args.funderAmount ?? 0,
        contractor_amount: args.contractorAmount ?? 0,
      });
    },
  };
}
