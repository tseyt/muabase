import type {
  BridgeLiquidityDesk,
  ListBridgeCorridorsFilter,
  RegisterBridgeLiquidityDeskInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export function createNettingNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Execute bilateral B2B invoice set-off (Muqassah).
     * Wasm Service: "netting", Action: "executeBilateralNetting"
     */
    executeBilateralNetting: async (args: { invoice1Id: number; invoice2Id: number }) => {
      return rpc.transact(MUABASE_SERVICES.NETTING, "executeBilateralNetting", {
        invoice_1_id: args.invoice1Id,
        invoice_2_id: args.invoice2Id,
      });
    },

    /**
     * Register a licensed bridge-country liquidity desk publishing non-custodial vaults.
     * Wasm Service: `"netting"`, Action: `"registerBridgeLiquidityDesk"`
     */
    registerBridgeLiquidityDesk: async (
      input: RegisterBridgeLiquidityDeskInput,
    ): Promise<{ deskId: number }> => {
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      if (!input.deskLabel || input.deskLabel.trim().length === 0) {
        throw new Error("deskLabel must be non-empty");
      }
      assertPositiveInteger(input.maxPerTxUsdcCents, "maxPerTxUsdcCents");
      const licenseRegistryHash = assertValidSha256Commitment(
        input.licenseRegistryHash,
        "licenseRegistryHash",
      );
      const evmSafeAddress = input.evmSafeAddress ?? "";
      const btcTaprootDescriptor = input.btcTaprootDescriptor ?? "";
      const solanaSquadsPda = input.solanaSquadsPda ?? "";
      if (
        evmSafeAddress.trim().length === 0 &&
        btcTaprootDescriptor.trim().length === 0 &&
        solanaSquadsPda.trim().length === 0
      ) {
        throw new Error(
          "Non-Custodial Safe Harbor Violation: BridgeLiquidityDesk must publish at least one Safe, Taproot, or Squads multisig address",
        );
      }

      return rpc.transact(MUABASE_SERVICES.NETTING, "registerBridgeLiquidityDesk", {
        corridor_jurisdiction: corridorJurisdiction,
        desk_label: input.deskLabel,
        license_registry_hash: licenseRegistryHash,
        evm_safe_address: evmSafeAddress,
        btc_taproot_descriptor: btcTaprootDescriptor,
        solana_squads_pda: solanaSquadsPda,
        fx_spread_bps: input.fxSpreadBps,
        max_per_tx_usdc_cents: input.maxPerTxUsdcCents,
        sadaqah_fee_subsidy_supported: input.sadaqahFeeSubsidySupported ?? true,
      });
    },

    /**
     * Discover active licensed non-custodial bridge-country liquidity desks and live FX spreads.
     * Wasm Service: `"netting"`, GraphQL Query: `listBridgeCorridors`
     */
    listBridgeCorridors: async (
      filter: ListBridgeCorridorsFilter = {},
    ): Promise<BridgeLiquidityDesk[]> => {
      if (filter.corridorJurisdiction !== undefined) {
        assertValidCorridorJurisdiction(filter.corridorJurisdiction);
      }
      const data = await rpc.query<{ listBridgeCorridors: BridgeLiquidityDesk[] }>(
        MUABASE_SERVICES.NETTING,
        `query ListBridgeCorridors($corridorJurisdiction: String, $activeOnly: Boolean) {
          listBridgeCorridors(corridorJurisdiction: $corridorJurisdiction, activeOnly: $activeOnly) {
            deskId
            operator
            corridorJurisdiction
            deskLabel
            licenseRegistryHash
            evmSafeAddress
            btcTaprootDescriptor
            solanaSquadsPda
            fxSpreadBps
            maxPerTxUsdcCents
            sadaqahFeeSubsidySupported
            active
            lastUpdated
          }
        }`,
        {
          corridorJurisdiction: filter.corridorJurisdiction ?? null,
          activeOnly: filter.activeOnly ?? true,
        },
      );
      return data.listBridgeCorridors ?? [];
    },
  };
}
