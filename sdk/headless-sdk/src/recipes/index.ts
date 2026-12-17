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
  assertNonNegativeInteger,
  assertPositiveInteger,
  assertSettlementTrack,
  assertValidSha256Commitment,
  computeGovernedCommercialSplitCents,
} from "../guards.js";
import { previewIntent } from "../intent.js";
import { computeSha256Hex } from "../privacy.js";

/**
 * Opt-in, dependency-injected blueprint recipes for Muabase.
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
    fingerprintEvidence: (payload: Uint8Array | string): Promise<string> => computeSha256Hex(payload),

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

    previewCheckout: (input: {
      tokenId: number;
      durationDays: number;
      dailyRateCents: number;
      preConditionEvidenceHash: string;
      protocolSaasFeeBps: number;
      riskPoolFeeBps: number;
      custodianFeeBps?: number;
      settleImmediately: boolean;
      custodyMode?: CustodyMode;
      isProgressiveBuyout?: boolean;
      buyoutEquityUnits?: number;
      rail?: "stripe_connect" | "bitcoin_taproot" | "evm_safe" | "solana_squads";
      settlementTrack?: SettlementTrack;
    }) => {
      assertPositiveInteger(input.durationDays, "durationDays");
      assertPositiveInteger(input.dailyRateCents, "dailyRateCents");
      const grossAmountCents = input.durationDays * input.dailyRateCents;
      const durationSec = input.durationDays * 86400;
      const custodianFeeBps = input.custodianFeeBps ?? 0;
      const split = computeGovernedCommercialSplitCents(
        grossAmountCents,
        input.protocolSaasFeeBps,
        input.riskPoolFeeBps,
      );
      const custodianShareCents = Math.floor((grossAmountCents * custodianFeeBps) / 10000);

      const leasePreview = client.lease.previewCreateLease({
        lessor: config.lessor,
        tokenId: input.tokenId,
        durationSec,
        grossPayment: { value: grossAmountCents * 100 },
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

      const splitPreview = input.rail
        ? client.payrails.previewSplitIntent({
            leaseId: 1,
            railType: input.rail,
            grossAmountCents,
            lenderAccount: config.lessor,
            saasFeeBps: input.protocolSaasFeeBps,
            riskPoolFeeBps: input.riskPoolFeeBps,
            settlementTrack: assertSettlementTrack(
              input.settlementTrack ??
                (input.rail === "stripe_connect" ? "EXTERNAL_ATTESTED" : "CUSTODIAL_ATOMIC"),
            ),
          })
        : undefined;

      return {
        grossAmountCents,
        splits: {
          ownerTakeHomeCents: split.ownerAmountCents - custodianShareCents,
          riskPoolReserveCents: split.riskPoolReserveCents,
          platformFeeCents: split.platformFeeCents,
        },
        leasePreview,
        splitPreview,
      };
    },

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

    confirmCleanReturn: async (input: {
      leaseId: number | string;
      postConditionEvidenceHash?: string;
      postConditionBytes?: Uint8Array | string;
    }) => {
      const leaseId = typeof input.leaseId === "number" ? input.leaseId : Number(input.leaseId);
      assertPositiveInteger(leaseId, "leaseId");
      let postConditionEvidenceHash = input.postConditionEvidenceHash;
      if (!postConditionEvidenceHash) {
        if (input.postConditionBytes === undefined) {
          throw new Error(
            "confirmCleanReturn requires either postConditionEvidenceHash or postConditionBytes",
          );
        }
        postConditionEvidenceHash = await computeSha256Hex(input.postConditionBytes);
      }
      return client.lease.confirmCleanReturn({
        leaseId,
        postConditionEvidenceHash,
      });
    },

    processLateOrDamagedReturn: (input: {
      leaseId: number | string;
      repairCostCents: number;
      latePenaltyCents: number;
      postConditionEvidenceHash: string;
      borrowerAgreed: boolean;
      triageCaseId?: number | null;
    }) => {
      const leaseId = typeof input.leaseId === "number" ? input.leaseId : Number(input.leaseId);
      assertPositiveInteger(leaseId, "leaseId");
      assertNonNegativeInteger(input.repairCostCents, "repairCostCents");
      assertNonNegativeInteger(input.latePenaltyCents, "latePenaltyCents");
      return client.lease.processLateReturn({
        leaseId,
        actualCost: { value: input.repairCostCents * 100 },
        lateDeterrentPenalty: { value: input.latePenaltyCents * 100 },
        postConditionEvidenceHash: input.postConditionEvidenceHash,
        triageCaseId: input.triageCaseId ?? null,
        lesseeCoSigned: input.borrowerAgreed,
      });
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
    submitProofOfVisit: async (input: {
      receiptDigestHash?: string;
      receiptBytes?: Uint8Array | string;
      venueAccount?: string;
      requiredDomain?: string;
      witnessQuorum?: number;
    }) => {
      let subjectDigest = input.receiptDigestHash;
      if (!subjectDigest) {
        if (input.receiptBytes === undefined) {
          throw new Error("submitProofOfVisit requires either receiptDigestHash or receiptBytes");
        }
        subjectDigest = await computeSha256Hex(input.receiptBytes);
      }
      return client.stagedTx.proposeEvidenceAttestation({
        namespace: config.namespace,
        subjectDigest,
        requiredDomain: input.requiredDomain ?? "verified-diner",
        witnessQuorum: input.witnessQuorum ?? 2,
        conflictSet: input.venueAccount ? [input.venueAccount] : [],
      });
    },

    fingerprintVenue: async (venue: {
      slug: string;
      name: string;
      city: string;
      photoSha256?: string | null;
    }): Promise<string> => {
      const slug = venue.slug?.trim();
      const name = venue.name?.trim();
      const city = venue.city?.trim();
      if (!slug || !name || !city) {
        throw new Error("fingerprintVenue requires non-empty slug, name, and city");
      }
      return computeSha256Hex(
        JSON.stringify({
          city,
          name,
          photoSha256: venue.photoSha256 ?? null,
          slug,
        }),
      );
    },

    openRankingRound: (input: {
      venueIds: string[];
      requiredBadge?: string | null;
      excludedAccounts?: string[];
    }) =>
      client.evals.createRankingRound({
        namespace: config.namespace,
        candidateDigests: input.venueIds,
        requiredDomain: input.requiredBadge === undefined ? "verified-diner" : input.requiredBadge,
        conflictSet: input.excludedAccounts ?? [],
      }),

    recordHeadToHeadVote: (input: {
      roundId: number;
      preferredVenueId: string;
      comparedVenueId: string;
      receiptHash?: string | null;
    }) =>
      client.evals.recordPairwiseVote({
        roundId: input.roundId,
        winnerDigest: input.preferredVenueId,
        loserDigest: input.comparedVenueId,
        evidenceDigest: input.receiptHash ?? null,
      }),

    finalizeRankingRound: (roundId: number) => client.evals.finalizeRankingRound(roundId),

    createCollaborativeGuide: async (input: {
      guideAccount: string;
      name: string;
      charterText: string;
      editors: string[];
      requiredApprovals?: number;
      editorBadge?: string;
      intentHash?: string;
    }) => {
      const name = input.name?.trim();
      if (!name) {
        throw new Error("createCollaborativeGuide requires a non-empty name");
      }
      const charterHash = await computeSha256Hex(input.charterText);
      const editorBadge = input.editorBadge ?? "verified-diner";
      const groupId = await client.groups.createGroup({
        account: input.guideAccount,
        parentGroupId: null,
        label: name,
        charterHash,
        requiredDomain: editorBadge,
        endsAt: null,
      });
      const circleId = await client.groups.createCircle({
        parentGroupId: groupId,
        namespace: config.namespace,
        label: `${name} Editors`,
        mandateHash: charterHash,
        lifecycle: "standing",
        minSize: 3,
        maxSize: 7,
        quorumThreshold: input.requiredApprovals ?? 2,
        requiredDomain: editorBadge,
        initialMembers: input.editors,
      });
      const permissionPreview = client.groups.previewBindAuthPolicy({
        account: input.guideAccount,
        serviceName: "evals",
        methodName: "finalizeRankingRound",
        circleId,
      });
      await client.groups.bindAuthPolicy({
        account: input.guideAccount,
        serviceName: "evals",
        methodName: "finalizeRankingRound",
        circleId,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : permissionPreview.intentHash,
      });
      return { groupId, circleId, permissionPreview };
    },

    previewSupperClubBooking: (input: {
      clubId: number;
      seats: number;
      pricePerSeatCents: number;
      preConditionEvidenceHash: string;
      protocolSaasFeeBps: number;
      riskPoolFeeBps: number;
      custodianFeeBps?: number;
      settleImmediately: boolean;
      durationSec?: number;
      rail?: "stripe_connect" | "evm_safe";
      settlementTrack?: SettlementTrack;
    }) => {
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

      const splitPreview = input.rail
        ? client.payrails.previewSplitIntent({
            leaseId: 1,
            railType: input.rail,
            grossAmountCents: totalAmountCents,
            lenderAccount: config.hostAccount,
            saasFeeBps: input.protocolSaasFeeBps,
            riskPoolFeeBps: input.riskPoolFeeBps,
            settlementTrack: assertSettlementTrack(
              input.settlementTrack ??
                (input.rail === "stripe_connect" ? "EXTERNAL_ATTESTED" : "CUSTODIAL_ATOMIC"),
            ),
          })
        : undefined;

      return {
        totalAmountCents,
        splits: {
          hostTakeHomeCents: split.ownerAmountCents,
          riskPoolReserveCents: split.riskPoolReserveCents,
          platformFeeCents: split.platformFeeCents,
        },
        leasePreview,
        splitPreview,
      };
    },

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

    cancelSupperClubBooking: (input: {
      bookingId: number | string;
      kitchenPrepCostCents: number;
      noShowPenaltyCents: number;
      postConditionEvidenceHash: string;
      dinerAgreed: boolean;
      triageCaseId?: number | null;
    }) => {
      const leaseId =
        typeof input.bookingId === "number" ? input.bookingId : Number(input.bookingId);
      assertPositiveInteger(leaseId, "bookingId");
      assertNonNegativeInteger(input.kitchenPrepCostCents, "kitchenPrepCostCents");
      assertNonNegativeInteger(input.noShowPenaltyCents, "noShowPenaltyCents");
      return client.lease.processLateReturn({
        leaseId,
        actualCost: { value: input.kitchenPrepCostCents * 100 },
        lateDeterrentPenalty: { value: input.noShowPenaltyCents * 100 },
        postConditionEvidenceHash: input.postConditionEvidenceHash,
        triageCaseId: input.triageCaseId ?? null,
        lesseeCoSigned: input.dinerAgreed,
      });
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

    lockPrincipalPolicy: async (input: {
      poolAccount: string;
      yieldAccount: string;
      approvedInvestments: string[];
      intentHash?: string;
    }) => {
      const preview = client.authDelg.previewSetEndowmentPolicy({
        account: input.poolAccount,
        yield_account: input.yieldAccount,
        approved_investments: input.approvedInvestments,
      });
      const result = await client.authDelg.setEndowmentPolicy({
        account: input.poolAccount,
        yield_account: input.yieldAccount,
        approved_investments: input.approvedInvestments,
        intent_hash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : preview.intentHash,
      });
      return { preview, result };
    },

    previewMemberDeposit: (input: { assetId: number; amountCents: number; depositor?: string }) =>
      client.custody.previewDeposit({
        custodian: config.custodianAccount,
        compartment: "WADIAH_DEPOSIT",
        assetId: input.assetId,
        amount: input.amountCents,
        depositor: input.depositor ?? client.account,
      }),

    depositMemberCapital: async (input: {
      assetId: number;
      amountCents: number;
      intentHash?: string;
    }) => {
      const preview = client.custody.previewDeposit({
        custodian: config.custodianAccount,
        compartment: "WADIAH_DEPOSIT",
        assetId: input.assetId,
        amount: input.amountCents,
        depositor: client.account,
      });
      const result = await client.custody.deposit({
        custodian: config.custodianAccount,
        compartment: "WADIAH_DEPOSIT",
        assetId: input.assetId,
        amount: input.amountCents,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : preview.intentHash,
      });
      return { preview, result };
    },

    openYieldStream: (input: { tokenId: number; halfLifeSeconds: number }) =>
      client.yields.create({
        tokenId: input.tokenId,
        halfLifeSeconds: input.halfLifeSeconds,
      }),

    executeStabilizedDistribution: async (params: {
      poolId: number;
      streamNftId?: number;
      grossRevenueCents: number;
      operatingExpensesCents: number;
      portfolioValuationCents: number;
      reserveBalanceCents?: number;
    }): Promise<DistributionResult> => {
      assertPositiveInteger(params.poolId, "poolId");
      if (params.streamNftId !== undefined) {
        assertPositiveInteger(params.streamNftId, "streamNftId");
      }
      assertNonNegativeInteger(params.grossRevenueCents, "grossRevenueCents");
      assertNonNegativeInteger(params.operatingExpensesCents, "operatingExpensesCents");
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
        const rawDrawCents = Math.floor(
          ((minBps - netYieldBps) * params.portfolioValuationCents) / 10000,
        );
        if (params.reserveBalanceCents !== undefined) {
          assertNonNegativeInteger(params.reserveBalanceCents, "reserveBalanceCents");
          reserveDrawCents = Math.min(rawDrawCents, params.reserveBalanceCents);
          const actualPlusDraw = Math.max(0, netIncomeCents + reserveDrawCents);
          effectivePayoutBps = Math.floor((actualPlusDraw * 10000) / params.portfolioValuationCents);
        } else {
          reserveDrawCents = rawDrawCents;
          effectivePayoutBps = minBps;
        }
      }

      const distributableCents = Math.max(
        0,
        Math.floor((effectivePayoutBps * params.portfolioValuationCents) / 10000),
      );
      if (params.streamNftId !== undefined && distributableCents > 0) {
        await client.yields.deposit({
          nftId: params.streamNftId,
          amount: { value: distributableCents * 100 },
        });
      }

      const reserveTotalBalanceCents =
        params.reserveBalanceCents !== undefined
          ? params.reserveBalanceCents + reserveSurplusAddedCents - reserveDrawCents
          : reserveSurplusAddedCents;

      return {
        distributionId: params.streamNftId
          ? `stream-${params.streamNftId}-pool-${params.poolId}`
          : `pool-${params.poolId}`,
        poolId: params.poolId,
        ...(params.streamNftId !== undefined ? { streamNftId: params.streamNftId } : {}),
        grossYieldBps,
        netYieldBps,
        effectivePayoutBps,
        reserveSurplusAddedCents,
        reserveDrawCents,
        reserveTotalBalanceCents,
        distributableCents,
      };
    },

    claimYieldStream: (streamNftId: number) => client.yields.claim({ nftId: streamNftId }),

    registerTradeInvoice: (input: {
      debtor: string;
      tokenId: number;
      amountCents: number;
      dueDateSec: number;
      invoiceHash: string;
    }) =>
      client.netting.registerInvoice({
        debtor: input.debtor,
        tokenId: input.tokenId,
        grossAmount: { value: assertPositiveInteger(input.amountCents, "amountCents") * 100 },
        dueDateSec: input.dueDateSec,
        invoiceHash: input.invoiceHash,
      }),

    netReciprocalInvoices: (input: { invoice1Id: number; invoice2Id: number }) =>
      client.netting.executeBilateralNetting(input),
  };
}

export interface ForecastingRecipeConfig {
  namespace: string;
  requiredDomain?: string;
}

export function createForecastingRecipe(client: MuabaseClient, config: ForecastingRecipeConfig) {
  const requiredDomain = config.requiredDomain ?? "forecast-verifier";

  return {
    fingerprintOutcome: async (outcome: {
      marketSlug: string;
      label: string;
      resolutionCriteria: string;
    }): Promise<string> => {
      const marketSlug = outcome.marketSlug?.trim();
      const label = outcome.label?.trim();
      const resolutionCriteria = outcome.resolutionCriteria?.trim();
      if (!marketSlug || !label || !resolutionCriteria) {
        throw new Error(
          "fingerprintOutcome requires non-empty marketSlug, label, and resolutionCriteria",
        );
      }
      return computeSha256Hex(
        JSON.stringify({
          label,
          marketSlug,
          resolutionCriteria,
        }),
      );
    },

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

    recordConvictionVote: (input: {
      roundId: number;
      preferredOutcomeDigest: string;
      alternativeOutcomeDigest: string;
      researchDigest?: string | null;
    }) =>
      client.evals.recordPairwiseVote({
        roundId: input.roundId,
        winnerDigest: input.preferredOutcomeDigest,
        loserDigest: input.alternativeOutcomeDigest,
        evidenceDigest: input.researchDigest ?? null,
      }),

    finalizeMarketRanking: (roundId: number) => client.evals.finalizeRankingRound(roundId),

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

    lockPrincipalPosition: async (input: {
      custodian: string;
      assetId: number;
      principalCents: number;
      yieldStreamNftId?: number;
      yieldContributionCents?: number;
      intentHash?: string;
    }) => {
      const depositPreview = client.custody.previewDeposit({
        custodian: input.custodian,
        compartment: "WADIAH_DEPOSIT",
        assetId: input.assetId,
        amount: input.principalCents,
        depositor: client.account,
      });
      const custodyTx = await client.custody.deposit({
        custodian: input.custodian,
        compartment: "WADIAH_DEPOSIT",
        assetId: input.assetId,
        amount: input.principalCents,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : depositPreview.intentHash,
      });
      if (input.yieldStreamNftId && input.yieldContributionCents && input.yieldContributionCents > 0) {
        await client.yields.deposit({
          nftId: input.yieldStreamNftId,
          amount: {
            value:
              assertPositiveInteger(input.yieldContributionCents, "yieldContributionCents") * 100,
          },
        });
      }
      return {
        depositPreview,
        custodyTx,
        yieldStreamNftId: input.yieldStreamNftId ?? null,
      };
    },

    proposeResolution: (input: {
      evidenceHash: string;
      conflictAccounts?: string[];
      witnessQuorum?: number;
    }) =>
      client.stagedTx.proposeEvidenceAttestation({
        namespace: config.namespace,
        subjectDigest: input.evidenceHash,
        requiredDomain,
        witnessQuorum: input.witnessQuorum ?? 2,
        conflictSet: input.conflictAccounts ?? [],
      }),

    disburseResearchBounty: async (input: {
      attestationId: number;
      bountyId: number;
      recipientVault: string;
      payoutAmountCents: number;
      deliverableDigest: string;
      railType?: "evm_safe" | "stripe_connect" | "bitcoin_taproot" | "solana_squads";
      settlementTrack?: SettlementTrack;
      intentHash?: string;
    }) => {
      assertPositiveInteger(input.attestationId, "attestationId");
      assertPositiveInteger(input.bountyId, "bountyId");
      assertPositiveInteger(input.payoutAmountCents, "payoutAmountCents");
      const deliverableDigest = assertValidSha256Commitment(
        input.deliverableDigest,
        "deliverableDigest",
      );
      if (!input.recipientVault || input.recipientVault.trim().length === 0) {
        throw new Error("recipientVault must be a non-empty destination");
      }
      const railType = input.railType ?? "evm_safe";
      const settlementTrack = assertSettlementTrack(
        input.settlementTrack ??
          (railType === "stripe_connect" ? "EXTERNAL_ATTESTED" : "EXTERNAL_ATTESTED"),
      );
      const bountyPreview = previewIntent({
        service: "payrails",
        action: "createBountyPayoutSplit",
        custodyMode: settlementTrack === "CUSTODIAL_ATOMIC" ? "WADIAH_TRUST" : "SELF_CUSTODY",
        reversibility: "REVERSIBLE",
        params: {
          attestation_id: String(input.attestationId),
          bounty_id: String(input.bountyId),
          deliverable_digest: deliverableDigest,
          namespace: config.namespace,
          payout_amount_cents: String(input.payoutAmountCents),
          rail_type: railType,
          recipient_vault: input.recipientVault.trim(),
          settlement_track: settlementTrack,
        },
        flows: [
          {
            from: config.namespace,
            to: input.recipientVault.trim(),
            amount: input.payoutAmountCents,
            compartment: "WADIAH_DEPOSIT",
          },
        ],
      });
      const result = await client.payrails.createBountyPayoutSplit({
        attestationId: input.attestationId,
        namespace: config.namespace,
        bountyId: input.bountyId,
        railType,
        recipientVault: input.recipientVault.trim(),
        payoutAmountCents: input.payoutAmountCents,
        deliverableDigest,
        settlementTrack,
        intentHash: input.intentHash
          ? assertValidSha256Commitment(input.intentHash, "intentHash")
          : bountyPreview.intentHash,
      });
      return { bountyPreview, result };
    },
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
