import type { AssetPoolConfig } from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger, assertTangibleRatioBps } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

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
