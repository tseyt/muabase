import type {
  BookingCancellationInput,
  CheckoutLeaseInput,
  ClaimRewardResult,
  CoopPoolInput,
  CreateAssetInput,
  CreateMarketInput,
  DamageClaimInput,
  DistributionResult,
  MarketPosition,
  MarketResolutionInput,
  PairwiseComparisonInput,
  ProofOfVisitInput,
  RegisterRestaurantInput,
  RevenueReportInput,
  StakeAllocationInput,
  SupperClubBookingInput,
  SupperClubBookingResult,
  TastemakerGuildInput,
  UsufructLease,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger, computeCommercialSplitCents } from "../guards.js";
import { MUABASE_SERVICES } from "../services.js";

/**
 * Guild domain namespace
 */
export function createGuildDomain(rpc: MuabaseRpcTransport) {
  return {
    assets: {
      create: async (input: CreateAssetInput) => {
        return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", {
          config: {
            tokenId: 1042,
            legalWrapperHash: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
            maxHolders: input.maxHolders || 99,
            minTrustScore: input.minTrustScore ?? input.minAdalahScore ?? 7000,
            tangibleRatioBps: input.tangibleRatioBps || 10000,
            priorityWindowSec: input.priorityWindowSec ?? input.rofrWindowSec ?? 86400,
            custodianAccount: input.custodianAccount || "custodian",
            custodianFeeBps: input.custodianFeeBps || 0,
            charitySinkAccount: "charity",
          },
        });
      },
    },

    leases: {
      checkout: async (input: CheckoutLeaseInput): Promise<UsufructLease> => {
        const grossPayment = input.durationDays * 45 * 10000; // $45/day in precision 4
        const result = await rpc.transact(MUABASE_SERVICES.LEASE, "createLease", {
          lessor: "asset-owner",
          tokenId: input.assetId,
          nftId: null,
          durationSec: input.durationDays * 86400,
          grossPayment: { value: grossPayment },
          paymentTokenId: 1, // USD Stablecoin / USDC
          preConditionEvidenceHash: input.preConditionEvidenceHash,
          isProgressiveBuyout: input.isProgressiveBuyout || false,
          buyoutEquityUnits: { value: input.buyoutEquityUnits || 0 },
          custodianAccount: "custodian",
          custodianFeeBps: 0,
          charitySinkAccount: "charity",
        });

        // If paying via mainstream Stripe Connect fiat rail, trigger non-custodial destination split intent
        if (input.rail === "stripe_connect") {
          await rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateSplitIntent", {
            leaseId: result.leaseId || 101,
            railType: "stripe_connect",
            grossAmountCents: input.durationDays * 45 * 100, // cents
            lenderAccount: "asset-owner",
          });
        }

        return {
          leaseId: String(result.leaseId || 101),
          lessor: "asset-owner",
          lessee: rpc.account,
          tokenId: input.assetId,
          durationSec: input.durationDays * 86400,
          grossPayment,
          status: "Active",
          preConditionEvidenceHash: input.preConditionEvidenceHash,
          isProgressiveBuyout: input.isProgressiveBuyout || false,
          buyoutEquityUnits: input.buyoutEquityUnits || 0,
        };
      },

      confirmReturn: async (input: { leaseId: string; postConditionEvidenceHash: string }) => {
        return rpc.transact(MUABASE_SERVICES.LEASE, "confirmCleanReturn", {
          leaseId: parseInt(input.leaseId, 10),
          postConditionEvidenceHash: input.postConditionEvidenceHash,
        });
      },
    },

    claims: {
      submitEvidence: async (input: DamageClaimInput) => {
        return rpc.transact(MUABASE_SERVICES.CLAIMS, "submitTriageCase", {
          namespace: input.namespace || "fashion-guild",
          evidence_digests: [
            input.preConditionEvidenceHash,
            input.postConditionEvidenceHash,
            input.repairQuoteHash,
          ],
          conflict_set: [input.respondent || "renter-account"],
          cap_amount: { value: Math.round(input.claimedAmountUsd * 10000) },
          required_approvals: Math.max(2, input.requiredApprovals ?? 2),
        });
      },

      voteTriage: async (input: { caseId: string; approve: boolean; payoutUsd: number }) => {
        return rpc.transact(MUABASE_SERVICES.CLAIMS, "voteTriageCase", {
          case_id: parseInt(input.caseId, 10),
          approve: input.approve,
          approved_amount: { value: input.approve ? Math.round(input.payoutUsd * 10000) : 0 },
        });
      },
    },

    credit: {
      netInvoices: async (invoice1: string, invoice2: string) => {
        return rpc.transact(MUABASE_SERVICES.NETTING, "executeBilateralNetting", {
          invoice_1_id: parseInt(invoice1, 10),
          invoice_2_id: parseInt(invoice2, 10),
        });
      },
    },
  };
}

