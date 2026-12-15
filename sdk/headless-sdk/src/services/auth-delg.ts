import type { MuabaseRpcTransport } from "../transport.js";
import { assertValidSha256Commitment } from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Immutable Hifz Asl al-Waqf principal preservation lock & scoped WebAuthn passkeys ("auth-delg").
 */
export function createAuthDelgNamespace(rpc: MuabaseRpcTransport) {
  return {
    setEndowmentPolicy: async (args: {
      principalAccount: string;
      yieldDestination: string;
      locked: boolean;
      shurutHash?: string;
    }) => {
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "setEndowmentPolicy", {
        principal_account: args.principalAccount,
        yield_destination: args.yieldDestination,
        locked: args.locked,
        ...(args.shurutHash
          ? { shurut_hash: assertValidSha256Commitment(args.shurutHash, "shurutHash") }
          : {}),
      });
    },
    registerPasskey: async (args: {
      credentialIdHash: string;
      rpIdHash: string;
      spkiDerHex: string;
      allowedServices: string[];
      recoveryAuthority: string;
      requireUserVerification?: boolean;
    }) => {
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "registerPasskey", {
        credential_id_hash: assertValidSha256Commitment(args.credentialIdHash, "credentialIdHash"),
        rp_id_hash: assertValidSha256Commitment(args.rpIdHash, "rpIdHash"),
        spki_der_hex: args.spkiDerHex,
        allowed_services: args.allowedServices,
        recovery_authority: args.recoveryAuthority,
        require_user_verification: args.requireUserVerification ?? false,
      });
    },
    revokePasskey: async (credentialIdHash: string) => {
      return rpc.transact(MUABASE_SERVICES.AUTH_DELG, "revokePasskey", {
        credential_id_hash: assertValidSha256Commitment(credentialIdHash, "credentialIdHash"),
      });
    },
    getEndowmentPolicy: async (account: string) => {
      const data = await rpc.query<{ endowmentPolicy: Record<string, any> | null }>(
        MUABASE_SERVICES.AUTH_DELG,
        `query EndowmentPolicy($account: String!) {
          endowmentPolicy(account: $account) {
            principalAccount
            yieldDestination
            locked
          }
        }`,
        { account },
      );
      return data.endowmentPolicy ?? null;
    },
  };
}
