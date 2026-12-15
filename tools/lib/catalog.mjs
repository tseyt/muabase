/**
 * Canonical Muabase service catalog, 25-key dual-locale terminology dictionary,
 * and hardcoded protocol invariants. Single source of truth for CLI, MCP, and drift tests.
 */

export const MUABASE_SERVICES = [
  {
    slug: "tokens",
    canonicalKeys: ["asset_pool", "tangible_floor", "priority_window"],
    tables: ["AssetPoolTable"],
    actions: ["configureAssetPool", "credit", "debit"],
    description:
      "RWA asset pool creation, par-value floor (>= 5100 bps tangible backing), and 24h co-owner ROFR configuration.",
  },
  {
    slug: "lease",
    canonicalKeys: ["lease", "equity_lease", "charity_sink"],
    tables: ["LeaseTable"],
    actions: [
      "createLease",
      "settleLeasePayment",
      "confirmCleanReturn",
      "processLateReturn",
      "settleCancellation",
    ],
    description:
      "Usufruct leases (P2P rentals, supper clubs, progressive equity buyouts) with zero-riba late-return charity sink routing.",
  },
  {
    slug: "staged-tx",
    canonicalKeys: ["evidence_gate", "asnaf_gate", "remittance"],
    tables: ["EvidenceAttestationTable", "AttestationReceiptTable"],
    actions: [
      "propose",
      "accept",
      "reject",
      "execute",
      "proposeEvidenceAttestation",
      "attestEvidence",
      "verifyEvidenceQuorum",
      "getAttestationReceipt",
      "proposeRemittanceAttestation",
      "attestBeneficiaryCommitment",
      "verifyRemittanceQuorum",
      "getRemittanceAttestation",
    ],
    description:
      "Tenant-isolated 2-witness Bayyinah evidence attestations (AttestationReceipt) and zero-PII humanitarian beneficiary commitment verification (witness_quorum >= 2).",
  },
  {
    slug: "evals",
    canonicalKeys: ["evals"],
    tables: ["RankingRoundTable", "RankingReceiptTable"],
    actions: [
      "create",
      "start",
      "propose",
      "attest",
      "close",
      "createRankingRound",
      "recordPairwiseVote",
      "finalizeRankingRound",
      "getRankingReceipt",
    ],
    description:
      "Tenant-isolated Schulze Condorcet pairwise ranking rounds over 32-byte artifact digests emitting immutable RankingReceipts. People are NEVER ranked.",
  },
  {
    slug: "claims",
    canonicalKeys: ["claim_council"],
    tables: ["TriageCaseTable", "TriageReceiptTable"],
    actions: ["submitTriageCase", "voteTriageCase", "getTriageReceipt"],
    description:
      "Tenant-isolated k-of-n bounded peer triage emitting immutable pull-based TriageReceipts (voter recusal + conservative min within cap).",
  },
  {
    slug: "takaful",
    canonicalKeys: ["mutual_shield"],
    tables: ["TakafulTable"],
    actions: ["contribute", "disburseClaim", "rebateSurplus"],
    description:
      "Member-owned Takaful mutual protection reserve pool funded by the 4% commercial split.",
  },
  {
    slug: "ext-vault",
    canonicalKeys: ["external_vault", "zakat_tamlik", "sadaqah_tip"],
    tables: ["SplitIntentTable", "BountyPayoutIntentTable"],
    actions: [
      "generateSplitIntent",
      "generateInvestmentIntent",
      "createZakatRemittanceSplit",
      "confirmRemittanceSettlement",
      "createBountyPayoutSplit",
    ],
    description:
      "Non-custodial 0-key multi-party payouts (COMMERCIAL_93_4_3, ZAKAT_TAMLIK_100, and quorum-gated bounty payouts).",
  },
  {
    slug: "netting",
    canonicalKeys: ["netting", "liquidity_bridge", "fx_bridge"],
    tables: ["InvoiceNettingTable", "BridgeCorridorTable"],
    actions: [
      "executeBilateralNetting",
      "registerBridgeLiquidityDesk",
      "updateBridgeCorridorSpread",
    ],
    graphqlQueries: ["listBridgeCorridors", "invoiceNettingTable"],
    description:
      "Zero-fee multilateral B2B invoice clearing, Wajahah credit limits, and licensed non-custodial bridge corridor discovery.",
  },
  {
    slug: "yields",
    canonicalKeys: ["principal_lock"],
    tables: ["StreamTable"],
    actions: [
      "create",
      "deposit",
      "claim",
      "delete",
      "recordGrossRevenue",
      "distributeCoopYield",
      "allocateYieldStake",
      "claimYieldReward",
    ],
    description:
      "Continuous yield/stream distribution and cooperative yield stabilization vaults.",
  },
  {
    slug: "auth-delg",
    canonicalKeys: ["principal_lock"],
    tables: ["EndowmentPolicyTable", "PasskeyTable"],
    actions: ["setEndowmentPolicy", "registerPasskey", "revokePasskey"],
    graphqlQueries: ["endowmentPolicy", "passkeys"],
    description:
      "Immutable Hifz Asl al-Waqf principal preservation policy lock and scoped WebAuthn P-256 passkey registry.",
  },
  {
    slug: "creds",
    canonicalKeys: ["trust_score", "domain_badge", "precision_score"],
    tables: ["CredentialTable", "SponsorPolicyTable", "SponsorUsageTable"],
    actions: [
      "authorizeIssuer",
      "issueDomainBadge",
      "updateTrustScore",
      "updatePrecisionScore",
      "configureSponsorPolicy",
      "authorizeSponsoredAction",
    ],
    description:
      "Soulbound reliability ('Adalah), domain competence (Ikhtisas), precision (Dabt) credentials, and anti-Sybil sponsored onboarding quotas.",
  },
  {
    slug: "waqf",
    canonicalKeys: ["waqf_treasury"],
    tables: [
      "EndowmentTable",
      "ShurutTranchePolicyTable",
      "YieldAttestationTable",
      "QuarterlyTrancheTable",
    ],
    actions: [
      "createEndowment",
      "recordYieldInflow",
      "proposeDisbursement",
      "approveDisbursement",
      "proposeKeyRecovery",
      "approveKeyRecovery",
      "configureShurutTranchePolicy",
      "proposeYieldAttestation",
      "approveYieldAttestation",
      "attestYieldAsCpa",
      "unlockQuarterlyBountyTranche",
    ],
    description:
      "Programmable Waqf & Masjid Treasury OS with shurut caps, quorum-gated yield attestation, and 2-of-3 board quorum.",
  },
  {
    slug: "escrow",
    canonicalKeys: ["escrow"],
    tables: ["ContractTable"],
    actions: [
      "registerTemplate",
      "createContract",
      "fundEscrow",
      "releaseMilestone",
      "raiseDispute",
      "castTahkimVote",
    ],
    description:
      "Scholar-attested Istisna' / Mudarabah milestone escrow and 2-of-3 Tahkim arbitration.",
  },
  {
    slug: "branding",
    canonicalKeys: [],
    tables: ["TerminologyDictionaryTable"],
    actions: ["setNetworkName", "setTerminologyLocale"],
    graphqlQueries: ["terminologyDictionary", "translateTerm"],
    description:
      "Dynamic dual-locale presentation engine switching between 'institutional' and 'muamalat' terminology.",
  },
];

