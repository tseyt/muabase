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
     * @param config.charitySinkAccount Designated public charity sink vault (defaults to "waqf-sadaqah").
     */
    configureAssetPool: async (config: AssetPoolConfig) => {
      return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", { config });
    },
  };
}

export function createLeaseEngineNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a usufruct lease for P2P rental or table booking (Ijarah al-Manafi').
     * Wasm Service: "lease-eng", Action: "createLease"
     * @param args.grossPayment.value Integer token units in precision 4 ($1.00 = 10000). Never pass raw floats.
     * @param args.preConditionEvidenceHash 0x-prefixed 32-byte SHA-256 hex digest string.
     * @param args.charitySinkAccount "waqf-sadaqah" for zero-riba late penalty routing.
     */
    createLease: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.LEASE_ENGINE, "createLease", args);
    },
    /**
     * Confirm clean item return or dining conclusion, releasing deposits.
     * Wasm Service: "lease-eng", Action: "confirmCleanReturn"
     */
    confirmCleanReturn: async (args: { leaseId: number; postConditionEvidenceHash: string }) => {
      return rpc.transact(MUABASE_SERVICES.LEASE_ENGINE, "confirmCleanReturn", args);
    },
    /**
     * Settle late return or cancellation: direct damage to host, punitive deterrence to charity sink.
     * Wasm Service: "lease-eng", Action: "settleCancellation"
     */
    settleCancellation: async (args: {
      leaseId: number;
      actualKitchenRestitution: { value: number };
      punitivePenalty: { value: number };
      charitySinkAccount: string;
    }) => {
      return rpc.transact(MUABASE_SERVICES.LEASE_ENGINE, "settleCancellation", args);
    },
  };
}

export function createEvaluationsNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Record a pairwise Condorcet tournament ballot (Ju'alah Halaqa).
     * Wasm Service: "evaluation"
     */
    recordPairwiseVote: async (args: {
      winnerId: number;
      loserId: number;
      category?: string;
      voter?: string;
      receiptHash?: string | null;
    }) => {
      return rpc.transact(MUABASE_SERVICES.EVALUATIONS, "recordPairwiseVote", args);
    },
    "createJu'alahBounty": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALUATIONS, "createJu'alahBounty", args);
    },
    createJualahBounty: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALUATIONS, "createJu'alahBounty", args);
    },
    "resolveJu'alahBounty": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALUATIONS, "resolveJu'alahBounty", args);
    },
    resolveJualahBounty: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.EVALUATIONS, "resolveJu'alahBounty", args);
    },
  };
}

export function createClaimCouncilNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Submit a physical damage claim to 3-peer rapid triage committee.
     * Wasm Service: "claim-coun", Action: "submitDamageClaim"
     */
    submitDamageClaim: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CLAIM_COUNCIL, "submitDamageClaim", args);
    },
    voteDamageClaim: async (args: {
      claimId: number;
      approve: boolean;
      approvedPayout: { value: number };
    }) => {
      return rpc.transact(MUABASE_SERVICES.CLAIM_COUNCIL, "voteDamageClaim", args);
    },
  };
}

export function createTokenStreamNamespace(rpc: MuabaseRpcTransport) {
  return {
    recordGrossRevenue: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.TOKEN_STREAM, "recordGrossRevenue", args);
    },
    distributeCoopYield: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.TOKEN_STREAM, "distributeCoopYield", args);
    },
    allocateYieldStake: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.TOKEN_STREAM, "allocateYieldStake", args);
    },
    "claimJu'alahReward": async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.TOKEN_STREAM, "claimJu'alahReward", args);
    },
    claimJualahReward: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.TOKEN_STREAM, "claimJu'alahReward", args);
    },
  };
}
