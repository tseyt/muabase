/**
 * Canonical Muabase Wasm service account slugs matching `#[psibase::service(name = ...)]`.
 * Single source of truth used across SDK transport, namespaces, and tests to prevent slug drift.
 *
 * Naming convention:
 * - Plural for countable collections: tokens, evals, claims, yields, creds, guilds, producers
 * - Singular for uncountable protocols/subsystems: lease, escrow, takaful, waqf, netting, branding, ext-vault, staged-tx, auth-delg
 */
export const MUABASE_SERVICES = {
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
} as const;

export type MuabaseServiceSlug = (typeof MUABASE_SERVICES)[keyof typeof MUABASE_SERVICES];
