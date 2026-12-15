import type { MuabaseRpcTransport } from "../transport.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Soulbound reliability ('Adalah), precision (Dabt), domain competence (Ikhtisas),
 * and anti-Sybil sponsored onboarding quotas ("creds").
 */
export function createCredsNamespace(rpc: MuabaseRpcTransport) {
  return {
    authorizeIssuer: async (args: { issuer: string; badge: string }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeIssuer", args);
    },
    issueDomainBadge: async (args: { account: string; badge: string }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "issueDomainBadge", args);
    },
    updateTrustScore: async (args: { account: string; scoreBps: number }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "updateTrustScore", args);
    },
    updatePrecisionScore: async (args: { account: string; scoreBps: number }) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "updatePrecisionScore", args);
    },
    configureSponsorPolicy: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "configureSponsorPolicy", args);
    },
    authorizeSponsoredAction: async (args: Record<string, any>) => {
      return rpc.transact(MUABASE_SERVICES.CREDS, "authorizeSponsoredAction", args);
    },
  };
}
