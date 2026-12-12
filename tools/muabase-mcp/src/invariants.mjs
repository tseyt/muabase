import { createHash } from "node:crypto";
import { CANONICAL_SERVICE_SLUGS, MUABASE_INVARIANTS } from "./catalog.mjs";

const HEX_64_RE = /^(?:0x)?[0-9a-fA-F]{64}$/;
const ISO_ALPHA2_RE = /^[A-Z]{2}$/;
const ASNAF_SET = new Set(MUABASE_INVARIANTS.hashesAndPrivacy.asnafCategories);

export function sha256Hex(input, prefix0x = true) {
  const hex = createHash("sha256").update(String(input), "utf8").digest("hex");
  return prefix0x ? `0x${hex}` : hex;
}

export function computeCommercialSplitCents(grossAmountCents) {
  const gross = Number(grossAmountCents);
  if (!Number.isSafeInteger(gross) || gross <= 0) {
    throw new Error(`grossAmountCents must be a positive safe integer, got ${grossAmountCents}`);
  }
  const mutualShieldReserveCents = Math.floor((gross * 400) / 10000);
  const platformFeeCents = Math.floor((gross * 300) / 10000);
  const ownerAmountCents = gross - mutualShieldReserveCents - platformFeeCents;
  return {
    mode: "COMMERCIAL_93_4_3",
    grossAmountCents: gross,
    ownerAmountCents,
    mutualShieldReserveCents,
    platformFeeCents,
    sumCheck: ownerAmountCents + mutualShieldReserveCents + platformFeeCents === gross,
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
    if (cfg.legalWrapperHash && !HEX_64_RE.test(String(cfg.legalWrapperHash))) {
      errors.push("legalWrapperHash must be a 32-byte hex SHA-256 digest (64 hex chars, optional 0x prefix).");
    }
  }

  if (service === "staged-tx" && (action === "recordAttestation" || action === "proposeRemittanceAttestation")) {
    const hashField = action === "recordAttestation" ? "evidenceHash" : "recipientCommitmentHash";
    const hashVal = data[hashField];
    if (!hashVal || !HEX_64_RE.test(String(hashVal))) {
      errors.push(`${hashField} must be a non-zero 32-byte SHA-256 hex digest (64 hex chars).`);
    }
    if (data.witnessQuorum !== undefined && Number(data.witnessQuorum) < 2) {
      errors.push(`Dual-Witness Gate Invariant: witnessQuorum (${data.witnessQuorum}) must be >= 2.`);
    }
    if (action === "proposeRemittanceAttestation") {
      if (data.corridorJurisdiction && !ISO_ALPHA2_RE.test(String(data.corridorJurisdiction))) {
        errors.push(`corridorJurisdiction must be an uppercase 2-letter ISO-3166-1 alpha-2 code, got '${data.corridorJurisdiction}'.`);
      }
      if (data.asnafCategory && !ASNAF_SET.has(String(data.asnafCategory))) {
        errors.push(`asnafCategory must be one of ${[...ASNAF_SET].join(", ")}.`);
      }
      if (data.nonCommercialPersonalDeclarationHash && !HEX_64_RE.test(String(data.nonCommercialPersonalDeclarationHash))) {
        errors.push("nonCommercialPersonalDeclarationHash must be a 32-byte SHA-256 hex digest.");
      }
    }
  }

  if (service === "ext-vault" && action === "createZakatRemittanceSplit") {
    if (Number(data.protocolFeeDeduction ?? 0) !== 0) {
      errors.push("Tamlik Violation: protocolFeeDeduction MUST be 0 for ZAKAT_TAMLIK_100.");
    }
    if (data.corridorJurisdiction && !ISO_ALPHA2_RE.test(String(data.corridorJurisdiction))) {
      errors.push(`corridorJurisdiction must be uppercase ISO-3166-1 alpha-2, got '${data.corridorJurisdiction}'.`);
    }
    if (data.recipientCommitmentHash && !HEX_64_RE.test(String(data.recipientCommitmentHash))) {
      errors.push("recipientCommitmentHash must be a 32-byte SHA-256 hex digest.");
    }
    if (data.zakatPrincipalAmount !== undefined && (!Number.isSafeInteger(Number(data.zakatPrincipalAmount)) || Number(data.zakatPrincipalAmount) <= 0)) {
      errors.push("zakatPrincipalAmount must be a positive integer in minor units.");
    }
  }

  if (service === "lease" && action === "createLease") {
    const gross = typeof data.grossPayment === "object" ? data.grossPayment?.value : data.grossPayment;
    if (gross !== undefined && !Number.isInteger(Number(gross))) {
      errors.push("grossPayment.value must be an integer in 4-decimal units ($1.00 = 10000). Never pass raw floats.");
    }
    if (data.preConditionEvidenceHash && !HEX_64_RE.test(String(data.preConditionEvidenceHash))) {
      errors.push("preConditionEvidenceHash must be a 32-byte SHA-256 hex digest.");
    }
    if (!data.charitySinkAccount) {
      warnings.push("charitySinkAccount omitted; defaults to 'waqf-sadaqah'.");
    }
  }

  // Generic check for any *Hash field
  for (const [k, v] of Object.entries(data)) {
    if (/Hash$/i.test(k) && typeof v === "string" && !HEX_64_RE.test(v)) {
      errors.push(`Field '${k}' looks like a SHA-256 hash but is not 64 hex chars (optional 0x prefix).`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function resolveGraphqlUrl(endpoint, service, transport = "gateway") {
  const base = endpoint.replace(/\/$/, "");
  if (transport === "subdomain") {
    const parsed = new URL(base);
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.hostname) || parsed.hostname.startsWith("[")) {
      throw new Error(
        `Subdomain transport cannot prepend '${service}.' to raw IP '${parsed.hostname}'. Use gateway transport or a hostname like http://muabase.localhost:8080.`,
      );
    }
    parsed.hostname = `${service}.${parsed.hostname}`;
    parsed.pathname = "/graphql";
    parsed.search = "";
    return parsed.toString();
  }
  return `${base}/api/${service}/graphql`;
}

export function resolveActionUrl(endpoint, service, action, transport = "gateway") {
  const base = endpoint.replace(/\/$/, "");
  if (transport === "subdomain") {
    const parsed = new URL(base);
    parsed.hostname = `${service}.${parsed.hostname}`;
    parsed.pathname = `/action/${action}`;
    parsed.search = "";
    return parsed.toString();
  }
  return `${base}/api/${service}/action/${action}`;
}
