import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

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
