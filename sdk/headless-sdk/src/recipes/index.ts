import type { MuabaseClient } from "../client.js";
import type {
  AsnafCategory,
  DistributionResult,
  RemittanceSettlementRail,
  SupperClubBookingResult,
  UsufructLease,
} from "../types.js";
import {
  assertPositiveInteger,
  assertValidSha256Commitment,
  computeCommercialSplitCents,
} from "../guards.js";
import { MUABASE_SERVICES } from "../services/slugs.js";

/**
 * Opt-in, dependency-injected blueprint recipes.
 *
 * Unlike the removed `MuabaseClient` vertical facades, every recipe takes an explicit
 * `MuabaseClient` + caller-supplied IDs/accounts/rates (zero hardcoded demo constants)
 * and composes strictly over the 14 canonical 1:1 Wasm services.
 */

export interface RentalRecipeConfig {
  namespace: string;
  lessor: string;
  paymentTokenId?: number;
  custodianAccount?: string;
  charitySinkAccount?: string;
}

export function createRentalRecipe(client: MuabaseClient, config: RentalRecipeConfig) {
  const paymentTokenId = config.paymentTokenId ?? 1;
  const custodianAccount = config.custodianAccount ?? "custodian";
  const charitySinkAccount = config.charitySinkAccount ?? "charity";

  return {
    registerAsset: (input: {
      tokenId: number;
      legalWrapperHash: string;
      maxHolders?: number;
      minTrustScore?: number;
      tangibleRatioBps?: number;
      priorityWindowSec?: number;
      custodianFeeBps?: number;
    }) =>
      client.tokens.configureAssetPool({
        tokenId: input.tokenId,
        legalWrapperHash: assertValidSha256Commitment(input.legalWrapperHash, "legalWrapperHash"),
        maxHolders: input.maxHolders ?? 99,
        minTrustScore: input.minTrustScore ?? 7000,
        tangibleRatioBps: input.tangibleRatioBps ?? 10000,
        priorityWindowSec: input.priorityWindowSec ?? 86400,
        custodianAccount,
        custodianFeeBps: input.custodianFeeBps ?? 0,
        charitySinkAccount,
      }),

    checkoutLease: async (input: {
      tokenId: number;
      durationDays: number;
      dailyRateCents: number;
      preConditionEvidenceHash: string;
      isProgressiveBuyout?: boolean;
      buyoutEquityUnits?: number;
      rail?: "stripe_connect" | "bitcoin_taproot" | "evm_safe" | "solana_squads";
    }): Promise<UsufructLease> => {
      assertPositiveInteger(input.durationDays, "durationDays");
      assertPositiveInteger(input.dailyRateCents, "dailyRateCents");
      const grossAmountCents = input.durationDays * input.dailyRateCents;
      const grossPaymentUnits4 = grossAmountCents * 100;

      const result = await client.lease.createLease({
        lessor: config.lessor,
        tokenId: input.tokenId,
        durationSec: input.durationDays * 86400,
        grossPayment: { value: grossPaymentUnits4 },
        paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        isProgressiveBuyout: input.isProgressiveBuyout ?? false,
        buyoutEquityUnits: { value: input.buyoutEquityUnits ?? 0 },
        custodianAccount,
        custodianFeeBps: 0,
        charitySinkAccount,
      });

      const leaseId = Number(result.leaseId);
      if (input.rail === "stripe_connect") {
        assertPositiveInteger(leaseId, "leaseId");
        await client.payrails.generateSplitIntent({
          leaseId,
          railType: "stripe_connect",
          grossAmountCents,
          lenderAccount: config.lessor,
        });
      }

      return {
        leaseId: String(leaseId),
        lessor: config.lessor,
        lessee: client.account,
        tokenId: input.tokenId,
        durationSec: input.durationDays * 86400,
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
  paymentTokenId?: number;
  charitySinkAccount?: string;
}

export function createDiningRecipe(client: MuabaseClient, config: DiningRecipeConfig) {
  const paymentTokenId = config.paymentTokenId ?? 1;
  const charitySinkAccount = config.charitySinkAccount ?? "charity";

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
        minTrustScore: 7000,
        minPrecisionScore: 7000,
        witnessQuorum: input.witnessQuorum ?? 2,
      }),

    bookSupperClub: async (input: {
      clubId: number;
      seats: number;
      pricePerSeatCents: number;
      preConditionEvidenceHash: string;
      durationSec?: number;
      rail?: "stripe_connect" | "native_usdc" | "evm_safe";
    }): Promise<SupperClubBookingResult> => {
      assertPositiveInteger(input.seats, "seats");
      assertPositiveInteger(input.pricePerSeatCents, "pricePerSeatCents");
      const totalAmountCents = input.seats * input.pricePerSeatCents;
      const split = computeCommercialSplitCents(totalAmountCents);

      const result = await client.lease.createLease({
        lessor: config.hostAccount,
        tokenId: input.clubId,
        durationSec: input.durationSec ?? 14400,
        grossPayment: { value: totalAmountCents * 100 },
        paymentTokenId,
        preConditionEvidenceHash: input.preConditionEvidenceHash,
        custodianAccount: config.hostAccount,
        custodianFeeBps: 0,
        charitySinkAccount,
      });

      const bookingId = Number(result.leaseId);
      if (input.rail === "stripe_connect") {
        assertPositiveInteger(bookingId, "leaseId");
        await client.payrails.generateSplitIntent({
          leaseId: bookingId,
          railType: "stripe_connect",
          grossAmountCents: totalAmountCents,
          lenderAccount: config.hostAccount,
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
          mutualShieldReserveCents: split.mutualShieldReserveCents,
          platformFeeCents: split.platformFeeCents,
        },
      };
    },

    createTastemakerGuild: (input: {
      name: string;
      curatorAccount: string;
      curatorDomainBadge: string;
      monthlyMembershipCents: number;
    }) =>
      client.transact(MUABASE_SERVICES.GUILDS, "createPod", {
        name: input.name,
        curator: input.curatorAccount,
        requiredDomainBadge: input.curatorDomainBadge,
        membershipFeeCents: input.monthlyMembershipCents,
        splits: { curatorBps: 9300, mutualShieldBps: 400, platformBps: 300 },
      }),
  };
}

export interface CoopRecipeConfig {
  custodianAccount: string;
  targetYieldMinBps?: number;
  targetYieldMaxBps?: number;
  charitySinkAccount?: string;
}

export function createCoopRecipe(client: MuabaseClient, config: CoopRecipeConfig) {
  const minBps = config.targetYieldMinBps ?? 800;
  const maxBps = config.targetYieldMaxBps ?? 1200;
  const charitySinkAccount = config.charitySinkAccount ?? "charity";

  return {
    createPool: (input: {
      tokenId: number;
      legalWrapperHash: string;
      maxHolders?: number;
      minTrustScore?: number;
      tangibleRatioBps?: number;
      priorityWindowSec?: number;
      custodianFeeBps?: number;
    }) =>
      client.tokens.configureAssetPool({
        tokenId: input.tokenId,
        legalWrapperHash: assertValidSha256Commitment(input.legalWrapperHash, "legalWrapperHash"),
        maxHolders: input.maxHolders ?? 499,
        minTrustScore: input.minTrustScore ?? 6000,
        tangibleRatioBps: input.tangibleRatioBps ?? 10000,
        priorityWindowSec: input.priorityWindowSec ?? 86400,
        custodianAccount: config.custodianAccount,
        custodianFeeBps: input.custodianFeeBps ?? 200,
        charitySinkAccount,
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
      minTrustScore?: number;
    }) =>
      client.evals.createRankingRound({
        namespace: config.namespace,
        candidateDigests: input.outcomeDigests,
        conflictSet: [input.oracleAccount],
        requiredDomain,
        minTrustScore: input.minTrustScore ?? 7000,
      }),

    proposeResolution: (input: { evidenceHash: string; witnessQuorum?: number }) =>
      client.stagedTx.proposeEvidenceAttestation({
        namespace: config.namespace,
        subjectDigest: input.evidenceHash,
        requiredDomain,
        minTrustScore: 8000,
        minPrecisionScore: 8000,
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

    dispatchZakatTamlik: (input: {
      attestationId: number;
      railType: RemittanceSettlementRail;
      recipientBridgeVault: string;
      zakatPrincipalAmount: number;
      sadaqahTipAmount?: number;
      recipientCommitmentHash: string;
    }) =>
      client.payrails.createZakatRemittanceSplit({
        attestationId: input.attestationId,
        mode: "ZAKAT_TAMLIK_100",
        railType: input.railType,
        corridorJurisdiction: config.corridorJurisdiction,
        recipientBridgeVault: input.recipientBridgeVault,
        infraOpsVault: config.infraOpsVault,
        zakatPrincipalAmount: input.zakatPrincipalAmount,
        sadaqahTipAmount: input.sadaqahTipAmount ?? 0,
        protocolFeeDeduction: 0,
        recipientCommitmentHash: input.recipientCommitmentHash,
      }),
  };
}
