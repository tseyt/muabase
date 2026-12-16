import { createHash } from "node:crypto";
import { CANONICAL_SERVICE_SLUGS, MUABASE_INVARIANTS } from "./catalog.mjs";

const HEX_64_RE = /^(?:0x)?[0-9a-fA-F]{64}$/;
const ZERO_HEX_64 = "0".repeat(64);
const ISO_ALPHA2_RE = /^[A-Z]{2}$/;
const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/;
const ASNAF_SET = new Set(MUABASE_INVARIANTS.hashesAndPrivacy.asnafCategories);

export function isNonZeroSha256Hex(value) {
  if (typeof value !== "string" || !HEX_64_RE.test(value)) return false;
  return value.replace(/^0x/i, "") !== ZERO_HEX_64;
}

export function sha256Hex(input, prefix0x = true) {
  const hex = createHash("sha256").update(String(input), "utf8").digest("hex");
  return prefix0x ? `0x${hex}` : hex;
}

export function computeCommercialSplitCents(grossAmountCents) {
  const gross = Number(grossAmountCents);
  if (!Number.isSafeInteger(gross) || gross <= 0) {
    throw new Error(`grossAmountCents must be a positive safe integer, got ${grossAmountCents}`);
  }
  const riskPoolReserveCents = Math.floor((gross * 400) / 10000);
  const platformFeeCents = Math.floor((gross * 300) / 10000);
  const ownerAmountCents = gross - riskPoolReserveCents - platformFeeCents;
  return {
    mode: "COMMERCIAL_93_4_3",
    grossAmountCents: gross,
    ownerAmountCents,
    riskPoolReserveCents,
    platformFeeCents,
    sumCheck: ownerAmountCents + riskPoolReserveCents + platformFeeCents === gross,
  };
}

export function computeZakatTamlikSplit(zakatPrincipalAmount, sadaqahTipAmount = 0, protocolFeeDeduction = 0) {
  const principal = Number(zakatPrincipalAmount);
  const tip = Number(sadaqahTipAmount);
  const fee = Number(protocolFeeDeduction);

  if (!Number.isSafeInteger(principal) || principal <= 0) {
    throw new Error(`zakatPrincipalAmount must be a positive safe integer, got ${zakatPrincipalAmount}`);
  }
  if (!Number.isSafeInteger(tip) || tip < 0) {
    throw new Error(`sadaqahTipAmount must be a non-negative safe integer, got ${sadaqahTipAmount}`);
  }
  if (fee !== 0) {
    throw new Error(`Tamlik Violation: protocolFeeDeduction MUST be 0 for ZAKAT_TAMLIK_100, got ${fee}`);
  }

  return {
    mode: "ZAKAT_TAMLIK_100",
    zakatPrincipalAmount: principal,
    beneficiaryReceivesAmount: principal,
    protocolFeeDeduction: 0,
    sadaqahTipAmount: tip,
    totalDonorOutflow: principal + tip,
    principalPreserved100Pct: true,
  };
}

/**
 * Validates a Muabase Wasm action call against canonical slugs and hardcoded protocol invariants.
 * Returns { valid, errors, warnings }.
 */
