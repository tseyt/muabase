import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertNonNegativeInteger,
  assertPositiveInteger,
  assertValidSha256Commitment,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export interface CreateLeaseInput {
  lessor: string;
  tokenId: number;
  nftId?: number | null;
  durationSec: number;
  grossPayment: { value: number };
  paymentTokenId: number;
  preConditionEvidenceHash: string;
  isProgressiveBuyout?: boolean;
  buyoutEquityUnits?: { value: number };
  custodianAccount?: string;
  custodianFeeBps?: number;
  charitySinkAccount?: string;
}

export interface ProcessLateReturnInput {
  leaseId: number;
  actualCost: { value: number };
  lateDeterrentPenalty: { value: number };
  postConditionEvidenceHash: string;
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
    createLease: async (args: CreateLeaseInput) => {
      assertPositiveInteger(args.tokenId, "tokenId");
      assertPositiveInteger(args.durationSec, "durationSec");
      assertPositiveInteger(args.grossPayment.value, "grossPayment.value");
      assertPositiveInteger(args.paymentTokenId, "paymentTokenId");
      const preConditionEvidenceHash = assertValidSha256Commitment(
        args.preConditionEvidenceHash,
        "preConditionEvidenceHash",
      );
      return rpc.transact(MUABASE_SERVICES.LEASE, "createLease", {
        lessor: args.lessor,
        token_id: args.tokenId,
        nft_id: args.nftId ?? null,
        duration_sec: args.durationSec,
        gross_payment: { value: args.grossPayment.value },
        payment_token_id: args.paymentTokenId,
        pre_condition_evidence_hash: preConditionEvidenceHash,
        is_progressive_buyout: args.isProgressiveBuyout ?? false,
        buyout_equity_units: { value: args.buyoutEquityUnits?.value ?? 0 },
        custodian_account: args.custodianAccount ?? "custodian",
        custodian_fee_bps: args.custodianFeeBps ?? 0,
        charity_sink_account: args.charitySinkAccount ?? "charity",
      });
    },

    /**
     * Confirm clean item return or dining conclusion, releasing deposits.
     * Wasm Service: "lease", Action: "confirmCleanReturn"
     */
    confirmCleanReturn: async (args: { leaseId: number; postConditionEvidenceHash: string }) => {
      assertPositiveInteger(args.leaseId, "leaseId");
      const postConditionEvidenceHash = assertValidSha256Commitment(
        args.postConditionEvidenceHash,
        "postConditionEvidenceHash",
      );
      return rpc.transact(MUABASE_SERVICES.LEASE, "confirmCleanReturn", {
        lease_id: args.leaseId,
        post_condition_evidence_hash: postConditionEvidenceHash,
      });
    },

    /**
     * Process late return or cancellation with direct restitution and charity-routed deterrence.
     * Wasm Service: "lease", Action: "processLateReturn"
     */
    processLateReturn: async (args: ProcessLateReturnInput) => {
      assertPositiveInteger(args.leaseId, "leaseId");
      assertNonNegativeInteger(args.actualCost.value, "actualCost.value");
      assertNonNegativeInteger(args.lateDeterrentPenalty.value, "lateDeterrentPenalty.value");
      const postConditionEvidenceHash = assertValidSha256Commitment(
        args.postConditionEvidenceHash,
        "postConditionEvidenceHash",
      );
      return rpc.transact(MUABASE_SERVICES.LEASE, "processLateReturn", {
        lease_id: args.leaseId,
        actual_cost: { value: args.actualCost.value },
        late_deterrent_penalty: { value: args.lateDeterrentPenalty.value },
        post_condition_evidence_hash: postConditionEvidenceHash,
      });
    },

    /**
     * Settle late return or cancellation: direct damage to host, punitive deterrence to charity sink.
     * Wasm Service: "lease", Action: "settleCancellation"
     */
    settleCancellation: async (args: {
      leaseId: number;
      actualKitchenRestitution: { value: number };
      punitivePenalty: { value: number };
      charitySinkAccount?: string;
    }) => {
      assertPositiveInteger(args.leaseId, "leaseId");
      assertNonNegativeInteger(args.actualKitchenRestitution.value, "actualKitchenRestitution.value");
      assertNonNegativeInteger(args.punitivePenalty.value, "punitivePenalty.value");
      return rpc.transact(MUABASE_SERVICES.LEASE, "settleCancellation", {
        lease_id: args.leaseId,
        actual_kitchen_restitution: { value: args.actualKitchenRestitution.value },
        punitive_penalty: { value: args.punitivePenalty.value },
        charity_sink_account: args.charitySinkAccount ?? "charity",
      });
    },
  };
}
