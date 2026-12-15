import type {
  AggregateTreasury,
  ConfigurePeriodPolicyInput,
  CreateEndowmentInput,
  ProposeDisbursementInput,
  ProposeYieldAttestationInput,
  ReleasePeriodTrancheInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger, assertValidSha256Commitment } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export function createWaqfNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Create a rule-locked Waqf / Masjid endowment (`waqf::createEndowment`).
     */
    createEndowment: async (args: CreateEndowmentInput) => {
      if (!args.label || args.label.trim().length === 0) {
        throw new Error("Endowment label must be non-empty");
      }
      assertPositiveInteger(args.corpusPrincipal, "corpusPrincipal");
      if (args.allowedCategories.length === 0) {
        throw new Error("allowedCategories must contain at least one category");
      }
      if (
        !Number.isInteger(args.quorumThreshold) ||
        args.quorumThreshold < 2 ||
        args.quorumThreshold > args.boardMembers.length
      ) {
        throw new Error("quorumThreshold must be >= 2 and <= boardMembers.length");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "createEndowment", {
        label: args.label,
        corpus_principal: args.corpusPrincipal,
        shurut_hash: assertValidSha256Commitment(args.shurutHash, "shurutHash"),
        scholar_attestation_hash: assertValidSha256Commitment(
          args.scholarAttestationHash,
          "scholarAttestationHash",
        ),
        allowed_categories: args.allowedCategories,
        max_single_disbursement: args.maxSingleDisbursement,
        board_members: args.boardMembers,
        quorum_threshold: args.quorumThreshold,
      });
    },
    proposeDisbursement: async (args: ProposeDisbursementInput) => {
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.WAQF, "proposeDisbursement", {
        endowment_id: args.endowmentId,
        recipient: args.recipient,
        category: args.category,
        amount: args.amount,
        evidence_commitment_hash: assertValidSha256Commitment(
          args.evidenceCommitmentHash,
          "evidenceCommitmentHash",
        ),
      });
    },
    approveDisbursement: async (proposalId: number) => {
      return rpc.transact(MUABASE_SERVICES.WAQF, "approveDisbursement", {
        proposal_id: proposalId,
      });
    },
    getAggregateTreasury: async (): Promise<AggregateTreasury> => {
      const data = await rpc.query<{ aggregateTreasury: AggregateTreasury }>(
        MUABASE_SERVICES.WAQF,
        `{ aggregateTreasury { endowmentCount totalCorpusLocked totalYieldAvailable totalDisbursed } }`,
      );
      return data.aggregateTreasury;
    },
    configurePeriodPolicy: async (args: ConfigurePeriodPolicyInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      if (
        !Number.isInteger(args.periodCapBps) ||
        args.periodCapBps < 1 ||
        args.periodCapBps > 10000
      ) {
        throw new Error("periodCapBps must be an integer in 1..=10000");
      }
      if (
        !Number.isInteger(args.maxPeriodYieldBps) ||
        args.maxPeriodYieldBps < 1 ||
        args.maxPeriodYieldBps > 10000
      ) {
        throw new Error("maxPeriodYieldBps must be an integer in 1..=10000");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "configurePeriodPolicy", {
        endowment_id: args.endowmentId,
        period_cap_bps: args.periodCapBps,
        max_period_yield_bps: args.maxPeriodYieldBps,
        tranche_category: args.trancheCategory,
        tranche_sink_account: args.trancheSinkAccount ?? MUABASE_SERVICES.EVALS,
        auditor_badge_domain: args.auditorBadgeDomain ?? null,
        allow_auditor_co_attest: args.allowAuditorCoAttest ?? false,
        auto_release_on_auditor_attest: args.autoReleaseOnAuditorAttest ?? false,
      });
    },
    proposeYieldAttestation: async (args: ProposeYieldAttestationInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      assertPositiveInteger(args.grossYield, "grossYield");
      assertPositiveInteger(args.netYield, "netYield");
      if (!Number.isInteger(args.custodyExpenses) || args.custodyExpenses < 0) {
        throw new Error("custodyExpenses must be a non-negative integer");
      }
      if (args.netYield + args.custodyExpenses !== args.grossYield) {
        throw new Error("Yield Conservation Violation: grossYield must equal netYield + custodyExpenses");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "proposeYieldAttestation", {
        endowment_id: args.endowmentId,
        period_id: args.periodId,
        statement_hash: assertValidSha256Commitment(args.statementHash, "statementHash"),
        gross_yield: args.grossYield,
        custody_expenses: args.custodyExpenses,
        net_yield: args.netYield,
        auto_release_tranche: args.autoReleaseTranche ?? true,
        supersedes_attestation_id: args.supersedesAttestationId ?? null,
      });
    },
    approveYieldAttestation: async (attestationId: number) => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "approveYieldAttestation", {
        attestation_id: attestationId,
      });
    },
    attestYieldAsAuditor: async (attestationId: number, domainBadge = "cpa-auditor") => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "attestYieldAsAuditor", {
        attestation_id: attestationId,
        domain_badge: domainBadge,
      });
    },
    releasePeriodTranche: async (args: ReleasePeriodTrancheInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.WAQF, "releasePeriodTranche", {
        endowment_id: args.endowmentId,
        period_id: args.periodId,
        amount: args.amount,
        evidence_hash: assertValidSha256Commitment(args.evidenceHash, "evidenceHash"),
      });
    },
  };
}
