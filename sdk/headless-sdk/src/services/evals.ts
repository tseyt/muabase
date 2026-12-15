import type {
  CreateRankingRoundInput,
  RankingReceipt,
  RecordPairwiseVoteInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertDistinctCandidateDigests,
  assertNamespace,
  assertPositiveInteger,
  assertValidSha256Commitment,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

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
