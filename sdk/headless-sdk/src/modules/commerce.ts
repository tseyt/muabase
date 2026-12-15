import type {
  AssetPoolConfig,
  CreateRankingRoundInput,
  RankingReceipt,
  RecordPairwiseVoteInput,
  SubmitTriageCaseInput,
  TriageReceipt,
  VoteTriageCaseInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNonEmptyEvidenceDigests,
  assertPositiveInteger,
  assertTangibleRatioBps,
  assertValidSha256Commitment,
  assertWitnessQuorum,
} from "../guards.js";
import { MUABASE_SERVICES } from "../services.js";

export function createTokensNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Configure an on-chain Asset Pool (Series LLC / Sukuk al-Qirad).
     * Wasm Service: "tokens", Action: "configureAssetPool"
     * @param config.tangibleRatioBps Basis points integer >= 5100 (51.00% tangible backing floor). 10000 = 100%. Never pass floats.
     * @param config.minTrustScore Minimum reliability score in basis points (0-10000). Default 7000.
     * @param config.priorityWindowSec Right of First Refusal window in seconds (e.g. 86400 = 24h).
     * @param config.charitySinkAccount Designated public charity sink vault (defaults to "charity").
     */
    configureAssetPool: async (config: AssetPoolConfig) => {
      assertTangibleRatioBps(config.tangibleRatioBps);
      return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", { config });
    },
    purchaseDigitalShares: async (args: {
      poolId: number;
      amountCents: number;
      buyer?: string;
    }) => {
      assertPositiveInteger(args.poolId, "poolId");
      assertPositiveInteger(args.amountCents, "amountCents");
      return rpc.transact(MUABASE_SERVICES.TOKENS, "purchaseDigitalShares", {
        poolId: args.poolId,
        amountCents: args.amountCents,
        buyer: args.buyer ?? rpc.account,
      });
    },
  };
}

export function createLeaseNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a usufruct lease for P2P rental or table booking (Ijarah al-Manafi').
     * Wasm Service: "lease", Action: "createLease"
     * @param args.grossPayment.value Integer token units in precision 4 ($1.00 = 10000). Never pass raw floats.
     * @param args.preConditionEvidenceHash 0x-prefixed 32-byte SHA-256 hex digest string.
     * @param args.charitySinkAccount "charity" for zero-riba late penalty routing.
     */
    createLease: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.LEASE, "createLease", args);
    },
    /**
     * Confirm clean item return or dining conclusion, releasing deposits.
     * Wasm Service: "lease", Action: "confirmCleanReturn"
     */
    confirmCleanReturn: async (args: { leaseId: number; postConditionEvidenceHash: string }) => {
      return rpc.transact(MUABASE_SERVICES.LEASE, "confirmCleanReturn", args);
    },
    /**
     * Process late return or cancellation with direct restitution and charity-routed deterrence.
     * Wasm Service: "lease", Action: "processLateReturn"
     */
    processLateReturn: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.LEASE, "processLateReturn", args);
    },
    /**
     * Settle late return or cancellation: direct damage to host, punitive deterrence to charity sink.
     * Wasm Service: "lease", Action: "settleCancellation"
     */
    settleCancellation: async (args: {
      leaseId: number;
      actualKitchenRestitution: { value: number };
      punitivePenalty: { value: number };
      charitySinkAccount: string;
    }) => {
      return rpc.transact(MUABASE_SERVICES.LEASE, "settleCancellation", args);
    },
  };
}

export function createEvalsNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a tenant-isolated Schulze Condorcet ranking round over non-zero 32-byte artifact digests.
     * People are NEVER ranked.
     * Wasm Service: "evals", Action: "createRankingRound"
     */
    createRankingRound: async (input: CreateRankingRoundInput): Promise<{ roundId: number }> => {
      const namespace = assertNamespace(input.namespace);
      const candidateDigests = assertDistinctCandidateDigests(input.candidateDigests);
      return rpc.transact(MUABASE_SERVICES.EVALS, "createRankingRound", {
        namespace,
        candidate_digests: candidateDigests,
        conflict_set: input.conflictSet ?? [],
        required_domain: input.requiredDomain ?? null,
        min_trust_score: input.minTrustScore ?? 7000,
      });
    },
    /**
     * Record a pairwise Condorcet ballot (`winnerDigest > loserDigest`) in an open ranking round.
     * Wasm Service: "evals", Action: "recordPairwiseVote"
     */
    recordPairwiseVote: async (input: RecordPairwiseVoteInput) => {
      const winnerDigest = assertValidSha256Commitment(input.winnerDigest, "winnerDigest");
      const loserDigest = assertValidSha256Commitment(input.loserDigest, "loserDigest");
      if (winnerDigest === loserDigest) {
        throw new Error("winnerDigest and loserDigest must be distinct");
      }
      const evidenceDigest = input.evidenceDigest
        ? assertValidSha256Commitment(input.evidenceDigest, "evidenceDigest")
        : null;
      return rpc.transact(MUABASE_SERVICES.EVALS, "recordPairwiseVote", {
        round_id: assertPositiveInteger(input.roundId, "roundId"),
        winner_digest: winnerDigest,
        loser_digest: loserDigest,
        evidence_digest: evidenceDigest,
      });
    },
    /**
     * Finalize a ranking round via Schulze strongest-path resolution and emit an immutable RankingReceipt.
     * Wasm Service: "evals", Action: "finalizeRankingRound"
     */
    finalizeRankingRound: async (roundId: number): Promise<RankingReceipt> => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "finalizeRankingRound", {
        round_id: assertPositiveInteger(roundId, "roundId"),
      });
    },
    /**
     * Fetch the immutable pull-based RankingReceipt for a finalized round.
     * Wasm Service: "evals", Action: "getRankingReceipt"
     */
    getRankingReceipt: async (roundId: number): Promise<RankingReceipt | null> => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "getRankingReceipt", {
        round_id: assertPositiveInteger(roundId, "roundId"),
      });
    },
  };
}

