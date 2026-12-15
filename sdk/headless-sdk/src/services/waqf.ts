import type {
  AggregateTreasury,
  ConfigureShurutTranchePolicyInput,
  CreateEndowmentInput,
  ProposeDisbursementInput,
  ProposeYieldAttestationInput,
  UnlockQuarterlyBountyTrancheInput,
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
    configureShurutTranchePolicy: async (args: ConfigureShurutTranchePolicyInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      if (
        !Number.isInteger(args.quarterlyCapBps) ||
        args.quarterlyCapBps < 1 ||
        args.quarterlyCapBps > 10000
      ) {
        throw new Error("quarterlyCapBps must be an integer in 1..=10000");
      }
      if (
        !Number.isInteger(args.maxPeriodYieldBps) ||
        args.maxPeriodYieldBps < 1 ||
        args.maxPeriodYieldBps > 10000
      ) {
        throw new Error("maxPeriodYieldBps must be an integer in 1..=10000");
      }
      return rpc.transact(MUABASE_SERVICES.WAQF, "configureShurutTranchePolicy", {
        endowment_id: args.endowmentId,
        quarterly_cap_bps: args.quarterlyCapBps,
        max_period_yield_bps: args.maxPeriodYieldBps,
        bounty_category: args.bountyCategory,
        evals_pool_account: args.evalsPoolAccount ?? MUABASE_SERVICES.EVALS,
        cpa_badge_domain: args.cpaBadgeDomain ?? null,
        allow_cpa_co_attest: args.allowCpaCoAttest ?? false,
        auto_unlock_on_cpa_attest: args.autoUnlockOnCpaAttest ?? false,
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
        auto_unlock_tranche: args.autoUnlockTranche ?? true,
        supersedes_attestation_id: args.supersedesAttestationId ?? null,
      });
    },
    approveYieldAttestation: async (attestationId: number) => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "approveYieldAttestation", {
        attestation_id: attestationId,
      });
    },
    attestYieldAsCpa: async (attestationId: number, domainBadge = "cpa-auditor") => {
      assertPositiveInteger(attestationId, "attestationId");
      return rpc.transact(MUABASE_SERVICES.WAQF, "attestYieldAsCpa", {
        attestation_id: attestationId,
        domain_badge: domainBadge,
      });
    },
    unlockQuarterlyBountyTranche: async (args: UnlockQuarterlyBountyTrancheInput) => {
      assertPositiveInteger(args.endowmentId, "endowmentId");
      assertPositiveInteger(args.amount, "amount");
      return rpc.transact(MUABASE_SERVICES.WAQF, "unlockQuarterlyBountyTranche", {
        endowment_id: args.endowmentId,
        period_id: args.periodId,
        amount: args.amount,
        evidence_hash: assertValidSha256Commitment(args.evidenceHash, "evidenceHash"),
      });
    },
  };
}
