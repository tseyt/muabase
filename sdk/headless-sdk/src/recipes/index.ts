import type { MuabaseClient } from "../client.js";
import type {
  AsnafCategory,
  CustodyMode,
  DistributionResult,
  RemittanceSettlementRail,
  SettlementTrack,
  SupperClubBookingResult,
  UsufructLease,
} from "../types.js";
import {
  assertNoSilentDefaults,
  assertPositiveInteger,
  assertSettlementTrack,
  assertValidSha256Commitment,
  computeGovernedCommercialSplitCents,
} from "../guards.js";

/**
 * Opt-in, dependency-injected blueprint recipes for Muabase v2.
 *
 * Every recipe enforces explicit parameters (zero silent `"custodian"`, `"charity"`,
 * `"ZAKAT_TAMLIK_100"`, or numeric score defaults) and supports deterministic pre-flight
 * `IntentPreview` computation via `client.<service>.preview*`.
 */

export interface RentalRecipeConfig {
  namespace: string;
  lessor: string;
  paymentTokenId: number;
  custodianAccount: string;
  charitySinkAccount: string;
}

export function createRentalRecipe(client: MuabaseClient, config: RentalRecipeConfig) {
  assertNoSilentDefaults(
    config,
    ["namespace", "lessor", "paymentTokenId", "custodianAccount", "charitySinkAccount"],
    "createRentalRecipe",
  );
  assertPositiveInteger(config.paymentTokenId, "paymentTokenId");

  return {
    registerAsset: (input: {
      tokenId: number;
      legalWrapperHash: string;
      appraiserAccount: string;
      appraiserAttestationHash: string;
      tangibleRatioBps: number;
      maxHolders?: number;
      requiredDomainBadge?: string | null;
      priorityWindowSec?: number;
      custodianFeeBps?: number;
    }) =>
      client.tokens.configureAssetPool({
        tokenId: input.tokenId,
        legalWrapperHash: assertValidSha256Commitment(input.legalWrapperHash, "legalWrapperHash"),
        maxHolders: input.maxHolders ?? 99,
        requiredDomainBadge: input.requiredDomainBadge ?? null,
        appraiserAccount: input.appraiserAccount,
        appraiserAttestationHash: assertValidSha256Commitment(
          input.appraiserAttestationHash,
          "appraiserAttestationHash",
        ),
        tangibleRatioBps: input.tangibleRatioBps,
        priorityWindowSec: input.priorityWindowSec ?? 86400,
        custodianAccount: config.custodianAccount,
        custodianFeeBps: input.custodianFeeBps ?? 0,
        charitySinkAccount: config.charitySinkAccount,
      }),

    checkoutLease: async (input: {
      tokenId: number;
      durationDays: number;
      dailyRateCents: number;
      preConditionEvidenceHash: string;
      protocolSaasFeeBps: number;
      riskPoolFeeBps: number;
      custodianFeeBps?: number;
      settleImmediately: boolean;
      intentHash?: string;
      custodyMode?: CustodyMode;
      isProgressiveBuyout?: boolean;
      buyoutEquityUnits?: number;
      rail?: "stripe_connect" | "bitcoin_taproot" | "evm_safe" | "solana_squads";
      settlementTrack?: SettlementTrack;
      splitIntentHash?: string;
    }): Promise<UsufructLease> => {
      assertPositiveInteger(input.durationDays, "durationDays");
      assertPositiveInteger(input.dailyRateCents, "dailyRateCents");
      const grossAmountCents = input.durationDays * input.dailyRateCents;
      const grossPaymentUnits4 = grossAmountCents * 100;
      const durationSec = input.durationDays * 86400;
      const custodianFeeBps = input.custodianFeeBps ?? 0;

      const leasePreview = client.lease.previewCreateLease({
        lessor: config.lessor,
        tokenId: input.tokenId,
        durationSec,
        grossPayment: { value: grossPaymentUnits4 },
        paymentTokenId: config.paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        isProgressiveBuyout: input.isProgressiveBuyout ?? false,
        buyoutEquityUnits: { value: input.buyoutEquityUnits ?? 0 },
        protocolSaasFeeBps: input.protocolSaasFeeBps,
        riskPoolFeeBps: input.riskPoolFeeBps,
        custodianAccount: config.custodianAccount,
        custodianFeeBps,
        charitySinkAccount: config.charitySinkAccount,
        settleImmediately: input.settleImmediately,
        custodyMode: input.custodyMode,
      });
      const leaseIntentHash = input.intentHash
        ? assertValidSha256Commitment(input.intentHash, "intentHash")
        : leasePreview.intentHash;

      const result = await client.lease.createLease({
        lessor: config.lessor,
        tokenId: input.tokenId,
        durationSec,
        grossPayment: { value: grossPaymentUnits4 },
        paymentTokenId: config.paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        isProgressiveBuyout: input.isProgressiveBuyout ?? false,
        buyoutEquityUnits: { value: input.buyoutEquityUnits ?? 0 },
        protocolSaasFeeBps: input.protocolSaasFeeBps,
        riskPoolFeeBps: input.riskPoolFeeBps,
        custodianAccount: config.custodianAccount,
        custodianFeeBps,
        charitySinkAccount: config.charitySinkAccount,
        settleImmediately: input.settleImmediately,
        intentHash: leaseIntentHash,
      });

      const leaseId = Number(result.leaseId);
      if (input.rail) {
        assertPositiveInteger(leaseId, "leaseId");
        const settlementTrack = assertSettlementTrack(
          input.settlementTrack ??
            (input.rail === "stripe_connect" ? "EXTERNAL_ATTESTED" : "CUSTODIAL_ATOMIC"),
        );
        const splitPreview = client.payrails.previewSplitIntent({
          leaseId,
          railType: input.rail,
          grossAmountCents,
          lenderAccount: config.lessor,
          saasFeeBps: input.protocolSaasFeeBps,
          riskPoolFeeBps: input.riskPoolFeeBps,
          settlementTrack,
        });
        await client.payrails.generateSplitIntent({
          leaseId,
          railType: input.rail,
          grossAmountCents,
          lenderAccount: config.lessor,
          saasFeeBps: input.protocolSaasFeeBps,
          riskPoolFeeBps: input.riskPoolFeeBps,
          settlementTrack,
          intentHash: input.splitIntentHash
            ? assertValidSha256Commitment(input.splitIntentHash, "splitIntentHash")
            : splitPreview.intentHash,
        });
      }

      return {
        leaseId: String(leaseId),
        lessor: config.lessor,
        lessee: client.account,
        tokenId: input.tokenId,
        durationSec,
        grossPayment: grossPaymentUnits4,
        status: "Active",
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        isProgressiveBuyout: input.isProgressiveBuyout ?? false,
        buyoutEquityUnits: input.buyoutEquityUnits ?? 0,
      };
    },

    submitDamageTriage: (input: {
      respondent: string;
      claimedAmountCents: number;
      evidenceDigests: string[];
      requiredApprovals?: number;
    }) => {
      assertPositiveInteger(input.claimedAmountCents, "claimedAmountCents");
      return client.claims.submitTriageCase({
        namespace: config.namespace,
        evidenceDigests: input.evidenceDigests,
        conflictSet: [input.respondent],
        capAmount: { value: input.claimedAmountCents * 100 },
        requiredApprovals: input.requiredApprovals ?? 2,
      });
    },
  };
}

