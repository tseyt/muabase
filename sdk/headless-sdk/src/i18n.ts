/**
 * Client-side dual-locale terminology dictionary (30 canonical keys).
 *
 * Replaces the legacy on-chain `branding` terminology table so `"institutional"` vs.
 * `"muamalat"` presentation lives purely at the client layer while canonical protocol
 * slugs and state remain immutable.
 */

export type TerminologyLocale = "institutional" | "muamalat";

export interface TerminologyEntry {
  key: string;
  institutional: string;
  muamalat: string;
  service: string;
  description: string;
}

export const CANONICAL_TERMINOLOGY: readonly TerminologyEntry[] = [
  {
    key: "asset_pool",
    institutional: "RWA Asset Series / Series LLC",
    muamalat: "Sukuk al-Qirad / Musharakah",
    service: "tokens",
    description:
      "Fractional co-ownership of real physical assets with shared revenue and par-value floor (>= 51%).",
  },
  {
    key: "lease",
    institutional: "Fixed Lease / P2P Rental",
    muamalat: "Ijarah al-A‘yan wa al-Manafi‘",
    service: "lease",
    description:
      "Separation of permanent asset ownership from temporary right-of-use with 93%/4%/3% splits.",
  },
  {
    key: "equity_lease",
    institutional: "Progressive Lease-to-Own / Equity Lease",
    muamalat: "Musharakah Mutanaqisah",
    service: "lease",
    description:
      "Gradual transfer of fractional asset equity alongside decreasing rental installments.",
  },
  {
    key: "risk_pool",
    institutional: "Mutual Risk Pool",
    muamalat: "Takaful (Tabarru‘ & Ta‘awun)",
    service: "riskpool",
    description:
      "Member-owned mutual risk pool (4% split) operating on cooperative loss-sharing with pro-rata underwriting surplus rebates.",
  },
  {
    key: "claim_council",
    institutional: "Peer Triage Committee",
    muamalat: "Majlis al-Tahkim & Shura",
    service: "claims",
    description:
      "3-peer rapid damage arbitration committee verifying cryptographic evidence digests.",
  },
  {
    key: "evals",
    institutional: "Objective Bounty & Claim Ranking",
    muamalat: "Ju‘alah Halaqa",
    service: "evals",
    description:
      "Wasm Schulze Condorcet pairwise tournaments for verified work, restaurants, and claims (never people).",
  },
  {
    key: "principal_lock",
    institutional: "Trust Principal Preservation Lock",
    muamalat: "Hifz Asl al-Waqf",
    service: "auth-delg",
    description:
      "Strict mathematical lock preventing outward capital consumption transfers from principal accounts.",
  },
  {
    key: "priority_window",
    institutional: "Co-Owner Right of First Refusal",
    muamalat: "Haqq al-Shuf‘ah",
    service: "tokens",
    description:
      "Mandatory 24-hour exclusive pre-emption window for existing fractional co-owners.",
  },
  {
    key: "charity_sink",
    institutional: "Public Endowment Charity Sink",
    muamalat: "Masraf al-Sadaqah",
    service: "lease",
    description:
      "100% of punitive late penalties and cancellation surcharges route to 'charity'.",
  },
  {
    key: "netting",
    institutional: "Multilateral Invoice Netting",
    muamalat: "Muqassah",
    service: "netting",
    description: "Zero-fee algorithmic B2B debt set-off between reciprocal trading partners.",
  },
  {
    key: "liquidity_bridge",
    institutional: "Earned-Respect Liquidity Bridge",
    muamalat: "Wajahah & Hawalah",
    service: "netting",
    description:
      "Debt novation and liquidity routing backed by verified commercial reputation.",
  },
  {
    key: "domain_badge",
    institutional: "Domain Competence Credential",
    muamalat: "Ikhtisas (Domain Specialization)",
    service: "creds",
    description:
      "Soulbound specialization credential (e.g., humanitarian-verifier, rwa-appraiser, cpa-auditor).",
  },
  {
    key: "tangible_floor",
    institutional: "Tangible Asset Backing Floor (>= 51%)",
    muamalat: "Nisbat al-‘Ayn al-Haqiqiyyah",
    service: "tokens",
    description:
      "Hardcoded >= 5100 bps tangible physical asset backing floor barring naked debt speculation.",
  },
  {
    key: "evidence_gate",
    institutional: "Dual-Witness Evidentiary Gate",
    muamalat: "Bayyinah (Dual Proof / Attestation)",
    service: "staged-tx",
    description:
      "2-witness quorum verification of SHA-256 Ricardian photo/receipt digests (H(M)).",
  },
  {
    key: "payrails",
    institutional: "Non-Custodial Multi-Chain Splits",
    muamalat: "Amanah Ghayr Hiyaziyyah (Trustee Escrow)",
    service: "payrails",
    description:
      "0-key client-side execution via Stripe Connect, Bitcoin Taproot Miniscript, and EVM Safe.",
  },
  {
    key: "group",
    institutional: "Group / Trade Guild & Cooperative",
    muamalat: "Jama'ah / Niqabah (Sharikah)",
    service: "groups",
    description:
      "Recursive standing community, trade guild, chapter, or time-bounded cohort bounded by MAX_CONCENTRIC_DEPTH = 8.",
  },
  {
    key: "circle",
    institutional: "Decision Circle / Roundtable & Review Panel",
    muamalat: "Halaqat al-Shura / Majlis",
    service: "groups",
    description:
      "Bounded deliberation unit (default 3–7 peers, flexible 1–64) executing quorum governance, evidence-gated recall, and opt-in Shura delegation.",
  },
  {
    key: "zakat_tamlik",
    institutional: "Zero-Fee Direct Principal Vault (100% Beneficiary Delivery)",
    muamalat: "Zakat Tamlik Vault (Tamlik al-Asnaf 100%)",
    service: "payrails",
    description:
      "100% principal delivery to verified beneficiaries (protocolFeeDeduction MUST be 0).",
  },
  {
    key: "asnaf_gate",
    institutional: "Zero-PII Dual-Witness Beneficiary Eligibility Gate",
    muamalat: "Asnaf Verification Gate (Bayyinat Istihqaq al-Zakat)",
    service: "staged-tx",
    description:
      "Salted SHA-256 beneficiary commitment verified by >= 2 humanitarian-verifier witnesses.",
  },
  {
    key: "fx_bridge",
    institutional: "Licensed Non-Custodial Bridge Liquidity Desk",
    muamalat: "Bridge Liquidity Desk (Maktab al-Sarf wa al-Hawalah)",
    service: "netting",
    description:
      "Transparent ISO-3166-1 alpha-2 bridge corridor discovery with capped FX spreads.",
  },
  {
    key: "sadaqah_tip",
    institutional: "Optional Donor Infrastructure & FX Subsidy Split",
    muamalat: "Tabarru‘ / Sadaqah Nafilah Infrastructure Split",
    service: "payrails",
    description:
      "Separate voluntary donor tip funding gas, node ops, and corridor FX spreads without touching Zakat principal.",
  },
  {
    key: "remittance",
    institutional: "Non-Commercial P2P Personal Remittance Attestation",
    muamalat: "Hawalah Shakhsiyyah & Iqrar Ghayr Tijari",
    service: "staged-tx",
    description: "Zero-PII non-commercial personal remittance declaration digest.",
  },
  {
    key: "waqf",
    institutional: "Perpetual Endowment & Corpus Lock",
    muamalat: "Waqf Endowment (Hifz Asl al-Waqf)",
    service: "waqf",
    description:
      "Immutable locked-corpus endowment with shurut periodic tranche caps, quorum/auditor yield attestation, and board key recovery.",
  },
  {
    key: "escrow",
    institutional: "Commercial Milestone Escrow & 2-of-3 Arbitration",
    muamalat: "Commercial Muamalat & Native Tahkim Arbitration",
    service: "escrow",
    description:
      "Scholar-attested Istisna' / Mudarabah milestone escrow with odd-panel (>= 3) Tahkim dispute resolution.",
  },
  {
    key: "amanah_custody",
    institutional: "Segregated Full-Reserve Custody",
    muamalat: "Wadi‘ah Yad Amanah",
    service: "custody",
    description:
      "Segregated full-reserve fiduciary custody with strict compartment isolation (zero commingling).",
  },
  {
    key: "shura_cocustody",
    institutional: "2-of-3 Multi-Party Co-Custody",
    muamalat: "Shura Co-Custody (2-of-3)",
    service: "custody",
    description:
      "2-of-3 collaborative custody posture across user, custodian, and guardian circle with timelocked unilateral exit.",
  },
  {
    key: "solvency_proof",
    institutional: "Continuous Proof of Reserve & Solvency Freeze",
    muamalat: "Bayyinat al-Mala’ah (Reserve Solvency Proof)",
    service: "custody",
    description:
      "Accredited CPA reserve attestations freezing new inflows/fee draws on shortfall or stale proof while keeping depositor withdrawals open.",
  },
  {
    key: "tathir_purification",
    institutional: "Non-Operating Float Interest Purification",
    muamalat: "Tathir (Float Interest Purification)",
    service: "custody",
    description:
      "100% deterministic sweep of unavoidable legacy float interest directly to the canonical 'charity' sink.",
  },
  {
    key: "mirath_recovery",
    institutional: "Timelocked Inheritance & Key Recovery",
    muamalat: "Mirath Estate & Key Recovery",
    service: "custody",
    description:
      "Timelocked, quorum-approved custody transfer for lost keys, Mirath estate directives, or unilateral user exit.",
  },
  {
    key: "intent_preview",
    institutional: "Deterministic Pre-Flight Intent Receipt",
    muamalat: "Niyyah & Ikhtiyar (Intent Preview)",
    service: "custody",
    description:
      "Deterministic muabase.intent.v1 pre-flight consequence summary and SHA-256 intent_hash signed before state mutation.",
  },
];

