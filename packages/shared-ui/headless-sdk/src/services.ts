/**
 * Canonical Muabase Wasm service account slugs matching `#[psibase::service(name = ...)]`.
 * Single source of truth used across SDK transport, namespaces, and tests to prevent slug drift.
 *
 * Naming convention:
 * - Plural for countable collections: tokens, evals, claims, yields, creds, guilds, producers
 * - Singular for uncountable protocols/subsystems: lease, escrow, takaful, waqf, netting, branding, ext-vault, staged-tx, auth-delg
 */
export const MUABASE_SERVICES = {
  // Primary Linux-style canonical slugs
  TOKENS: "tokens",
  LEASE: "lease",
  STAGED_TX: "staged-tx",
  EVALS: "evals",
  CLAIMS: "claims",
  TAKAFUL: "takaful",
  EXT_VAULT: "ext-vault",
  NETTING: "netting",
  YIELDS: "yields",
  AUTH_DELG: "auth-delg",
  CREDS: "creds",
  WAQF: "waqf",
  ESCROW: "escrow",
  BRANDING: "branding",
  GUILDS: "guilds",
  PRODUCERS: "producers",

  // Backwards-compatible aliases
  LEASE_ENGINE: "lease",
  EVALUATIONS: "evals",
  CLAIM_COUNCIL: "claims",
  EXTERNAL_VAULT: "ext-vault",
  CREDIT_CLEAR: "netting",
  WAQF_TREASURY: "waqf",
  MUAMALAT_TAHKIM: "escrow",
  TOKEN_STREAM: "yields",
  CREDENTIALS: "creds",
  AUTH_DELEGATE: "auth-delg",
} as const;

export type MuabaseServiceSlug = (typeof MUABASE_SERVICES)[keyof typeof MUABASE_SERVICES];