/**
 * Real Estate & Infrastructure Digital Cooperative namespace (MizanVest)
 */
export function createCoopDomain(rpc: MuabaseRpcTransport) {
  return {
    pools: {
      create: async (input: CoopPoolInput) => {
        return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", {
          config: {
            tokenId: 2001,
            legalWrapperHash: input.legalWrapperHash,
            maxHolders: 499,
            minTrustScore: 6000,
            tangibleRatioBps: input.tangibleRatioBps ?? 10000,
            priorityWindowSec: input.priorityWindowSec ?? 86400,
            custodianAccount: input.custodianAccount || "mizan-custodian",
            custodianFeeBps: 200, // 2% annual management fee
            charitySinkAccount: "charity",
          },
        });
      },

      reportRevenue: async (input: RevenueReportInput) => {
        return rpc.transact(MUABASE_SERVICES.YIELDS, "recordGrossRevenue", {
          poolId: input.poolId,
          source: input.source,
          grossAmountCents: input.grossAmountCents,
          operatingExpensesCents: input.operatingExpensesCents,
          evidenceHash: input.evidenceHash,
        });
      },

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

        if (netYieldBps > 1200) {
          // Outperformance: Cap distribution at 12%, excess routes to Yield Stabilization Fund
          effectivePayoutBps = 1200;
          reserveSurplusAddedCents = Math.floor(
            ((netYieldBps - 1200) * params.portfolioValuationCents) / 10000,
          );
        } else if (netYieldBps < 800) {
          // Underperformance: Draw from Yield Stabilization Fund up to 8% target floor
          reserveDrawCents = Math.floor(
            ((800 - netYieldBps) * params.portfolioValuationCents) / 10000,
          );
          effectivePayoutBps = 800;
        }

        const res = await rpc.transact(MUABASE_SERVICES.YIELDS, "distributeCoopYield", {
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
    },

    shares: {
      invest: async (input: { poolId: number; amountCents: number; rail?: string }) => {
        if (input.rail === "stripe_connect") {
          return await rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateInvestmentIntent", {
            poolId: input.poolId,
            amountCents: input.amountCents,
            railType: "stripe_connect",
            investorAccount: rpc.account,
          });
        }

        return await rpc.transact(MUABASE_SERVICES.TOKENS, "purchaseDigitalShares", {
          poolId: input.poolId,
          amountCents: input.amountCents,
          buyer: rpc.account,
        });
      },
    },
  };
}

/**
 * Ethical Forecasting & Ju'alah Knowledge Bounty namespace (Irfan.Markets)
 */
export function createForecastingDomain(rpc: MuabaseRpcTransport) {
  return {
    markets: {
      create: async (input: CreateMarketInput) => {
        const candidateDigests =
          input.outcomeDigests && input.outcomeDigests.length >= 2
            ? input.outcomeDigests
            : [input.descriptionHash, "0x" + "f".repeat(64)];
        return rpc.transact(MUABASE_SERVICES.EVALS, "createRankingRound", {
          namespace: input.namespace || "irfan-markets",
          candidate_digests: candidateDigests,
          conflict_set: [input.oracleAccount],
          required_domain: "forecast-verifier",
          min_trust_score: input.minTrustScore || 7000,
        });
      },

      resolve: async (input: MarketResolutionInput) => {
        return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeEvidenceAttestation", {
          namespace: input.namespace || "irfan-markets",
          subject_digest: input.evidenceHash,
          schema_hash: null,
          required_domain: input.requiredDomain ?? "forecast-verifier",
          min_trust_score: 8000,
          min_precision_score: 8000,
          witness_quorum: Math.max(2, input.witnessQuorum ?? 2),
          conflict_set: [],
        });
      },
    },

    vault: {
      allocateStake: async (input: StakeAllocationInput): Promise<MarketPosition> => {
        const result = await rpc.transact(MUABASE_SERVICES.YIELDS, "allocateYieldStake", {
          marketId: input.marketId,
          outcomeIndex: input.outcomeIndex,
          principalAmountUsd: input.principalAmountUsd,
          staker: rpc.account,
          rail: input.rail || "native_usdc",
        });

        return {
          positionId: String(result.positionId ?? ""),
          marketId: input.marketId,
          account: rpc.account,
          outcomeIndex: input.outcomeIndex,
          principalAmountUsd: input.principalAmountUsd,
          prizeShares: Math.round(input.principalAmountUsd * 86400),
          allocationTimestamp: Math.floor(Date.now() / 1000),
          status: "Active",
        };
      },

      claim: async (positionId: string): Promise<ClaimRewardResult> => {
        const res = await rpc.transact(MUABASE_SERVICES.YIELDS, "claimYieldReward", {
          position_id: parseInt(positionId, 10),
          claimer: rpc.account,
        });

        return {
          positionId,
          principalRefundUsd: res.principalRefundUsd, // 100% of user principal returned
          yieldPrizeRewardUsd: res.yieldPrizeRewardUsd ?? 0,
          skillPointsEarned: res.skillPointsEarned ?? 0,
        };
      },
    },
  };
}