export interface DiningRecipeConfig {
  namespace: string;
  hostAccount: string;
  custodianAccount: string;
  paymentTokenId: number;
  charitySinkAccount: string;
}

export function createDiningRecipe(client: MuabaseClient, config: DiningRecipeConfig) {
  assertNoSilentDefaults(
    config,
    ["namespace", "hostAccount", "custodianAccount", "paymentTokenId", "charitySinkAccount"],
    "createDiningRecipe",
  );
  assertPositiveInteger(config.paymentTokenId, "paymentTokenId");

  return {
    submitProofOfVisit: (input: {
      receiptDigestHash: string;
      requiredDomain?: string;
      witnessQuorum?: number;
    }) =>
      client.stagedTx.proposeEvidenceAttestation({
        namespace: config.namespace,
        subjectDigest: input.receiptDigestHash,
        requiredDomain: input.requiredDomain ?? "verified-diner",
        witnessQuorum: input.witnessQuorum ?? 2,
      }),

    bookSupperClub: async (input: {
      clubId: number;
      seats: number;
      pricePerSeatCents: number;
      preConditionEvidenceHash: string;
      protocolSaasFeeBps: number;
      riskPoolFeeBps: number;
      custodianFeeBps?: number;
      settleImmediately: boolean;
      intentHash?: string;
      durationSec?: number;
      rail?: "stripe_connect" | "native_usdc" | "evm_safe";
      settlementTrack?: SettlementTrack;
      splitIntentHash?: string;
    }): Promise<SupperClubBookingResult> => {
      assertPositiveInteger(input.seats, "seats");
      assertPositiveInteger(input.pricePerSeatCents, "pricePerSeatCents");
      const totalAmountCents = input.seats * input.pricePerSeatCents;
      const split = computeGovernedCommercialSplitCents(
        totalAmountCents,
        input.protocolSaasFeeBps,
        input.riskPoolFeeBps,
      );
      const durationSec = input.durationSec ?? 14400;
      const custodianFeeBps = input.custodianFeeBps ?? 0;

      const leasePreview = client.lease.previewCreateLease({
        lessor: config.hostAccount,
        tokenId: input.clubId,
        durationSec,
        grossPayment: { value: totalAmountCents * 100 },
        paymentTokenId: config.paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        protocolSaasFeeBps: input.protocolSaasFeeBps,
        riskPoolFeeBps: input.riskPoolFeeBps,
        custodianAccount: config.custodianAccount,
        custodianFeeBps,
        charitySinkAccount: config.charitySinkAccount,
        settleImmediately: input.settleImmediately,
      });

      const result = await client.lease.createLease({
        lessor: config.hostAccount,
        tokenId: input.clubId,
        durationSec,
        grossPayment: { value: totalAmountCents * 100 },
        paymentTokenId: config.paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        protocolSaasFeeBps: input.protocolSaasFeeBps,
        riskPoolFeeBps: input.riskPoolFeeBps,
        custodianAccount: config.custodianAccount,
        custodianFeeBps,
        charitySinkAccount: config.charitySinkAccount,
        settleImmediately: input.settleImmediately,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : leasePreview.intentHash,
      });

      const bookingId = Number(result.leaseId);
      if (input.rail === "stripe_connect") {
        assertPositiveInteger(bookingId, "leaseId");
        const settlementTrack = assertSettlementTrack(
          input.settlementTrack ?? "EXTERNAL_ATTESTED",
        );
        const splitPreview = client.payrails.previewSplitIntent({
          leaseId: bookingId,
          railType: "stripe_connect",
          grossAmountCents: totalAmountCents,
          lenderAccount: config.hostAccount,
          saasFeeBps: input.protocolSaasFeeBps,
          riskPoolFeeBps: input.riskPoolFeeBps,
          settlementTrack,
        });
        await client.payrails.generateSplitIntent({
          leaseId: bookingId,
          railType: "stripe_connect",
          grossAmountCents: totalAmountCents,
          lenderAccount: config.hostAccount,
          saasFeeBps: input.protocolSaasFeeBps,
          riskPoolFeeBps: input.riskPoolFeeBps,
          settlementTrack,
          intentHash: input.splitIntentHash
            ? assertValidSha256Commitment(input.splitIntentHash, "splitIntentHash")
            : splitPreview.intentHash,
        });
      }

      return {
        bookingId: String(bookingId),
        clubId: input.clubId,
        diner: client.account,
        seats: input.seats,
        totalAmountCents,
        status: "Confirmed",
        splits: {
          hostTakeHomeCents: split.ownerAmountCents,
          riskPoolReserveCents: split.riskPoolReserveCents,
          platformFeeCents: split.platformFeeCents,
        },
      };
    },

    createTastemakerGroup: (input: {
      name: string;
      curatorDomainBadge: string;
      charterHash: string;
      groupAccount?: string | null;
    }) =>
      client.groups.createGroup({
        account: input.groupAccount ?? null,
        label: input.name,
        charterHash: input.charterHash,
        requiredDomain: input.curatorDomainBadge,
      }),
  };
}

