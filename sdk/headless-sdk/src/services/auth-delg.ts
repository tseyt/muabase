import type { CustodyMode, IntentPreview } from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertPositiveInteger,
  assertValidSha256Commitment,
} from "../guards.js";
import { previewIntent } from "../intent.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Immutable Hifz Asl al-Waqf principal preservation lock, timelocked target migrations,
 * and scoped WebAuthn passkeys ("auth-delg").
 */
export function createAuthDelgNamespace(rpc: MuabaseRpcTransport) {
  const previewSetEndowmentPolicy = (args: {
    account: string;
    yield_account: string;
    approved_investments: string[];
    custodyMode?: CustodyMode;
  }): IntentPreview => {
    if (!args.account || args.account.trim().length === 0) {
      throw new Error("account must be non-empty");
    }
    if (!args.yield_account || args.yield_account.trim().length === 0) {
      throw new Error("yield_account must be non-empty");
    }
    if (!Array.isArray(args.approved_investments) || args.approved_investments.length === 0) {
      throw new Error("approved_investments must contain at least one approved target");
    }
    return previewIntent({
      service: MUABASE_SERVICES.AUTH_DELG,
      action: "setEndowmentPolicy",
      custodyMode: args.custodyMode ?? "WADIAH_TRUST",
      reversibility: "IRREVERSIBLE_CORPUS_LOCK",
      params: {
        account: args.account,
        approved_investments: args.approved_investments.join(","),
        yield_account: args.yield_account,
      },
      flows: [],
      systemGuarantees: [
        "Once locked, endowment corpus cannot be withdrawn; only distributable yield routes to yield_account.",
        "Future target migrations require scholar attestation + timelock waiting period.",
      ],
      userChoices: [
        "Founder selects initial approved investment targets and distributable yield destination.",
      ],
    });
  };

  const previewProposeTargetMigration = (args: {
    account: string;
    new_approved_investments: string[];
    scholar_attestation_hash: string;
    timelock_sec: number;
    custodyMode?: CustodyMode;
  }): IntentPreview => {
    if (!args.account || args.account.trim().length === 0) {
      throw new Error("account must be non-empty");
    }
    if (!Array.isArray(args.new_approved_investments) || args.new_approved_investments.length === 0) {
      throw new Error("new_approved_investments must contain at least one approved target");
    }
    const scholarHash = assertValidSha256Commitment(
      args.scholar_attestation_hash,
      "scholar_attestation_hash",
    );
    assertPositiveInteger(args.timelock_sec, "timelock_sec");
    return previewIntent({
      service: MUABASE_SERVICES.AUTH_DELG,
      action: "proposeTargetMigration",
      custodyMode: args.custodyMode ?? "SHURA_CO_CUSTODY",
      reversibility: "TIMELOCKED_MIGRATION",
      params: {
        account: args.account,
        new_approved_investments: args.new_approved_investments.join(","),
        scholar_attestation_hash: scholarHash,
        timelock_sec: String(args.timelock_sec),
      },
      flows: [],
      systemGuarantees: [
        "Target migration cannot take effect before timelock_sec expires.",
        "Requires non-zero scholar_attestation_hash commitment on-chain.",
      ],
      userChoices: [
        "Governance specifies replacement approved investment targets and timelock duration.",
      ],
    });
  };

  return {
    previewSetEndowmentPolicy,
    previewProposeTargetMigration,

    setEndowmentPolicy: async (args: {
      account: string;
      yield_account: string;
      approved_investments: string[];
      intent_hash: string;
    }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.yield_account || args.yield_account.trim().length === 0) {
        throw new Error("yield_account must be non-empty");
      }
      if (!Array.isArray(args.approved_investments) || args.approved_investments.length === 0) {
        throw new Error("approved_investments must contain at least one approved target");
      }
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "setEndowmentPolicy", {
        account: args.account,
        yield_account: args.yield_account,
        approved_investments: args.approved_investments,
        intent_hash: assertValidSha256Commitment(args.intent_hash, "intent_hash"),
      });
    },

    proposeTargetMigration: async (args: {
      account: string;
      new_approved_investments: string[];
      scholar_attestation_hash: string;
      timelock_sec: number;
      intent_hash: string;
    }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!Array.isArray(args.new_approved_investments) || args.new_approved_investments.length === 0) {
        throw new Error("new_approved_investments must contain at least one approved target");
      }
      assertPositiveInteger(args.timelock_sec, "timelock_sec");
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "proposeTargetMigration", {
        account: args.account,
        new_approved_investments: args.new_approved_investments,
        scholar_attestation_hash: assertValidSha256Commitment(
          args.scholar_attestation_hash,
          "scholar_attestation_hash",
        ),
        timelock_sec: args.timelock_sec,
        intent_hash: assertValidSha256Commitment(args.intent_hash, "intent_hash"),
      });
    },

    executeTargetMigration: async (args: { account: string }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "executeTargetMigration", {
        account: args.account,
      });
    },

    registerPasskey: async (args: {
      account: string;
      credential_id_hash: string;
      rp_id_hash: string;
      pubkey_spki: string;
      allowed_services: string[];
      recovery_account: string;
    }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.pubkey_spki || args.pubkey_spki.trim().length === 0) {
        throw new Error("pubkey_spki must be non-empty");
      }
      if (!args.recovery_account || args.recovery_account.trim().length === 0) {
        throw new Error("recovery_account must be non-empty");
      }
      if (args.recovery_account === args.account) {
        throw new Error("recovery_account must differ from account");
      }
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "registerPasskey", {
        account: args.account,
        credential_id_hash: assertValidSha256Commitment(
          args.credential_id_hash,
          "credential_id_hash",
        ),
        rp_id_hash: assertValidSha256Commitment(args.rp_id_hash, "rp_id_hash"),
        pubkey_spki: args.pubkey_spki,
        allowed_services: args.allowed_services,
        recovery_account: args.recovery_account,
      });
    },

    revokePasskey: async (args: { account: string; credential_id_hash: string }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "revokePasskey", {
        account: args.account,
        credential_id_hash: assertValidSha256Commitment(
          args.credential_id_hash,
          "credential_id_hash",
        ),
      });
    },

    getEndowmentPolicy: async (account: string) => {
      const data = await rpc.query<{ endowmentPolicy: Record<string, any> | null }>(
        MUABASE_SERVICES.AUTH_DELG,
        `query EndowmentPolicy($account: String!) {
          endowmentPolicy(account: $account) {
            account
            distributable_yield_account
            approved_investment_targets
            intent_hash
            is_endowment
          }
        }`,
        { account },
      );
      return data.endowmentPolicy ?? null;
    },

    getEndowmentMigration: async (account: string) => {
      const data = await rpc.query<{ endowmentMigration: Record<string, any> | null }>(
        MUABASE_SERVICES.AUTH_DELG,
        `query EndowmentMigration($account: String!) {
          endowmentMigration(account: $account) {
            account
            new_approved_investments
            scholar_attestation_hash
            unlock_at_sec
            intent_hash
            executed
          }
        }`,
        { account },
      );
      return data.endowmentMigration ?? null;
    },

    listPasskeys: async (account: string) => {
      const data = await rpc.query<{ passkeys: { edges?: Array<{ node: Record<string, any> }> } | null }>(
        MUABASE_SERVICES.AUTH_DELG,
        `query ListPasskeys($account: String!) {
          passkeys(account: $account) {
            edges {
              node {
                account
                credential_id_hash
                rp_id_hash
                sign_count
                allowed_services
                recovery_account
                active
              }
            }
          }
        }`,
        { account },
      );
      return (data.passkeys?.edges ?? []).map((e) => e.node);
    },
  };
}