/**
 * Social Restaurant Tracking & Tastemaker Guild namespace (Beli Challenger)
 */
export function createDiningDomain(rpc: MuabaseRpcTransport) {
  return {
    restaurants: {
      register: async (input: RegisterRestaurantInput) => {
        return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", {
          config: {
            tokenId: 3001,
            legalWrapperHash: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
            maxHolders: 10000,
            minTrustScore: input.minTrustScore || 6500,
            tangibleRatioBps: input.tangibleRatioBps ?? 10000,
            priorityWindowSec: 86400,
            custodianAccount: "restaurant-registry",
            custodianFeeBps: 0,
            charitySinkAccount: "charity",
          },
        });
      },

      submitProofOfVisit: async (input: ProofOfVisitInput) => {
        return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeEvidenceAttestation", {
          namespace: input.namespace || "dining-guild",
          subject_digest: input.receiptDigestHash,
          schema_hash: null,
          required_domain: input.requiredDomain ?? "verified-diner",
          min_trust_score: 7000,
          min_precision_score: 7000,
          witness_quorum: Math.max(2, input.witnessAccounts?.length ?? 2),
          conflict_set: [],
        });
      },
    },

    rankings: {
      recordComparison: async (input: PairwiseComparisonInput) => {
        return rpc.transact(MUABASE_SERVICES.EVALS, "recordPairwiseVote", {
          round_id: input.roundId,
          winner_digest: input.winnerDigest,
          loser_digest: input.loserDigest,
          evidence_digest: input.receiptDigestHash || null,
        });
      },
    },

    supperClubs: {
      book: async (input: SupperClubBookingInput): Promise<SupperClubBookingResult> => {
        const totalAmountCents = Math.round(input.seats * input.pricePerSeatCents);
        const split = computeCommercialSplitCents(totalAmountCents);
        const result = await rpc.transact(MUABASE_SERVICES.LEASE, "createLease", {
          lessor: "host-chef",
          token_id: input.clubId,
          nft_id: null,
          duration_sec: 14400, // 4-hour dining usufruct
          gross_payment: { value: totalAmountCents * 100 },
          payment_token_id: 1,
          pre_condition_evidence_hash: input.preConditionEvidenceHash || "0x" + "0".repeat(64),
          is_progressive_buyout: false,
          buyout_equity_units: { value: 0 },
          custodian_account: "supper-host",
          custodian_fee_bps: 0,
          charity_sink_account: "charity",
        });

        if (input.rail === "stripe_connect") {
          await rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateSplitIntent", {
            lease_id: result.leaseId || 401,
            rail_type: "stripe_connect",
            gross_amount_cents: totalAmountCents,
            lender_account: "host-chef",
          });
        }

        return {
          bookingId: String(result.leaseId ?? ""),
          clubId: input.clubId,
          diner: rpc.account,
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

      cancelWithEthicalDeterrence: async (input: BookingCancellationInput) => {
        return rpc.transact(MUABASE_SERVICES.LEASE, "processLateReturn", {
          lease_id: parseInt(input.bookingId, 10),
          actual_cost: { value: Math.round(input.actualKitchenCostCents * 100) },
          late_deterrent_penalty: { value: Math.round(input.punitiveLateFeeCents * 100) },
          post_condition_evidence_hash: "0x" + "0".repeat(64),
        });
      },
    },

    guilds: {
      createTastemakerGuild: async (input: TastemakerGuildInput) => {
        return rpc.transact(MUABASE_SERVICES.GUILDS, "createPod", {
          name: input.name,
          curator: input.curatorAccount,
          requiredDomainBadge: input.curatorDomainBadge,
          membershipFeeCents: input.monthlyMembershipCents,
          splits: {
            curatorBps: 9300,
            mutualShieldBps: 400,
            platformBps: 300,
          },
        });
      },
    },
  };
}