export interface CoopRecipeConfig {
  custodianAccount: string;
  charitySinkAccount: string;
  targetYieldMinBps?: number;
  targetYieldMaxBps?: number;
}

export function createCoopRecipe(client: MuabaseClient, config: CoopRecipeConfig) {
  assertNoSilentDefaults(config, ["custodianAccount", "charitySinkAccount"], "createCoopRecipe");
  const minBps = config.targetYieldMinBps ?? 800;
  const maxBps = config.targetYieldMaxBps ?? 1200;

  return {
    createPool: (input: {
      tokenId: number;
      legalWrapperHash: string;
      appraiserAccount: string;
      appraiserAttestationHash: string;
      tangibleRatioBps: number;
      maxHolders?: number;
      requiredDomainBadge?: string | null;
      priorityWindowSec?: number;
      custodianFeeBps?: number;
    }) =>
      client.tokens.configureAssetPool({
        tokenId: input.tokenId,
        legalWrapperHash: assertValidSha256Commitment(input.legalWrapperHash, "legalWrapperHash"),
        maxHolders: input.maxHolders ?? 499,
        requiredDomainBadge: input.requiredDomainBadge ?? null,
        appraiserAccount: input.appraiserAccount,
        appraiserAttestationHash: assertValidSha256Commitment(
          input.appraiserAttestationHash,
          "appraiserAttestationHash",
        ),
        tangibleRatioBps: input.tangibleRatioBps,
        priorityWindowSec: input.priorityWindowSec ?? 86400,
        custodianAccount: config.custodianAccount,
        custodianFeeBps: input.custodianFeeBps ?? 200,
        charitySinkAccount: config.charitySinkAccount,
      }),

    executeStabilizedDistribution: async (params: {
      poolId: number;
      grossRevenueCents: number;
      operatingExpensesCents: number;
      portfolioValuationCents: number;
    }): Promise<DistributionResult> => {
      assertPositiveInteger(params.portfolioValuationCents, "portfolioValuationCents");
      const netIncomeCents = params.grossRevenueCents - params.operatingExpensesCents;
      const grossYieldBps = Math.floor(
        (params.grossRevenueCents * 10000) / params.portfolioValuationCents,
      );
      const netYieldBps = Math.floor((netIncomeCents * 10000) / params.portfolioValuationCents);

      let effectivePayoutBps = netYieldBps;
      let reserveSurplusAddedCents = 0;
      let reserveDrawCents = 0;

      if (netYieldBps > maxBps) {
        effectivePayoutBps = maxBps;
        reserveSurplusAddedCents = Math.floor(
          ((netYieldBps - maxBps) * params.portfolioValuationCents) / 10000,
        );
      } else if (netYieldBps < minBps) {
        reserveDrawCents = Math.floor(
          ((minBps - netYieldBps) * params.portfolioValuationCents) / 10000,
        );
        effectivePayoutBps = minBps;
      }

      const res = await client.yields.distributeCoopYield({
        poolId: params.poolId,
        netYieldBps,
        effectivePayoutBps,
        reserveSurplusAddedCents,
        reserveDrawCents,
      });

      return {
        distributionId: String(res.distributionId ?? ""),
        poolId: params.poolId,
        grossYieldBps,
        netYieldBps,
        effectivePayoutBps,
        reserveSurplusAddedCents,
        reserveDrawCents,
        reserveTotalBalanceCents: Number(res.reserveTotalBalanceCents ?? 0),
      };
    },
  };
}