export const CANONICAL_TERMINOLOGY = [
  {
    key: "asset_pool",
    institutional: "RWA Asset Series / Series LLC",
    muamalat: "Sukuk al-Qirad / Musharakah",
    service: "tokens",
  },
  {
    key: "lease",
    institutional: "Fixed Lease / P2P Rental",
    muamalat: "Ijarah al-A‘yan wa al-Manafi‘",
    service: "lease",
  },
  {
    key: "equity_lease",
    institutional: "Progressive Lease-to-Own / Equity Lease",
    muamalat: "Musharakah Mutanaqisah",
    service: "lease",
  },
  {
    key: "mutual_shield",
    institutional: "Mutual Protection Reserve Pool",
    muamalat: "Takaful (Tabarru‘ & Ta‘awun)",
    service: "takaful",
  },
  {
    key: "claim_council",
    institutional: "Peer Triage Committee",
    muamalat: "Majlis al-Tahkim & Shura",
    service: "claims",
  },
  {
    key: "evals",
    institutional: "Objective Bounty & Claim Ranking",
    muamalat: "Ju‘alah Halaqa",
    service: "evals",
  },
  {
    key: "principal_lock",
    institutional: "Trust Principal Preservation Lock",
    muamalat: "Hifz Asl al-Waqf",
    service: "auth-delg",
  },
  {
    key: "priority_window",
    institutional: "Co-Owner Right of First Refusal",
    muamalat: "Haqq al-Shuf‘ah",
    service: "tokens",
  },
  {
    key: "charity_sink",
    institutional: "Public Endowment Charity Sink",
    muamalat: "Masraf al-Sadaqah",
    service: "lease",
  },
  {
    key: "netting",
    institutional: "Multilateral Invoice Netting",
    muamalat: "Muqassah",
    service: "netting",
  },
  {
    key: "liquidity_bridge",
    institutional: "Earned-Respect Liquidity Bridge",
    muamalat: "Wajahah & Hawalah",
    service: "netting",
  },
  {
    key: "trust_score",
    institutional: "Reliability & Audit Score",
    muamalat: "‘Adalah (Probity / Reliability)",
    service: "creds",
  },
  {
    key: "domain_badge",
    institutional: "Domain Competence Credential",
    muamalat: "Ikhtisas (Domain Specialization)",
    service: "creds",
  },
  {
    key: "precision_score",
    institutional: "Domain Precision & Verification Score",
    muamalat: "Dabt (Verification Precision)",
    service: "creds",
  },
  {
    key: "tangible_floor",
    institutional: "Tangible Asset Backing Floor (>= 51%)",
    muamalat: "Nisbat al-‘Ayn al-Haqiqiyyah",
    service: "tokens",
  },
  {
    key: "evidence_gate",
    institutional: "Dual-Witness Evidentiary Gate",
    muamalat: "Bayyinah (Dual Proof / Attestation)",
    service: "staged-tx",
  },
  {
    key: "external_vault",
    institutional: "Non-Custodial Multi-Chain Splits",
    muamalat: "Amanah Ghayr Hiyaziyyah (Trustee Escrow)",
    service: "ext-vault",
  },
  {
    key: "pod",
    institutional: "Cooperative Pod & Review Circle",
    muamalat: "Halaqat al-Tijarah / al-Shura",
    service: "guilds",
  },
  {
    key: "zakat_tamlik",
    institutional: "Zero-Fee Direct Principal Vault (100% Beneficiary Delivery)",
    muamalat: "Zakat Tamlik Vault (Tamlik al-Asnaf 100%)",
    service: "ext-vault",
  },
  {
    key: "asnaf_gate",
    institutional: "Zero-PII Dual-Witness Beneficiary Eligibility Gate",
    muamalat: "Asnaf Verification Gate (Bayyinat Istihqaq al-Zakat)",
    service: "staged-tx",
  },
  {
    key: "fx_bridge",
    institutional: "Licensed Non-Custodial Bridge Liquidity Desk",
    muamalat: "Bridge Liquidity Desk (Maktab al-Sarf wa al-Hawalah)",
    service: "netting",
  },
  {
    key: "sadaqah_tip",
    institutional: "Optional Donor Infrastructure & FX Subsidy Split",
    muamalat: "Tabarru‘ / Sadaqah Nafilah Infrastructure Split",
    service: "ext-vault",
  },
  {
    key: "remittance",
    institutional: "Non-Commercial P2P Personal Remittance Attestation",
    muamalat: "Hawalah Shakhsiyyah & Iqrar Ghayr Tijari",
    service: "staged-tx",
  },
  {
    key: "waqf_treasury",
    institutional: "Programmable Endowment & Masjid Treasury OS",
    muamalat: "Waqf & Masjid Treasury OS (Hifz Asl al-Waqf)",
    service: "waqf",
  },
  {
    key: "escrow",
    institutional: "Commercial Milestone Escrow & 2-of-3 Arbitration",
    muamalat: "Commercial Muamalat & Native Tahkim Arbitration",
    service: "escrow",
  },
];

