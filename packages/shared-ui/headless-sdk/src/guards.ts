import type { CreateZakatRemittanceSplitInput } from "./types.js";

const SHA256_HEX_RE = /^(?:0x)?([0-9a-fA-F]{64})$/;
const ZERO_SHA256_HEX = "0".repeat(64);
const ISO_CORRIDOR_RE = /^[A-Z]{2}$/;
const BPS_DENOMINATOR = 10_000;

export function assertPositiveInteger(value: number, fieldName: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`);
  }
  return value;
}

export function assertNonNegativeInteger(value: number, fieldName: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative integer`);
  }
  return value;
}

export function assertTangibleRatioBps(tangibleRatioBps: number): number {
  if (!Number.isInteger(tangibleRatioBps) || tangibleRatioBps < 5100 || tangibleRatioBps > BPS_DENOMINATOR) {
    throw new Error(
      `Bay' al-Dayn Violation: tangibleRatioBps (${tangibleRatioBps}) must be between 5100 and ${BPS_DENOMINATOR} (51%–100% tangible asset floor)`,
    );
  }
  return tangibleRatioBps;
}

export function assertWitnessQuorum(witnessQuorum: number, minQuorum = 2): number {
  if (!Number.isInteger(witnessQuorum) || witnessQuorum < minQuorum) {
    throw new Error(
      `Bayyinah Violation: Dual-witness quorum invariant requires witnessQuorum >= ${minQuorum}, got ${witnessQuorum}`,
    );
  }
  return witnessQuorum;
}

/**
 * Client-side Zero-PII guard: ensures `digestHex` is an exact, non-zero 32-byte SHA-256 hex string
 * (`0x`-prefixed or 64 raw hex chars) and never plaintext beneficiary PII.
 */
export function assertValidSha256Commitment(
  digestHex: string,
  fieldName = "recipientCommitmentHash",
): string {
  const match = SHA256_HEX_RE.exec(digestHex);
  if (!match) {
    throw new Error(
      `PII Guard Violation: ${fieldName} must be an exact 32-byte (64-hex-char) SHA-256 digest; plaintext PII is strictly forbidden`,
    );
  }
  const rawHex = match[1].toLowerCase();
  if (rawHex === ZERO_SHA256_HEX) {
    throw new Error(
      `PII Guard Violation: ${fieldName} cannot be an uninitialized all-zero 32-byte digest`,
    );
  }
  return `0x${rawHex}`;
}

const PSIBASE_ACCOUNT_RE = /^[a-z][a-z0-9-]{0,17}$/;

export function assertNamespace(namespace: string): string {
  const trimmed = typeof namespace === "string" ? namespace.trim() : "";
  if (!PSIBASE_ACCOUNT_RE.test(trimmed)) {
    throw new Error(
      `namespace '${namespace}' must be a valid Psibase account name (1-18 lowercase letters, digits, or hyphens starting with a letter)`,
    );
  }
  return trimmed;
}

export function assertNonEmptyEvidenceDigests(
  digests: string[],
  fieldName = "evidenceDigests",
): string[] {
  if (!Array.isArray(digests) || digests.length === 0) {
    throw new Error(`${fieldName} must contain at least one non-zero 32-byte SHA-256 digest`);
  }
  return digests.map((d, i) => assertValidSha256Commitment(d, `${fieldName}[${i}]`));
}

export function assertDistinctCandidateDigests(digests: string[]): string[] {
  if (!Array.isArray(digests) || digests.length < 2) {
    throw new Error("candidateDigests must contain at least 2 distinct non-zero 32-byte SHA-256 artifact digests");
  }
  const normalized = digests.map((d, i) =>
    assertValidSha256Commitment(d, `candidateDigests[${i}]`),
  );
  if (new Set(normalized).size !== normalized.length) {
    throw new Error("candidateDigests must not contain duplicate artifact digests");
  }
  return normalized;
}

/**
 * Client-side corridor code guard: enforces uppercase ISO-3166-1 alpha-2 bridge codes (e.g. `"TR"`, `"AE"`, `"UA"`, `"UZ"`).
 */
export function assertValidCorridorJurisdiction(corridor: string): string {
  if (!ISO_CORRIDOR_RE.test(corridor)) {
    throw new Error(
      `PII & Compliance Violation: corridorJurisdiction '${corridor}' must be a 2-letter uppercase ISO-3166-1 alpha-2 bridge code (e.g. TR, AE, UA, UZ)`,
    );
  }
  return corridor;
}

/**
 * Client-side *Tamlik* principal conservation guard:
 * Rejects any attempt to deduct protocol fees, gas, or FX spread from `zakatPrincipalAmount`
 * when `mode === "ZAKAT_TAMLIK_100"`.
 */
export function assertZakatTamlikSplitInvariant(input: CreateZakatRemittanceSplitInput): {
  mode: "COMMERCIAL_93_4_3" | "ZAKAT_TAMLIK_100";
  zakatPrincipalAmount: number;
  sadaqahTipAmount: number;
  protocolFeeDeduction: number;
} {
  const mode = input.mode ?? "ZAKAT_TAMLIK_100";
  const zakatPrincipalAmount = input.zakatPrincipalAmount;
  const sadaqahTipAmount = input.sadaqahTipAmount ?? 0;
  const protocolFeeDeduction = input.protocolFeeDeduction ?? 0;

  if (!Number.isInteger(zakatPrincipalAmount) || zakatPrincipalAmount <= 0) {
    throw new Error("zakatPrincipalAmount must be a positive integer in minor token units");
  }
  if (!Number.isInteger(sadaqahTipAmount) || sadaqahTipAmount < 0) {
    throw new Error("sadaqahTipAmount must be a non-negative integer in minor token units");
  }
  if (!Number.isInteger(protocolFeeDeduction) || protocolFeeDeduction < 0) {
    throw new Error("protocolFeeDeduction must be a non-negative integer in minor token units");
  }
  if (mode === "ZAKAT_TAMLIK_100" && protocolFeeDeduction > 0) {
    throw new Error(
      `Tamlik Violation: ZAKAT_TAMLIK_100 strictly forbids deducting any protocol fee, gas, or FX spread (${protocolFeeDeduction}) from zakatPrincipalAmount (${zakatPrincipalAmount})`,
    );
  }

  return { mode, zakatPrincipalAmount, sadaqahTipAmount, protocolFeeDeduction };
}

/**
 * Integer basis-point 93% / 4% / 3% commercial split matching `muabase_institutional::compute_commercial_split`.
 * Assigns any integer division truncation remainder to `ownerAmount` so exact conservation always holds.
 */
export function computeCommercialSplitCents(grossAmountCents: number): {
  ownerAmountCents: number;
  mutualShieldReserveCents: number;
  platformFeeCents: number;
} {
  assertPositiveInteger(grossAmountCents, "grossAmountCents");
  const platformFeeCents = Math.floor((grossAmountCents * 300) / BPS_DENOMINATOR);
  const mutualShieldReserveCents = Math.floor((grossAmountCents * 400) / BPS_DENOMINATOR);
  const ownerAmountCents = grossAmountCents - platformFeeCents - mutualShieldReserveCents;
  return { ownerAmountCents, mutualShieldReserveCents, platformFeeCents };
}
