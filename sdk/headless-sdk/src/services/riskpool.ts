import type { MuabaseRpcTransport } from "../transport.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Member-owned mutual risk pool ("riskpool").
 */
export function createRiskPoolNamespace(rpc: MuabaseRpcTransport) {
  return {
    contribute: async (args: { poolId: number; amount: { value: number } }) => {
      return rpc.transact(MUABASE_SERVICES.RISKPOOL, "contribute", args);
    },
    disburseClaim: async (args: {
      claimId: number;
      poolId: number;
      recipient: string;
      amount: { value: number };
    }) => {
      return rpc.transact(MUABASE_SERVICES.RISKPOOL, "disburseClaim", args);
    },
    rebateSurplus: async (args: { poolId: number; epoch: number }) => {
      return rpc.transact(MUABASE_SERVICES.RISKPOOL, "rebateSurplus", args);
    },
  };
}
