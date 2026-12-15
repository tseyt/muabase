import type { MuabaseRpcTransport } from "../transport.js";
import { MUABASE_SERVICES } from "./slugs.js";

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