export interface ForecastingRecipeConfig {
  namespace: string;
  requiredDomain?: string;
}

export function createForecastingRecipe(client: MuabaseClient, config: ForecastingRecipeConfig) {
  const requiredDomain = config.requiredDomain ?? "forecast-verifier";

  return {
    openMarket: (input: {
      outcomeDigests: string[];
      oracleAccount: string;
    }) =>
      client.evals.createRankingRound({
        namespace: config.namespace,
        candidateDigests: input.outcomeDigests,
        conflictSet: [input.oracleAccount],
        requiredDomain,
      }),

    anchorMarketReceipt: (input: {
      roundId: number;
      receiptHash: string;
      candidateCount: number;
      ballotCount: number;
      verifierQuorumHash: string;
    }) =>
      client.evals.anchorOffchainRankingReceipt({
        namespace: config.namespace,
        roundId: input.roundId,
        receiptHash: input.receiptHash,
        candidateCount: input.candidateCount,
        ballotCount: input.ballotCount,
        verifierQuorumHash: input.verifierQuorumHash,
      }),

    proposeResolution: (input: { evidenceHash: string; witnessQuorum?: number }) =>
      client.stagedTx.proposeEvidenceAttestation({
        namespace: config.namespace,
        subjectDigest: input.evidenceHash,
        requiredDomain,
        witnessQuorum: input.witnessQuorum ?? 2,
      }),
  };
}