export const MUABASE_INVARIANTS = {
  basisPoints: {
    scale: 10000,
    tangibleRatioFloorBps: 5100,
    humanitarianWitnessMinTrustBps: 8000,
    humanitarianWitnessMinPrecisionBps: 8000,
    humanitarianWitnessBadge: "humanitarian-verifier",
  },
  units: {
    tokensAndLeaseEngine: "Wrapped { value: integer } with 4 decimals ($1.00 = 10000). Never pass raw floats.",
    externalVaultWaqfEscrow: "Integer minor units (cents: $100.00 = 10000).",
  },
  splits: {
    COMMERCIAL_93_4_3: {
      ownerBps: 9300,
      mutualShieldBps: 400,
      saasOperatorBps: 300,
      remainderPolicy:
        "Exact integer arithmetic: shield = floor(gross*400/10000), saas = floor(gross*300/10000), owner = gross - shield - saas.",
    },
    ZAKAT_TAMLIK_100: {
      beneficiaryPrincipalBps: 10000,
      protocolFeeDeduction: 0,
      optionalSadaqahTip: "Funded separately to infraOpsVault / 'charity'.",
    },
  },
  hashesAndPrivacy: {
    sha256Format: "Non-zero 32-byte hex string (64 hex chars, optionally 0x-prefixed).",
    zeroPiiRule: "Never store beneficiary names, addresses, or plaintext off-ramp IBANs on-chain.",
    corridorJurisdiction: "Uppercase 2-letter ISO-3166-1 alpha-2 code (e.g. 'TR', 'AE', 'UA', 'UZ').",
    asnafCategories: ["FUQARA", "MASAKIN", "GHARIMIN", "IBN_AL_SABIL", "GENERAL_SADAQAH"],
  },
  charitySinkDefault: "charity",
  regulatorySafeHarbor: "0 operator keys; NYDFS BitLicense 23 NYCRR § 200.2(q) pure software safe harbor.",
};

export const CANONICAL_SERVICE_SLUGS = new Set(MUABASE_SERVICES.map((s) => s.slug));

export function translateTerminology(query = "") {
  const q = String(query || "").toLowerCase().trim();
  if (!q) return CANONICAL_TERMINOLOGY;
  return CANONICAL_TERMINOLOGY.filter(
    (t) =>
      t.key.toLowerCase().includes(q) ||
      t.institutional.toLowerCase().includes(q) ||
      t.muamalat.toLowerCase().includes(q) ||
      t.service.toLowerCase().includes(q),
  );
}
