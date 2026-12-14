import type { AssetPoolConfig } from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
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
      return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", { config });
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
     * Record a pairwise Condorcet tournament ballot (Ju'alah Halaqa).
     * Wasm Service: "evals"
     */
    recordPairwiseVote: async (args: {
      winnerId: number;
      loserId: number;
      category?: string;
      voter?: string;
      receiptHash?: string | null;
    }) => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "recordPairwiseVote", args);
    },
    "createJu'alahBounty": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "createJu'alahBounty", args);
    },
    createJualahBounty: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "createJu'alahBounty", args);
    },
    "resolveJu'alahBounty": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "resolveJu'alahBounty", args);
    },
    resolveJualahBounty: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALS, "resolveJu'alahBounty", args);
    },
  };
}

export function createClaimsNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Submit a physical damage claim to 3-peer rapid triage committee.
     * Wasm Service: "claims", Action: "submitDamageClaim"
     */
    submitDamageClaim: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CLAIMS, "submitDamageClaim", args);
    },
    voteDamageClaim: async (args: {
      claimId: number;
      approve: boolean;
      approvedPayout: { value: number };
    }) => {
      return rpc.transact(MUABASE_SERVICES.CLAIMS, "voteDamageClaim", {
        claim_id: args.claimId,
        approve: args.approve,
        approved_payout: args.approvedPayout,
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
    "claimJu'alahReward": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "claimJu'alahReward", args);
    },
    claimJualahReward: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.YIELDS, "claimJu'alahReward", args);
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