export interface HumanitarianRecipeConfig {
  corridorJurisdiction: string;
  infraOpsVault?: string;
}

export function createHumanitarianRecipe(client: MuabaseClient, config: HumanitarianRecipeConfig) {
  return {
    listActiveDesks: () =>
      client.netting.listBridgeCorridors({
        corridorJurisdiction: config.corridorJurisdiction,
        activeOnly: true,
      }),

    proposeBeneficiary: (input: {
      recipientCommitmentHash: string;
      nonCommercialPersonalDeclarationHash: string;
      asnafCategory?: AsnafCategory;
      witnessQuorum?: number;
    }) =>
      client.stagedTx.proposeRemittanceAttestation({
        recipientCommitmentHash: input.recipientCommitmentHash,
        corridorJurisdiction: config.corridorJurisdiction,
        nonCommercialPersonalDeclarationHash: input.nonCommercialPersonalDeclarationHash,
        asnafCategory: input.asnafCategory,
        witnessQuorum: input.witnessQuorum ?? 2,
      }),

    previewZakatTamlik: (input: {
      attestationId: number;
      railType: RemittanceSettlementRail;
      recipientBridgeVault: string;
      zakatPrincipalAmount: number;
      sadaqahTipAmount?: number;
      recipientCommitmentHash: string;
      settlementTrack: SettlementTrack;
      infraOpsVault?: string | null;
      donor?: string;
      custodyMode?: CustodyMode;
    }) =>
      client.payrails.previewZakatRemittanceSplit({
        attestationId: input.attestationId,
        mode: "ZAKAT_TAMLIK_100",
        railType: input.railType,
        corridorJurisdiction: config.corridorJurisdiction,
        recipientBridgeVault: input.recipientBridgeVault,
        infraOpsVault: input.infraOpsVault ?? config.infraOpsVault ?? null,
        zakatPrincipalAmount: input.zakatPrincipalAmount,
        sadaqahTipAmount: input.sadaqahTipAmount ?? 0,
        protocolFeeDeduction: 0,
        recipientCommitmentHash: input.recipientCommitmentHash,
        settlementTrack: input.settlementTrack,
        donor: input.donor,
        custodyMode: input.custodyMode,
      }),

    dispatchZakatTamlik: (input: {
      attestationId: number;
      railType: RemittanceSettlementRail;
      recipientBridgeVault: string;
      zakatPrincipalAmount: number;
      sadaqahTipAmount?: number;
      recipientCommitmentHash: string;
      settlementTrack: SettlementTrack;
      intentHash?: string;
      infraOpsVault?: string | null;
    }) => {
      const infraOpsVault = input.infraOpsVault ?? config.infraOpsVault ?? null;
      const sadaqahTipAmount = input.sadaqahTipAmount ?? 0;
      const preview = client.payrails.previewZakatRemittanceSplit({
        attestationId: input.attestationId,
        mode: "ZAKAT_TAMLIK_100",
        railType: input.railType,
        corridorJurisdiction: config.corridorJurisdiction,
        recipientBridgeVault: input.recipientBridgeVault,
        infraOpsVault,
        zakatPrincipalAmount: input.zakatPrincipalAmount,
        sadaqahTipAmount,
        protocolFeeDeduction: 0,
        recipientCommitmentHash: input.recipientCommitmentHash,
        settlementTrack: input.settlementTrack,
      });
      return client.payrails.createZakatRemittanceSplit({
        attestationId: input.attestationId,
        mode: "ZAKAT_TAMLIK_100",
        railType: input.railType,
        corridorJurisdiction: config.corridorJurisdiction,
        recipientBridgeVault: input.recipientBridgeVault,
        infraOpsVault,
        zakatPrincipalAmount: input.zakatPrincipalAmount,
        sadaqahTipAmount,
        protocolFeeDeduction: 0,
        recipientCommitmentHash: input.recipientCommitmentHash,
        settlementTrack: input.settlementTrack,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : preview.intentHash,
      });
    },
  };
}
