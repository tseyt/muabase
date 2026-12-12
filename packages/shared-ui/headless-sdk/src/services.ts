/**
 * Canonical Muabase Wasm service account slugs matching `#[psibase::service(name = ...)]`.
 * Single source of truth used across SDK transport, namespaces, and tests to prevent slug drift.
 */
export const MUABASE_SERVICES = {
  TOKENS: "tokens",
  LEASE_ENGINE: "lease",
  STAGED_TX: "staged-tx",
  EVALUATIONS: "eval",
  CLAIM_COUNCIL: "claims",
  EXTERNAL_VAULT: "ext-vault",
  CREDIT_CLEAR: "netting",
  WAQF_TREASURY: "waqf",
  MUAMALAT_TAHKIM: "muamalat",
  TOKEN_STREAM: "yields",
  GUILDS: "guilds",
  CREDENTIALS: "cred",
  PRODUCERS: "producers",
  AUTH_DELEGATE: "auth-delg",
} as const;

export type MuabaseServiceSlug = (typeof MUABASE_SERVICES)[keyof typeof MUABASE_SERVICES];
