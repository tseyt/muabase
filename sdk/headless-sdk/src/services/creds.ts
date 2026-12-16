import type { MuabaseRpcTransport } from "../transport.js";
import { assertPositiveInteger, assertValidSha256Commitment } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Soulbound domain competence credentials (Ikhtisas), issuer circles,
 * recall-based badge revocation, and anti-Sybil sponsored onboarding quotas ("creds").
 *
 * Numeric human trust_score / precision_score fields are permanently retired in Muabase v2.
 */
export function createCredsNamespace(rpc: MuabaseRpcTransport) {
  return {
    authorizeIssuer: async (args: { issuer: string; domain: string }) => {
      if (!args.issuer || args.issuer.trim().length === 0) {
        throw new Error("issuer must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeIssuer", {
        issuer: args.issuer,
        domain: args.domain,
      });
    },

    authorizeIssuerCircle: async (args: { circleId: number; domain: string }) => {
      assertPositiveInteger(args.circleId, "circleId");
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeIssuerCircle", {
        circle_id: args.circleId,
        domain: args.domain,
      });
    },

    revokeIssuer: async (args: { issuer: string; domain: string }) => {
      if (!args.issuer || args.issuer.trim().length === 0) {
        throw new Error("issuer must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "revokeIssuer", {
        issuer: args.issuer,
        domain: args.domain,
      });
    },

    isAuthorizedIssuer: async (args: { issuer: string; domain: string }): Promise<boolean> => {
      if (!args.issuer || args.issuer.trim().length === 0) {
        throw new Error("issuer must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact<boolean>(MUABASE_SERVICES.CREDS, "isAuthorizedIssuer", {
        issuer: args.issuer,
        domain: args.domain,
      });
    },

    issueDomainBadge: async (args: {
      account: string;
      domain: string;
      certHash: string;
    }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "issueDomainBadge", {
        account: args.account,
        domain: args.domain,
        cert_hash: assertValidSha256Commitment(args.certHash, "certHash"),
      });
    },

    revokeDomainBadge: async (args: { account: string; domain: string }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "revokeDomainBadge", {
        account: args.account,
        domain: args.domain,
      });
    },

    revokeDomainBadgeByRecall: async (args: {
      account: string;
      domain: string;
      recallEvidenceDigest: string;
    }) => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact(MUABASE_SERVICES.CREDS, "revokeDomainBadgeByRecall", {
        account: args.account,
        domain: args.domain,
        recall_evidence_digest: assertValidSha256Commitment(
          args.recallEvidenceDigest,
          "recallEvidenceDigest",
        ),
      });
    },

    hasDomainBadge: async (args: { account: string; domain: string }): Promise<boolean> => {
      if (!args.account || args.account.trim().length === 0) {
        throw new Error("account must be non-empty");
      }
      if (!args.domain || args.domain.trim().length === 0) {
        throw new Error("domain must be non-empty");
      }
      return rpc.transact<boolean>(MUABASE_SERVICES.CREDS, "hasDomainBadge", {
        account: args.account,
        domain: args.domain,
      });
    },

    configureSponsorPolicy: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "configureSponsorPolicy", args);
    },

    authorizeSponsoredAction: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeSponsoredAction", args);
    },
  };
}