const TERMINOLOGY_ALIASES: Record<string, string> = {
  rwa: "asset_pool",
  rental: "lease",
  lease_to_own: "equity_lease",
  riskpool: "risk_pool",
  takaful: "risk_pool",
  mutual_shield: "risk_pool",
  claims: "claim_council",
  eval: "evals",
  credit_clear: "netting",
  external_vault: "payrails",
  ext_vault: "payrails",
  settle: "payrails",
  rofr: "priority_window",
  ikhtisas: "domain_badge",
  tangible_ratio: "tangible_floor",
  endowment_policy: "principal_lock",
  guild: "group",
  guilds: "group",
  niqabah: "group",
  jamaah: "group",
  pod: "circle",
  guild_pod: "circle",
  subgroup: "circle",
  subgroups: "circle",
  roundtable: "circle",
  panel: "circle",
  halaqa: "circle",
  bayyinah: "evidence_gate",
  hawalah: "liquidity_bridge",
  zakat_tamlik_vault: "zakat_tamlik",
  bridge_liquidity_desk: "fx_bridge",
  personal_remittance: "remittance",
  waqf_treasury: "waqf",
  muamalat_tahkim: "escrow",
  tahkim: "escrow",
  custody: "amanah_custody",
  wadiah: "amanah_custody",
  shura: "shura_cocustody",
  co_custody: "shura_cocustody",
  solvency: "solvency_proof",
  proof_of_reserve: "solvency_proof",
  tathir: "tathir_purification",
  purification: "tathir_purification",
  mirath: "mirath_recovery",
  inheritance_recovery: "mirath_recovery",
  intent: "intent_preview",
};

const BY_KEY = new Map<string, TerminologyEntry>(
  CANONICAL_TERMINOLOGY.map((entry) => [entry.key, entry]),
);

export function getTerminologyDictionary(): TerminologyEntry[] {
  return CANONICAL_TERMINOLOGY.map((entry) => ({ ...entry }));
}

export function translateTerm(
  query: string,
  locale: TerminologyLocale = "institutional",
): string {
  if (typeof query !== "string") {
    return String(query);
  }
  const normalized = query.trim().toLowerCase();
  const resolvedKey = TERMINOLOGY_ALIASES[normalized] ?? normalized;
  const entry =
    BY_KEY.get(resolvedKey) ??
    CANONICAL_TERMINOLOGY.find(
      (e) =>
        e.institutional.toLowerCase() === normalized || e.muamalat.toLowerCase() === normalized,
    );
  if (!entry) {
    return query;
  }
  return locale === "muamalat" ? entry.muamalat : entry.institutional;
}
