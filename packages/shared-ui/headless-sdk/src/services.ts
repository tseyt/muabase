/**
 * Canonical Muabase Wasm service account slugs matching `#[psibase::service(name = ...)]`.
 * Single source of truth used across SDK transport, namespaces, and tests to prevent slug drift.
 */
export const MUABASE_SERVICES = {
  // Primary Linux-style canonical slugs
  TOKENS: "tokens",
  LEASE: "lease",
  STAGED_TX: "staged-tx",
  EVAL: "eval",
  CLAIMS: "claims",
  TAKAFUL: "takaful",
  EXT_VAULT: "ext-vault",
  NETTING: "netting",
  YIELDS: "yields",
  AUTH_DELG: "auth-delg",
  CRED: "cred",
  WAQF: "waqf",
  MUAMALAT: "muamalat",
  BRANDING: "branding",
  GUILDS: "guilds",
  PRODUCERS: "producers",

  // Backwards-compatible aliases
  LEASE_ENGINE: "lease",
  EVALUATIONS: "eval",
  CLAIM_COUNCIL: "claims",
  EXTERNAL_VAULT: "ext-vault",
  CREDIT_CLEAR: "netting",
  WAQF_TREASURY: "waqf",
  MUAMALAT_TAHKIM: "muamalat",
  TOKEN_STREAM: "yields",
  CREDENTIALS: "cred",
  AUTH_DELEGATE: "auth-delg",
} as const;

export type MuabaseServiceSlug = (typeof MUABASE_SERVICES)[keyof typeof MUABASE_SERVICES];
