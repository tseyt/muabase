import type {
  CorridorConservation,
  CreateBountyPayoutSplitInput,
  CreateZakatRemittanceSplitInput,
  ZakatRemittanceIntent,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertNamespace,
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertZakatTamlikSplitInvariant,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export interface GenerateSplitIntentInput {
  leaseId: number;
  railType: string;
  grossAmountCents: number;
  lenderAccount: string;
}

export interface GenerateInvestmentIntentInput {
  poolId: number;
  amountCents: number;
  railType: string;
  investorAccount?: string;
}

export function createExtVaultNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Generate non-custodial multi-party split intent (93% Owner / 4% Takaful / 3% SaaS).
     * Wasm Service: "ext-vault", Action: "generateSplitIntent"
     */
    generateSplitIntent: async (args: GenerateSplitIntentInput) => {
      assertPositiveInteger(args.leaseId, "leaseId");
      assertPositiveInteger(args.grossAmountCents, "grossAmountCents");
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateSplitIntent", {
        lease_id: args.leaseId,
        rail_type: args.railType,
        gross_amount_cents: args.grossAmountCents,
        lender_account: args.lenderAccount,
      });
    },

    generateInvestmentIntent: async (args: GenerateInvestmentIntentInput) => {
      assertPositiveInteger(args.poolId, "poolId");
      assertPositiveInteger(args.amountCents, "amountCents");
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "generateInvestmentIntent", {
        pool_id: args.poolId,
        amount_cents: args.amountCents,
        rail_type: args.railType,
        investor_account: args.investorAccount ?? rpc.account,
      });
    },

    /**
     * Generate a non-custodial Zakat *Tamlik* (`ZAKAT_TAMLIK_100`) or Humanitarian Corridor split intent.
     * Wasm Service: `"ext-vault"`, Action: `"createZakatRemittanceSplit"`
     */
    createZakatRemittanceSplit: async (
      input: CreateZakatRemittanceSplitInput,
    ): Promise<ZakatRemittanceIntent & { intentId: number }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      if (!input.recipientBridgeVault || input.recipientBridgeVault.trim().length === 0) {
        throw new Error(
          "recipientBridgeVault must be a non-empty non-custodial Safe, Taproot, Squads, or licensed bridge address",
        );
      }
      const { mode, zakatPrincipalAmount, sadaqahTipAmount, protocolFeeDeduction } =
        assertZakatTamlikSplitInvariant(input);

      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "createZakatRemittanceSplit", {
        attestation_id: input.attestationId,
        mode,
        rail_type: input.railType,
        corridor_jurisdiction: corridorJurisdiction,
        recipient_bridge_vault: input.recipientBridgeVault,
        infra_ops_vault: input.infraOpsVault ?? null,
        zakat_principal_amount: zakatPrincipalAmount,
        sadaqah_tip_amount: sadaqahTipAmount,
        protocol_fee_deduction: protocolFeeDeduction,
        recipient_commitment_hash: recipientCommitmentHash,
      });
    },

    /**
     * Confirm external non-custodial settlement of a Zakat / Humanitarian remittance split.
     * Wasm Service: `"ext-vault"`, Action: `"confirmRemittanceSettlement"`
     */
    confirmRemittanceSettlement: async (args: {
      intentId: number;
      externalTxRef: string;
    }): Promise<{ intentId: number; settled: boolean; externalTxRef: string }> => {
      if (!args.externalTxRef || args.externalTxRef.trim().length === 0) {
        throw new Error("externalTxRef settlement confirmation hash must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "confirmRemittanceSettlement", {
        intent_id: args.intentId,
        external_tx_ref: args.externalTxRef,
      });
    },

    /**
     * Query aggregate conservation totals for a humanitarian corridor (zero PII).
     * Wasm Service: `"ext-vault"`, GraphQL Query: `corridorConservation`
     */
    getCorridorConservation: async (corridorJurisdiction: string): Promise<CorridorConservation> => {
      assertValidCorridorJurisdiction(corridorJurisdiction);
      const data = await rpc.query<{ corridorConservation: CorridorConservation }>(
        MUABASE_SERVICES.EXT_VAULT,
        `query CorridorConservation($corridorJurisdiction: String!) {
          corridorConservation(corridorJurisdiction: $corridorJurisdiction) {
            corridorJurisdiction
            settledCount
            totalPrincipalDelivered
            totalSadaqahTips
            totalFeesDeducted
          }
        }`,
        { corridorJurisdiction },
      );
      return data.corridorConservation;
    },

    /**
     * Emit a quorum-gated, zero-fee non-custodial bounty payout intent (`ext-vault::createBountyPayoutSplit`).
     */
    createBountyPayoutSplit: async (input: CreateBountyPayoutSplitInput) => {
      const namespace = assertNamespace(input.namespace);
      assertPositiveInteger(input.attestationId, "attestationId");
      assertPositiveInteger(input.bountyId, "bountyId");
      assertPositiveInteger(input.payoutAmountCents, "payoutAmountCents");
      if (!input.recipientVault || input.recipientVault.trim().length === 0) {
        throw new Error("recipientVault must be a non-empty non-custodial destination");
      }
      const deliverableDigest = assertValidSha256Commitment(
        input.deliverableDigest,
        "deliverableDigest",
      );
      return rpc.transact(MUABASE_SERVICES.EXT_VAULT, "createBountyPayoutSplit", {
        attestation_id: input.attestationId,
        namespace,
        bounty_id: input.bountyId,
        rail_type: input.railType,
        recipient_vault: input.recipientVault.trim(),
        payout_amount_cents: input.payoutAmountCents,
        deliverable_digest: deliverableDigest,
      });
    },
  };
}