export function validateActionPayload(service, action, payload = {}) {
  const errors = [];
  const warnings = [];

  if (!CANONICAL_SERVICE_SLUGS.has(service)) {
    errors.push(
      `Non-canonical Wasm service slug '${service}'. Valid slugs: ${[...CANONICAL_SERVICE_SLUGS].join(", ")}`,
    );
  }
  if (!action || typeof action !== "string") {
    errors.push("Action name must be a non-empty string.");
  }

  const data = payload && typeof payload === "object" ? payload : {};

  if (service === "tokens" && action === "configureAssetPool") {
    const cfg = data.config ?? data;
    const ratio = Number(cfg.tangibleRatioBps ?? 10000);
    if (!Number.isFinite(ratio) || ratio < 5100 || ratio > 10000) {
      errors.push(
        `Bay' al-Dayn Violation: tangibleRatioBps (${ratio}) must be between 5100 and 10000 (51%–100% tangible asset floor).`,
      );
    }
    if (cfg.legalWrapperHash && !isNonZeroSha256Hex(String(cfg.legalWrapperHash))) {
      errors.push("legalWrapperHash must be a non-zero 32-byte hex SHA-256 digest (64 hex chars, optional 0x prefix).");
    }
  }

  if (
    service === "staged-tx" &&
    (action === "proposeEvidenceAttestation" || action === "proposeRemittanceAttestation")
  ) {
    const hashField =
      action === "proposeEvidenceAttestation" ? "subjectDigest" : "recipientCommitmentHash";
    const hashVal = data[hashField] ?? data.subject_digest ?? data.recipient_commitment_hash;
    if (!hashVal || !isNonZeroSha256Hex(String(hashVal))) {
      errors.push(`${hashField} must be a non-zero 32-byte SHA-256 hex digest (64 hex chars).`);
    }
    const quorum = data.witnessQuorum ?? data.witness_quorum;
    if (quorum !== undefined && Number(quorum) < 2) {
      errors.push(`Dual-Witness Gate Invariant: witnessQuorum (${quorum}) must be >= 2.`);
    }
    if (action === "proposeEvidenceAttestation") {
      if (!data.namespace || typeof data.namespace !== "string" || !data.namespace.trim()) {
        errors.push("namespace must be a non-empty tenant account name.");
      }
      const schemaHash = data.schemaHash ?? data.schema_hash;
      if (schemaHash && !isNonZeroSha256Hex(String(schemaHash))) {
        errors.push("schemaHash must be a non-zero 32-byte SHA-256 hex digest.");
      }
    }
    if (action === "proposeRemittanceAttestation") {
      if (data.corridorJurisdiction && !ISO_ALPHA2_RE.test(String(data.corridorJurisdiction))) {
        errors.push(`corridorJurisdiction must be an uppercase 2-letter ISO-3166-1 alpha-2 code, got '${data.corridorJurisdiction}'.`);
      }
      if (data.asnafCategory && !ASNAF_SET.has(String(data.asnafCategory))) {
        errors.push(`asnafCategory must be one of ${[...ASNAF_SET].join(", ")}.`);
      }
      if (
        data.nonCommercialPersonalDeclarationHash &&
        !isNonZeroSha256Hex(String(data.nonCommercialPersonalDeclarationHash))
      ) {
        errors.push("nonCommercialPersonalDeclarationHash must be a non-zero 32-byte SHA-256 hex digest.");
      }
    }
  }

  if (service === "claims" && action === "submitTriageCase") {
    if (!data.namespace || typeof data.namespace !== "string" || !data.namespace.trim()) {
      errors.push("namespace must be a non-empty tenant account name.");
    }
    const digests = data.evidenceDigests ?? data.evidence_digests;
    if (!Array.isArray(digests) || digests.length === 0) {
      errors.push("evidenceDigests must contain at least one non-zero 32-byte SHA-256 hex digest.");
    } else {
      digests.forEach((d, idx) => {
        if (!isNonZeroSha256Hex(String(d))) {
          errors.push(`evidenceDigests[${idx}] must be a non-zero 32-byte SHA-256 hex digest.`);
        }
      });
    }
    const cap = data.capAmount ?? data.cap_amount;
    const capVal = typeof cap === "object" ? cap?.value : cap;
    if (capVal === undefined || !Number.isInteger(Number(capVal)) || Number(capVal) <= 0) {
      errors.push("capAmount.value must be a positive integer in 4-decimal units.");
    }
    const reqApprovals = data.requiredApprovals ?? data.required_approvals;
    if (reqApprovals !== undefined && Number(reqApprovals) < 2) {
      errors.push(`Bayyinah Violation: requiredApprovals (${reqApprovals}) must be >= 2.`);
    }
  }

  if (service === "evals" && action === "createRankingRound") {
    if (!data.namespace || typeof data.namespace !== "string" || !data.namespace.trim()) {
      errors.push("namespace must be a non-empty tenant account name.");
    }
    const candidates = data.candidateDigests ?? data.candidate_digests;
    if (!Array.isArray(candidates) || candidates.length < 2) {
      errors.push("candidateDigests must contain at least 2 distinct non-zero 32-byte SHA-256 artifact digests.");
    } else {
      const seen = new Set();
      candidates.forEach((d, idx) => {
        const s = String(d);
        if (!isNonZeroSha256Hex(s)) {
          errors.push(`candidateDigests[${idx}] must be a non-zero 32-byte SHA-256 hex digest.`);
        } else {
          const norm = s.replace(/^0x/i, "").toLowerCase();
          if (seen.has(norm)) {
            errors.push("candidateDigests must not contain duplicate artifact digests.");
          }
          seen.add(norm);
        }
      });
    }
  }

  if (service === "evals" && action === "recordPairwiseVote") {
    const win = data.winnerDigest ?? data.winner_digest;
    const lose = data.loserDigest ?? data.loser_digest;
    if (!win || !isNonZeroSha256Hex(String(win))) {
      errors.push("winnerDigest must be a non-zero 32-byte SHA-256 artifact digest.");
    }
    if (!lose || !isNonZeroSha256Hex(String(lose))) {
      errors.push("loserDigest must be a non-zero 32-byte SHA-256 artifact digest.");
    }
    if (
      win &&
      lose &&
      String(win).replace(/^0x/i, "").toLowerCase() ===
        String(lose).replace(/^0x/i, "").toLowerCase()
    ) {
      errors.push("winnerDigest and loserDigest must be distinct.");
    }
  }

  if (service === "payrails" && action === "createZakatRemittanceSplit") {
    if (Number(data.protocolFeeDeduction ?? 0) !== 0) {
      errors.push("Tamlik Violation: protocolFeeDeduction MUST be 0 for ZAKAT_TAMLIK_100.");
    }
    if (data.corridorJurisdiction && !ISO_ALPHA2_RE.test(String(data.corridorJurisdiction))) {
      errors.push(`corridorJurisdiction must be uppercase ISO-3166-1 alpha-2, got '${data.corridorJurisdiction}'.`);
    }
    if (data.recipientCommitmentHash && !isNonZeroSha256Hex(String(data.recipientCommitmentHash))) {
      errors.push("recipientCommitmentHash must be a non-zero 32-byte SHA-256 hex digest.");
    }
    if (
      data.zakatPrincipalAmount !== undefined &&
      (!Number.isSafeInteger(Number(data.zakatPrincipalAmount)) || Number(data.zakatPrincipalAmount) <= 0)
    ) {
      errors.push("zakatPrincipalAmount must be a positive integer in minor units.");
    }
  }

  if (service === "lease" && action === "createLease") {
    const gross = typeof data.grossPayment === "object" ? data.grossPayment?.value : data.grossPayment;
    if (gross !== undefined && !Number.isInteger(Number(gross))) {
      errors.push("grossPayment.value must be an integer in 4-decimal units ($1.00 = 10000). Never pass raw floats.");
    }
    if (data.preConditionEvidenceHash && !isNonZeroSha256Hex(String(data.preConditionEvidenceHash))) {
      errors.push("preConditionEvidenceHash must be a non-zero 32-byte SHA-256 hex digest.");
    }
    if (!data.charitySinkAccount) {
      warnings.push("charitySinkAccount omitted; defaults to 'charity'.");
    }
  }

  if (service === "groups" && action === "createGroup") {
    if (!data.label || typeof data.label !== "string" || !data.label.trim()) {
      errors.push("label must be a non-empty Group label.");
    }
    const charterHash = data.charterHash ?? data.charter_hash;
    if (!charterHash || !isNonZeroSha256Hex(String(charterHash))) {
      errors.push("charterHash must be a non-zero 32-byte SHA-256 hex digest.");
    }
  }

  if (service === "groups" && action === "createCircle") {
    if (!data.namespace || typeof data.namespace !== "string" || !data.namespace.trim()) {
      errors.push("namespace must be a non-empty tenant account name.");
    }
    if (!data.label || typeof data.label !== "string" || !data.label.trim()) {
      errors.push("label must be a non-empty Circle label.");
    }
    const mandateHash = data.mandateHash ?? data.mandate_hash;
    if (!mandateHash || !isNonZeroSha256Hex(String(mandateHash))) {
      errors.push("mandateHash must be a non-zero 32-byte SHA-256 hex digest.");
    }
    const rawMin = data.minSize ?? data.min_size;
    const rawMax = data.maxSize ?? data.max_size;
    const minSize = rawMin === undefined || Number(rawMin) === 0 ? 3 : Number(rawMin);
    const maxSize = rawMax === undefined || Number(rawMax) === 0 ? 7 : Number(rawMax);
    if (
      !Number.isInteger(minSize) ||
      !Number.isInteger(maxSize) ||
      minSize < 1 ||
      minSize > maxSize ||
      maxSize > 64
    ) {
      errors.push(`Circle bounds Violation: require 1 <= minSize (${minSize}) <= maxSize (${maxSize}) <= 64 (default 3–7).`);
    }
    const quorum = data.quorumThreshold ?? data.quorum_threshold;
    if (quorum !== undefined && (!Number.isInteger(Number(quorum)) || Number(quorum) < 1)) {
      errors.push("quorumThreshold must be a positive integer >= 1.");
    }
  }

  if (service === "groups" && action === "proposeRecall") {
    const digest = data.evidenceDigest ?? data.evidence_digest;
    if (!digest || !isNonZeroSha256Hex(String(digest))) {
      errors.push("evidenceDigest must be a non-zero 32-byte SHA-256 hex digest.");
    }
    const reqApprovals = data.requiredApprovals ?? data.required_approvals;
    if (reqApprovals !== undefined && Number(reqApprovals) < 2) {
      errors.push(`Bayyinah Violation: requiredApprovals (${reqApprovals}) must be >= 2 for binary recall.`);
    }
  }

  // Generic check for any *Hash field
  for (const [k, v] of Object.entries(data)) {
    if (/Hash$/i.test(k) && typeof v === "string" && !isNonZeroSha256Hex(v)) {
      errors.push(`Field '${k}' looks like a SHA-256 hash but is not a non-zero 64 hex char digest (optional 0x prefix).`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

function buildSubdomainUrl(endpoint, service, pathname) {
  const parsed = new URL(endpoint.replace(/\/$/, ""));
  if (IPV4_RE.test(parsed.hostname) || parsed.hostname.startsWith("[") || parsed.hostname.includes(":")) {
    throw new Error(
      `Subdomain transport cannot prepend '${service}.' to raw IP '${parsed.hostname}'. Use gateway transport or a hostname like http://muabase.localhost:8080.`,
    );
  }
  parsed.hostname = `${service}.${parsed.hostname}`;
  parsed.pathname = pathname;
  parsed.search = "";
  return parsed.toString();
}

export function resolveGraphqlUrl(endpoint, service, transport = "gateway") {
  const base = endpoint.replace(/\/$/, "");
  if (transport === "subdomain") {
    return buildSubdomainUrl(base, service, "/graphql");
  }
  return `${base}/api/${service}/graphql`;
}

export function resolveActionUrl(endpoint, service, action, transport = "gateway") {
  const base = endpoint.replace(/\/$/, "");
  if (transport === "subdomain") {
    return buildSubdomainUrl(base, service, `/action/${action}`);
  }
  return `${base}/api/${service}/action/${action}`;
}
