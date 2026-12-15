import type {
  CastTahkimVoteInput,
  CreateContractInput,
  RegisterTemplateInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger, assertValidSha256Commitment } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export function createEscrowNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Register a scholar-attested commercial contract template (`escrow::registerTemplate`).
     */
    registerTemplate: async (args: RegisterTemplateInput) => {
      if (!args.standardRef || args.standardRef.trim().length === 0) {
        throw new Error("standardRef must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.ESCROW, "registerTemplate", {
        contract_kind: args.contractKind,
        template_hash: assertValidSha256Commitment(args.templateHash, "templateHash"),
        certificate_hash: assertValidSha256Commitment(args.certificateHash, "certificateHash"),
        standard_ref: args.standardRef,
      });
    },
    createContract: async (args: CreateContractInput) => {
      if (new Set(args.arbitrators).size !== 3) {
        throw new Error("Tahkim panel requires exactly 3 distinct arbitrators");
      }
      if (
        args.milestoneAmounts.length === 0 ||
        args.milestoneAmounts.some((m) => !Number.isInteger(m) || m <= 0)
      ) {
        throw new Error("milestoneAmounts must contain positive integer amounts");
      }
      return rpc.transact(MUABASE_SERVICES.ESCROW, "createContract", {
        template_id: args.templateId,
        expected_template_hash: assertValidSha256Commitment(
          args.expectedTemplateHash,
          "expectedTemplateHash",
        ),
        contractor: args.contractor,
        arbitrators: args.arbitrators,
        milestone_amounts: args.milestoneAmounts,
        terms_commitment_hash: assertValidSha256Commitment(
          args.termsCommitmentHash,
          "termsCommitmentHash",
        ),
      });
    },
    fundEscrow: async (args: { contractId: number; amount: number }) => {
      assertPositiveInteger(args.contractId, "contractId");
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.ESCROW, "fundEscrow", {
        contract_id: args.contractId,
        amount: args.amount,
      });
    },
    releaseMilestone: async (args: {
      contractId: number;
      milestoneIndex: number;
      evidenceHash: string;
    }) => {
      assertPositiveInteger(args.contractId, "contractId");
      return rpc.transact(MUABASE_SERVICES.ESCROW, "releaseMilestone", {
        contract_id: args.contractId,
        milestone_index: args.milestoneIndex,
        evidence_hash: assertValidSha256Commitment(args.evidenceHash, "evidenceHash"),
      });
    },
    raiseDispute: async (args: { contractId: number; evidenceHash: string }) => {
      assertPositiveInteger(args.contractId, "contractId");
      return rpc.transact(MUABASE_SERVICES.ESCROW, "raiseDispute", {
        contract_id: args.contractId,
        evidence_hash: assertValidSha256Commitment(args.evidenceHash, "evidenceHash"),
      });
    },
    castTahkimVote: async (args: CastTahkimVoteInput) => {
      return rpc.transact(MUABASE_SERVICES.ESCROW, "castTahkimVote", {
        contract_id: args.contractId,
        ruling_kind: args.rulingKind,
        funder_amount: args.funderAmount ?? 0,
        contractor_amount: args.contractorAmount ?? 0,
      });
    },
  };
}
