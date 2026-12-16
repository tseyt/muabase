import type { AssetPoolConfig } from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertNonNegativeInteger,
  assertPositiveInteger,
  assertTangibleRatioBps,
  assertValidSha256Commitment,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export function createTokensNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Configure an on-chain Asset Pool (Series LLC / Sukuk al-Qirad) with domain badge gate
     * and non-zero independent appraiser attestation.
     * Wasm Service: "tokens", Action: "configureAssetPool"
     */
    configureAssetPool: async (config: AssetPoolConfig) => {
      assertPositiveInteger(config.tokenId, "tokenId");
      const legalWrapperHash = assertValidSha256Commitment(
        config.legalWrapperHash,
        "legalWrapperHash",
      );
      assertPositiveInteger(config.maxHolders, "maxHolders");
      if (!config.appraiserAccount || config.appraiserAccount.trim().length === 0) {
        throw new Error(
          "Explicit Parameter Required (tokens::configureAssetPool): appraiserAccount must be non-empty",
        );
      }
      const appraiserAttestationHash = assertValidSha256Commitment(
        config.appraiserAttestationHash,
        "appraiserAttestationHash",
      );
      assertTangibleRatioBps(config.tangibleRatioBps);
      assertNonNegativeInteger(config.priorityWindowSec, "priorityWindowSec");
      if (!config.custodianAccount || config.custodianAccount.trim().length === 0) {
        throw new Error("custodianAccount must be non-empty");
      }
      assertNonNegativeInteger(config.custodianFeeBps, "custodianFeeBps");
      if (!config.charitySinkAccount || config.charitySinkAccount.trim().length === 0) {
        throw new Error("charitySinkAccount must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.TOKENS, "configureAssetPool", {
        config: {
          token_id: config.tokenId,
          legal_wrapper_hash: legalWrapperHash,
          max_holders: config.maxHolders,
          required_domain_badge: config.requiredDomainBadge ?? null,
          appraiser_account: config.appraiserAccount,
          appraiser_attestation_hash: appraiserAttestationHash,
          tangible_ratio_bps: config.tangibleRatioBps,
          priority_window_sec: config.priorityWindowSec,
          custodian_account: config.custodianAccount,
          custodian_fee_bps: config.custodianFeeBps,
          charity_sink_account: config.charitySinkAccount,
        },
      });
    },

    getAssetPool: async (tokenId: number): Promise<AssetPoolConfig | null> => {
      assertPositiveInteger(tokenId, "tokenId");
      const data = await rpc.query<{ assetPool: AssetPoolConfig | null }>(
        MUABASE_SERVICES.TOKENS,
        `query GetAssetPool($tokenId: Int!) {
          assetPool(tokenId: $tokenId) {
            tokenId
            legalWrapperHash
            maxHolders
            requiredDomainBadge
            appraiserAccount
            appraiserAttestationHash
            tangibleRatioBps
            priorityWindowSec
            custodianAccount
            custodianFeeBps
            charitySinkAccount
          }
        }`,
        { tokenId },
      );
      return data.assetPool ?? null;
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