export function createClaimsNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Submit a tenant-isolated k-of-n bounded triage case with non-zero SHA-256 evidence digests.
     * Wasm Service: "claims", Action: "submitTriageCase"
     */
    submitTriageCase: async (input: SubmitTriageCaseInput): Promise<{ caseId: number }> => {
      const namespace = assertNamespace(input.namespace);
      const evidenceDigests = assertNonEmptyEvidenceDigests(input.evidenceDigests);
      const capValue = assertPositiveInteger(input.capAmount.value, "capAmount.value");
      const requiredApprovals = assertWitnessQuorum(input.requiredApprovals ?? 2);
      return rpc.transact(MUABASE_SERVICES.CLAIMS, "submitTriageCase", {
        namespace,
        evidence_digests: evidenceDigests,
        conflict_set: input.conflictSet ?? [],
        cap_amount: { value: capValue },
        required_approvals: requiredApprovals,
      });
    },
    /**
     * Cast an independent voter's decision on a pending TriageCase.
     * Finalization writes an immutable pull-based TriageReceipt.
     * Wasm Service: "claims", Action: "voteTriageCase"
     */
    voteTriageCase: async (input: VoteTriageCaseInput) => {
      const caseId = assertPositiveInteger(input.caseId, "caseId");
      const amount = input.approve
        ? assertPositiveInteger(input.approvedAmount.value, "approvedAmount.value")
        : 0;
      return rpc.transact(MUABASE_SERVICES.CLAIMS, "voteTriageCase", {
        case_id: caseId,
        approve: input.approve,
        approved_amount: { value: amount },
      });
    },
    /**
     * Fetch the immutable pull-based TriageReceipt for a finalized case.
     * Wasm Service: "claims", Action: "getTriageReceipt"
     */
    getTriageReceipt: async (caseId: number): Promise<TriageReceipt | null> => {
      return rpc.transact(MUABASE_SERVICES.CLAIMS, "getTriageReceipt", {
        case_id: assertPositiveInteger(caseId, "caseId"),
      });
    },
  };
}

export function createYieldsNamespace(rpc: MuabaseRpcTransport) {
  return {
    recordGrossRevenue: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "recordGrossRevenue", args);
    },
    distributeCoopYield: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "distributeCoopYield", args);
    },
    allocateYieldStake: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "allocateYieldStake", args);
    },
    claimYieldReward: async (args: { positionId: number; claimer?: string }) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "claimYieldReward", {
        position_id: assertPositiveInteger(args.positionId, "positionId"),
        claimer: args.claimer ?? rpc.account,
      });
    },
  };
}

/**
 * Member-owned Takaful mutual protection reserve pool ("takaful").
 */
export function createTakafulNamespace(rpc: MuabaseRpcTransport) {
  return {
    contribute: async (args: { poolId: number; amount: { value: number } }) => {
      return rpc.transact(MUABASE_SERVICES.TAKAFUL, "contribute", args);
    },
    disburseClaim: async (args: {
      claimId: number;
      poolId: number;
      recipient: string;
      amount: { value: number };
    }) => {
      return rpc.transact(MUABASE_SERVICES.TAKAFUL, "disburseClaim", args);
    },
    rebateSurplus: async (args: { poolId: number; epoch: number }) => {
      return rpc.transact(MUABASE_SERVICES.TAKAFUL, "rebateSurplus", args);
    },
  };
}

/**
 * Soulbound reliability ('Adalah), precision (Dabt), and domain competence (Ikhtisas) credentials ("creds").
 */
export function createCredsNamespace(rpc: MuabaseRpcTransport) {
  return {
    authorizeIssuer: async (args: { issuer: string; badge: string }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeIssuer", args);
    },
    issueDomainBadge: async (args: { account: string; badge: string }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "issueDomainBadge", args);
    },
    updateTrustScore: async (args: { account: string; scoreBps: number }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "updateTrustScore", args);
    },
    updatePrecisionScore: async (args: { account: string; scoreBps: number }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "updatePrecisionScore", args);
    },
  };
}
