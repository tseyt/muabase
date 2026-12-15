import { MUABASE_SERVICES } from "@shared/headless-sdk/src";
import type { TerminologyLocale } from "@shared/headless-sdk/src/types";

export interface TerminologyMapping {
    key: string;
    institutional: string;
    muamalat: string;
    service: string;
    description: string;
}

export const CANONICAL_TERMINOLOGY: TerminologyMapping[] = [
    {
        key: "asset_pool",
        institutional: "RWA Asset Series / Series LLC",
        muamalat: "Sukuk al-Qirad / Musharakah",
        service: MUABASE_SERVICES.TOKENS,
        description:
            "Fractional co-ownership of real physical assets with shared revenue and par-value floor (>= 51%).",
    },
    {
        key: "lease",
        institutional: "Fixed Lease / P2P Rental",
        muamalat: "Ijarah al-A‘yan wa al-Manafi‘",
        service: MUABASE_SERVICES.LEASE,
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
        key: "mutual_shield",
        institutional: "Mutual Protection Reserve Pool",
        muamalat: "Takaful (Tabarru‘ & Ta‘awun)",
        service: "takaful",
        description:
            "Member-owned protection reserve (4% split) based on mutual risk sharing with surplus rebates.",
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
        description:
            "Zero-fee algorithmic B2B debt set-off between reciprocal trading partners.",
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
        key: "trust_score",
        institutional: "Reliability & Audit Score",
        muamalat: "‘Adalah (Probity / Reliability)",
        service: "creds",
        description:
            "Soulbound, non-transferable track record in basis points (0–10,000 bps).",
    },
    {
        key: "domain_badge",
        institutional: "Domain Competence Credential",
        muamalat: "Ikhtisas (Domain Specialization)",
        service: "creds",
        description:
            "Soulbound specialization credential (e.g., humanitarian-verifier, rwa_appraiser, sommelier_l3).",
    },
    {
        key: "precision_score",
        institutional: "Domain Precision & Verification Score",
        muamalat: "Dabt (Verification Precision)",
        service: "creds",
        description:
            "Domain-scoped technical exactness and defect-free execution score in basis points (0–10,000 bps).",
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
        key: "external_vault",
        institutional: "Non-Custodial Multi-Chain Splits",
        muamalat: "Amanah Ghayr Hiyaziyyah (Trustee Escrow)",
        service: "ext-vault",
        description:
            "0-key client-side execution via Stripe Connect, Bitcoin Taproot Miniscript, and EVM Safe.",
    },
    {
        key: "pod",
        institutional: "Cooperative Pod & Review Circle",
        muamalat: "Halaqat al-Tijarah / al-Shura",
        service: "guilds",
        description:
            "Autonomous 5–7 peer governance pods operating consensus without managerial capture.",
    },
    {
        key: "zakat_tamlik",
        institutional: "Zero-Fee Direct Principal Vault (100% Beneficiary Delivery)",
        muamalat: "Zakat Tamlik Vault (Tamlik al-Asnaf 100%)",
        service: "ext-vault",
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
        service: "ext-vault",
        description:
            "Separate voluntary donor tip funding gas, node ops, and corridor FX spreads without touching Zakat principal.",
    },
    {
        key: "remittance",
        institutional: "Non-Commercial P2P Personal Remittance Attestation",
        muamalat: "Hawalah Shakhsiyyah & Iqrar Ghayr Tijari",
        service: "staged-tx",
        description:
            "Zero-PII non-commercial personal remittance declaration digest.",
    },
    {
        key: "waqf_treasury",
        institutional: "Programmable Endowment & Masjid Treasury OS",
        muamalat: "Waqf & Masjid Treasury OS (Hifz Asl al-Waqf)",
        service: "waqf",
        description:
            "Immutable endowment treasury with shurut disbursement caps and 2-of-3 board quorum.",
    },
    {
        key: "escrow",
        institutional: "Commercial Milestone Escrow & 2-of-3 Arbitration",
        muamalat: "Commercial Muamalat & Native Tahkim Arbitration",
        service: "escrow",
        description:
            "Scholar-attested Istisna' / Mudarabah milestone escrow with 2-of-3 Tahkim dispute resolution.",
    },
];

export const STUDIO_CANONICAL_SERVICES = [
    { slug: MUABASE_SERVICES.TOKENS, category: "Assets", tables: 1, actions: 3 },
    { slug: MUABASE_SERVICES.LEASE, category: "Commerce", tables: 1, actions: 5 },
    { slug: MUABASE_SERVICES.STAGED_TX, category: "Verification", tables: 1, actions: 9 },
    { slug: MUABASE_SERVICES.EVALS, category: "Governance", tables: 1, actions: 8 },
    { slug: MUABASE_SERVICES.CLAIMS, category: "Protection", tables: 1, actions: 2 },
    { slug: MUABASE_SERVICES.TAKAFUL, category: "Protection", tables: 1, actions: 3 },
    { slug: MUABASE_SERVICES.EXT_VAULT, category: "Settlement", tables: 1, actions: 4 },
    { slug: MUABASE_SERVICES.NETTING, category: "Clearing", tables: 2, actions: 3 },
    { slug: MUABASE_SERVICES.YIELDS, category: "Yield", tables: 1, actions: 7 },
    { slug: MUABASE_SERVICES.AUTH_DELG, category: "Endowment", tables: 1, actions: 1 },
    { slug: MUABASE_SERVICES.CREDS, category: "Identity", tables: 1, actions: 4 },
    { slug: MUABASE_SERVICES.WAQF, category: "Endowment", tables: 1, actions: 6 },
    { slug: MUABASE_SERVICES.ESCROW, category: "Escrow", tables: 1, actions: 6 },
    { slug: MUABASE_SERVICES.BRANDING, category: "Locale", tables: 1, actions: 2 },
] as const;

export function formatTerm(
    canonicalKey: string,
    locale: TerminologyLocale,
): string {
    const found = CANONICAL_TERMINOLOGY.find((t) => t.key === canonicalKey);
    if (!found) return canonicalKey;
    return locale === "muamalat" ? found.muamalat : found.institutional;
}

export interface StudioAccountProfile {
    account: string;
    role: string;
    trustScoreBps: number;
    precisionScoreBps: number;
    domainBadges: string[];
}

export const STUDIO_ACCOUNTS: StudioAccountProfile[] = [
    {
        account: "alice",
        role: "Lead Builder & Verified Member",
        trustScoreBps: 9450,
        precisionScoreBps: 9300,
        domainBadges: ["rwa_appraiser", "humanitarian-verifier"],
    },
    {
        account: "asset-owner",
        role: "RWA Lessor & Cooperative Host",
        trustScoreBps: 9800,
        precisionScoreBps: 9650,
        domainBadges: ["luxury_custodian", "solar_operator"],
    },
    {
        account: "chef-omar",
        role: "Supper Club Host & Tastemaker",
        trustScoreBps: 9620,
        precisionScoreBps: 9400,
        domainBadges: ["michelin_alumni", "sommelier_l3"],
    },
    {
        account: "inspector-1",
        role: "Claim Council & Humanitarian Witness",
        trustScoreBps: 9910,
        precisionScoreBps: 9850,
        domainBadges: ["claim_arbitrator", "humanitarian-verifier"],
    },
    {
        account: "charity",
        role: "Public Endowment Charity Sink Vault",
        trustScoreBps: 10000,
        precisionScoreBps: 10000,
        domainBadges: ["endowment_vault"],
    },
];

export interface StudioTableDefinition {
    id: string;
    tableName: string;
    service: string;
    canonicalKey: string;
    primaryKey: string;
    indexes?: string[];
    invariantNote?: string;
    description: string;
    graphqlQuery: string;
    columns: Array<{
        key: string;
        label: string;
        type: "string" | "number" | "bps" | "usd4" | "cents" | "hash" | "badge" | "boolean";
        nullable?: boolean;
    }>;
}

export const STUDIO_TABLES: StudioTableDefinition[] = [
    {
        id: "AssetPoolTable",
        tableName: "AssetPoolTable",
        service: "tokens",
        canonicalKey: "asset_pool",
        primaryKey: "tokenId",
        indexes: ["tokenId (PK)", "custodianAccount", "tangibleRatioBps"],
        invariantNote: "tangibleRatioBps >= 5100 (Bay' al-Dayn floor); charitySinkAccount defaults to 'charity'.",
        description:
            "Registered RWA asset series with >= 5100 bps tangible floor, co-owner ROFR windows, and charity sink routing.",
        graphqlQuery: `{
  assetPoolTable {
    tokenId
    title
    tangibleRatioBps
    minTrustScore
    priorityWindowSec
    maxHolders
    charitySinkAccount
    legalWrapperHash
  }
}`,
        columns: [
            { key: "tokenId", label: "Token ID", type: "number" },
            { key: "title", label: "Series Title", type: "string" },
            { key: "tangibleRatioBps", label: "Tangible Ratio", type: "bps" },
            { key: "minTrustScore", label: "Min Trust Score", type: "bps" },
            { key: "priorityWindowSec", label: "ROFR Window (s)", type: "number" },
            { key: "charitySinkAccount", label: "Charity Sink", type: "badge" },
            { key: "legalWrapperHash", label: "Legal Digest H(M)", type: "hash" },
        ],
    },
    {
        id: "LeaseTable",
        tableName: "LeaseTable",
        service: "lease",
        canonicalKey: "lease",
        primaryKey: "leaseId",
        indexes: ["leaseId (PK)", "lessor", "lessee", "status"],
        invariantNote: "Currency values use 4-decimal integer units ($1.00 = 10000). Late deterrences route 100% to charity sink.",
        description:
            "Active and completed P2P rentals, supper club bookings, and progressive equity leases (93% Owner / 4% Mutual Shield / 3% SaaS).",
        graphqlQuery: `{
  leaseTable {
    leaseId
    lessor
    lessee
    tokenId
    durationSec
    grossPayment
    status
    isProgressiveBuyout
    charitySinkAccount
    preConditionEvidenceHash
  }
}`,
        columns: [
            { key: "leaseId", label: "Lease ID", type: "number" },
            { key: "lessor", label: "Lessor", type: "badge" },
            { key: "lessee", label: "Lessee", type: "badge" },
            { key: "tokenId", label: "Token ID", type: "number" },
            { key: "grossPayment", label: "Gross Payment", type: "usd4" },
            { key: "status", label: "Status", type: "badge" },
            { key: "preConditionEvidenceHash", label: "Pre-Condition H(M)", type: "hash" },
        ],
    },
    {
        id: "EvidenceAttestationTable",
        tableName: "EvidenceAttestationTable",
        service: "staged-tx",
        canonicalKey: "evidence_gate",
        primaryKey: "attestationId",
        indexes: ["attestationId (PK)", "namespace + attestationId", "subjectDigest"],
        invariantNote: "Tenant-isolated by namespace; witnessQuorum >= 2; subjectDigest must be non-zero 32-byte SHA-256 with zero PII on-chain.",
        description:
            "Tenant-isolated 2-witness Bayyinah evidence attestations emitting immutable pull-based AttestationReceipts.",
        graphqlQuery: `{
  evidenceAttestationTable {
    attestationId
    namespace
    proposer
    requiredDomain
    witnessQuorum
    subjectDigest
    quorumSatisfied
  }
}`,
        columns: [
            { key: "attestationId", label: "Attestation ID", type: "number" },
            { key: "namespace", label: "Namespace", type: "badge" },
            { key: "proposer", label: "Proposer", type: "badge" },
            { key: "requiredDomain", label: "Domain Badge", type: "badge" },
            { key: "witnessQuorum", label: "Witness Quorum", type: "number" },
            { key: "subjectDigest", label: "Subject SHA-256", type: "hash" },
            { key: "quorumSatisfied", label: "Receipt Ready", type: "badge" },
        ],
    },
    {
        id: "CondorcetRankingTable",
        tableName: "RankingRoundTable",
        service: "evals",
        canonicalKey: "evals",
        primaryKey: "candidateDigest",
        indexes: ["roundId (PK)", "namespace + roundId"],
        invariantNote: "Candidates are strictly non-zero 32-byte SHA-256 artifact digests — human accounts are structurally impossible to rank.",
        description:
            "Tenant-isolated Schulze Condorcet pairwise ranking rounds over artifact digests emitting immutable RankingReceipts.",
        graphqlQuery: `{
  rankingRoundTable {
    roundId
    namespace
    candidateDigest
    label
    schulzeRank
    pairwiseWins
    pairwiseLosses
  }
}`,
        columns: [
            { key: "roundId", label: "Round ID", type: "number" },
            { key: "namespace", label: "Namespace", type: "badge" },
            { key: "label", label: "Artifact Label", type: "string" },
            { key: "candidateDigest", label: "Artifact SHA-256", type: "hash" },
            { key: "schulzeRank", label: "Condorcet Rank", type: "number" },
            { key: "pairwiseWins", label: "Pairwise Wins", type: "number" },
            { key: "pairwiseLosses", label: "Pairwise Losses", type: "number" },
        ],
    },
    {
        id: "TriageCaseTable",
        tableName: "TriageCaseTable",
        service: "claims",
        canonicalKey: "claim_council",
        primaryKey: "caseId",
        indexes: ["caseId (PK)", "namespace + caseId"],
        invariantNote: "Tenant-isolated k-of-n bounded triage: non-empty SHA-256 evidenceDigests, voter recusal outside conflictSet, requiredApprovals >= 2, conservative min within capAmount.",
        description:
            "Tenant-isolated peer triage cases emitting immutable pull-based TriageReceipts consumed by downstream app services.",
        graphqlQuery: `{
  triageCaseTable {
    caseId
    namespace
    proposer
    capAmount
    approvedAmount
    requiredApprovals
    status
    primaryEvidenceDigest
  }
}`,
        columns: [
            { key: "caseId", label: "Case ID", type: "number" },
            { key: "namespace", label: "Namespace", type: "badge" },
            { key: "proposer", label: "Proposer", type: "badge" },
            { key: "capAmount", label: "Cap Amount", type: "usd4" },
            { key: "approvedAmount", label: "Approved (Min)", type: "usd4" },
            { key: "status", label: "Triage Status", type: "badge" },
            { key: "primaryEvidenceDigest", label: "Evidence H(M)", type: "hash" },
        ],
    },
    {
        id: "SplitIntentTable",
        tableName: "SplitIntentTable",
        service: "ext-vault",
        canonicalKey: "external_vault",
        primaryKey: "intentId",
        indexes: ["intentId (PK)", "leaseId", "railType"],
        invariantNote: "0 operator keys. COMMERCIAL_93_4_3 uses exact integer cents; ZAKAT_TAMLIK_100 enforces protocolFeeDeduction === 0.",
        description:
            "0-Key Non-Custodial multi-party payment splits across Stripe Connect, Bitcoin Taproot Miniscript, and EVM Safe.",
        graphqlQuery: `{
  splitIntentTable {
    intentId
    leaseId
    mode
    railType
    grossAmountCents
    owner93Cents
    mutualShield4Cents
    saasOperator3Cents
    lenderAccount
  }
}`,
        columns: [
            { key: "intentId", label: "Intent ID", type: "number" },
            { key: "mode", label: "Split Mode", type: "badge" },
            { key: "railType", label: "Settlement Rail", type: "badge" },
            { key: "grossAmountCents", label: "Gross Total", type: "cents" },
            { key: "owner93Cents", label: "Primary Recipient", type: "cents" },
            { key: "mutualShield4Cents", label: "Reserve / Tip", type: "cents" },
            { key: "saasOperator3Cents", label: "Protocol Fee", type: "cents" },
        ],
    },
    {
        id: "InvoiceNettingTable",
        tableName: "InvoiceNettingTable",
        service: "netting",
        canonicalKey: "netting",
        primaryKey: "nettingId",
        indexes: ["nettingId (PK)", "partyA", "partyB"],
        invariantNote: "Zero-fee par-value set-off (Muqassah) between reciprocal B2B trade invoices.",
        description:
            "Zero-fee bilateral and cyclic B2B trade credit clearing and Wajahah liquidity routing.",
        graphqlQuery: `{
  invoiceNettingTable {
    nettingId
    invoice1Id
    invoice2Id
    partyA
    partyB
    clearedAmountUsd4
    status
  }
}`,
        columns: [
            { key: "nettingId", label: "Netting ID", type: "number" },
            { key: "invoice1Id", label: "Invoice #1", type: "number" },
            { key: "invoice2Id", label: "Invoice #2", type: "number" },
            { key: "partyA", label: "Counterparty A", type: "badge" },
            { key: "partyB", label: "Counterparty B", type: "badge" },
            { key: "clearedAmountUsd4", label: "Cleared Obligations", type: "usd4" },
            { key: "status", label: "Netting Status", type: "badge" },
        ],
    },
    {
        id: "BridgeCorridorTable",
        tableName: "BridgeCorridorTable",
        service: "netting",
        canonicalKey: "fx_bridge",
        primaryKey: "deskId",
        indexes: ["deskId (PK)", "corridorJurisdiction", "active"],
        invariantNote: "ISO-3166-1 alpha-2 corridor codes; transparent FX spread bps; non-custodial EVM Safe / rail routing.",
        description:
            "Licensed non-custodial humanitarian and remittance bridge liquidity desks indexed by jurisdiction.",
        graphqlQuery: `{
  listBridgeCorridors(activeOnly: true) {
    deskId
    operatorAccount
    corridorJurisdiction
    fxSpreadBps
    evmSafeAddress
    active
  }
}`,
        columns: [
            { key: "deskId", label: "Desk ID", type: "number" },
            { key: "operatorAccount", label: "Operator", type: "badge" },
            { key: "corridorJurisdiction", label: "Corridor", type: "badge" },
            { key: "fxSpreadBps", label: "FX Spread", type: "bps" },
            { key: "evmSafeAddress", label: "Bridge Vault", type: "hash" },
            { key: "active", label: "Active", type: "boolean" },
        ],
    },
    {
        id: "StreamTable",
        tableName: "StreamTable",
        service: "yields",
        canonicalKey: "principal_lock",
        primaryKey: "poolId",
        indexes: ["poolId (PK)", "principalGuardLocked"],
        invariantNote: "Hifz Asl al-Waqf principal lock prevents outward consumption of corpus principal.",
        description:
            "Cooperative real estate & solar pools with mathematical principal preservation locks and 8–12% smoothed yield bands.",
        graphqlQuery: `{
  streamTable {
    poolId
    poolName
    principalLockedUsd4
    grossYieldBps
    effectivePayoutBps
    reserveBalanceUsd4
    principalGuardLocked
  }
}`,
        columns: [
            { key: "poolId", label: "Pool ID", type: "number" },
            { key: "poolName", label: "Cooperative Pool", type: "string" },
            { key: "principalLockedUsd4", label: "Locked Principal", type: "usd4" },
            { key: "grossYieldBps", label: "Gross Yield", type: "bps" },
            { key: "effectivePayoutBps", label: "Smoothed Payout", type: "bps" },
            { key: "reserveBalanceUsd4", label: "Stabilization Reserve", type: "usd4" },
            { key: "principalGuardLocked", label: "Principal Guard", type: "boolean" },
        ],
    },
    {
        id: "EndowmentTable",
        tableName: "EndowmentTable",
        service: "waqf",
        canonicalKey: "waqf_treasury",
        primaryKey: "endowmentId",
        indexes: ["endowmentId (PK)", "stewardAccount"],
        invariantNote: "2-of-3 board quorum, donor shurut disbursement caps, and immutable principal preservation.",
        description:
            "Programmable Waqf & Masjid Treasury endowments with yield inflows, shurut caps, and multi-steward approvals.",
        graphqlQuery: `{
  endowmentTable {
    endowmentId
    name
    stewardAccount
    principalCents
    availableYieldCents
    boardQuorum
    shurutCapBps
  }
}`,
        columns: [
            { key: "endowmentId", label: "Waqf ID", type: "number" },
            { key: "name", label: "Endowment Name", type: "string" },
            { key: "stewardAccount", label: "Lead Steward", type: "badge" },
            { key: "principalCents", label: "Locked Corpus", type: "cents" },
            { key: "availableYieldCents", label: "Distributable Yield", type: "cents" },
            { key: "shurutCapBps", label: "Shurut Cap", type: "bps" },
        ],
    },
    {
        id: "ContractTable",
        tableName: "ContractTable",
        service: "escrow",
        canonicalKey: "escrow",
        primaryKey: "contractId",
        indexes: ["contractId (PK)", "contractType", "status"],
        invariantNote: "Scholar-attested templates; milestone release gated by evidence; 2-of-3 Tahkim arbitration on dispute.",
        description:
            "Commercial Istisna' & Mudarabah milestone escrow contracts with native 2-of-3 Tahkim arbitration.",
        graphqlQuery: `{
  contractTable {
    contractId
    contractType
    counterpartyA
    counterpartyB
    escrowCents
    status
    templateHash
  }
}`,
        columns: [
            { key: "contractId", label: "Contract ID", type: "number" },
            { key: "contractType", label: "Structure", type: "badge" },
            { key: "counterpartyA", label: "Party A", type: "badge" },
            { key: "counterpartyB", label: "Party B", type: "badge" },
            { key: "escrowCents", label: "Escrow Value", type: "cents" },
            { key: "status", label: "Status", type: "badge" },
            { key: "templateHash", label: "Template H(M)", type: "hash" },
        ],
    },
    {
        id: "CredentialTable",
        tableName: "CredentialTable",
        service: "creds",
        canonicalKey: "trust_score",
        primaryKey: "account",
        indexes: ["account (PK)", "trustScoreBps", "precisionScoreBps"],
        invariantNote: "Soulbound non-transferable credentials. Humanitarian verifiers require trust >= 8000 & precision >= 8000.",
        description:
            "Soulbound reliability ('Adalah), verification precision (Dabt), and domain competence (Ikhtisas) credentials.",
        graphqlQuery: `{
  credentialTable {
    account
    trustScoreBps
    precisionScoreBps
    primaryBadge
    issuer
    active
  }
}`,
        columns: [
            { key: "account", label: "Account", type: "badge" },
            { key: "trustScoreBps", label: "Trust ('Adalah)", type: "bps" },
            { key: "precisionScoreBps", label: "Precision (Dabt)", type: "bps" },
            { key: "primaryBadge", label: "Domain Badge", type: "badge" },
            { key: "issuer", label: "Authorized Issuer", type: "badge" },
            { key: "active", label: "Active", type: "boolean" },
        ],
    },
];

export const INITIAL_TABLE_ROWS: Record<string, Record<string, any>[]> = {
    AssetPoolTable: [
        {
            tokenId: 1042,
            title: "Chanel Classic Flap Archive Series #1042",
            tangibleRatioBps: 10000,
            minTrustScore: 7500,
            priorityWindowSec: 86400,
            maxHolders: 99,
            custodianAccount: "custodian",
            charitySinkAccount: "charity",
            legalWrapperHash:
                "0x8a4f2c91e03b77d215a9e41028c3f6b7d8e9a0123456789abcdef0123456789a",
        },
        {
            tokenId: 2010,
            title: "Brooklyn Community Solar Microgrid PPA #2010",
            tangibleRatioBps: 9400,
            minTrustScore: 7000,
            priorityWindowSec: 86400,
            maxHolders: 250,
            custodianAccount: "asset-owner",
            charitySinkAccount: "charity",
            legalWrapperHash:
                "0x3f91b7c4d2e8016a54f209c8e1174a6b90d3c2e1f4a5b6c7d8e9f0a1b2c3d4e5",
        },
        {
            tokenId: 3005,
            title: "Leica M11 Cinema Lens Co-Op Kit #3005",
            tangibleRatioBps: 10000,
            minTrustScore: 8000,
            priorityWindowSec: 172800,
            maxHolders: 24,
            custodianAccount: "asset-owner",
            charitySinkAccount: "charity",
            legalWrapperHash:
                "0x7c1d5e9a2b4f803165e2d9c4b7a0f1234567890abcdef1234567890abcdef123",
        },
    ],
    LeaseTable: [
        {
            leaseId: 101,
            lessor: "asset-owner",
            lessee: "alice",
            tokenId: 1042,
            durationSec: 345600,
            grossPayment: 1800000,
            status: "Active",
            isProgressiveBuyout: false,
            charitySinkAccount: "charity",
            preConditionEvidenceHash:
                "0x4b9e2d1c8a7f6054321fedcba9876543210fedcba9876543210fedcba9876543",
        },
        {
            leaseId: 102,
            lessor: "chef-omar",
            lessee: "alice",
            tokenId: 3001,
            durationSec: 14400,
            grossPayment: 2400000,
            status: "ReturnedClean",
            isProgressiveBuyout: false,
            charitySinkAccount: "charity",
            preConditionEvidenceHash:
                "0x9d1a3c5e7f0b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468",
        },
        {
            leaseId: 103,
            lessor: "asset-owner",
            lessee: "inspector-1",
            tokenId: 2010,
            durationSec: 2592000,
            grossPayment: 14500000,
            status: "Active",
            isProgressiveBuyout: true,
            charitySinkAccount: "charity",
            preConditionEvidenceHash:
                "0x1f2e3d4c5b6a79801f2e3d4c5b6a79801f2e3d4c5b6a79801f2e3d4c5b6a7980",
        },
    ],
    EvidenceAttestationTable: [
        {
            attestationId: 501,
            namespace: "dining-guild",
            proposer: "alice",
            requiredDomain: "verified-diner",
            witnessQuorum: 2,
            subjectDigest:
                "0x8f2d4a6c1e9b03758f2d4a6c1e9b03758f2d4a6c1e9b03758f2d4a6c1e9b0375",
            quorumSatisfied: "Receipt Ready",
        },
        {
            attestationId: 502,
            namespace: "halal-trace",
            proposer: "inspector-1",
            requiredDomain: "food-auditor",
            witnessQuorum: 2,
            subjectDigest:
                "0x4b9e2d1c8a7f6054321fedcba9876543210fedcba9876543210fedcba9876543",
            quorumSatisfied: "Receipt Ready",
        },
    ],
    CondorcetRankingTable: [
        {
            roundId: 1,
            namespace: "dining-guild",
            label: "Sufra Woodfire Supper Club (SoHo)",
            candidateDigest:
                "0x1111111111111111111111111111111111111111111111111111111111111111",
            schulzeRank: 1,
            pairwiseWins: 42,
            pairwiseLosses: 4,
        },
        {
            roundId: 1,
            namespace: "dining-guild",
            label: "Al-Andalus Tasting Room (TriBeCa)",
            candidateDigest:
                "0x2222222222222222222222222222222222222222222222222222222222222222",
            schulzeRank: 2,
            pairwiseWins: 35,
            pairwiseLosses: 11,
        },
        {
            roundId: 2,
            namespace: "oss-grants",
            label: "Zero-Copy Triedent B-Tree Compaction Patch",
            candidateDigest:
                "0x3333333333333333333333333333333333333333333333333333333333333333",
            schulzeRank: 1,
            pairwiseWins: 19,
            pairwiseLosses: 1,
        },
    ],
    TriageCaseTable: [
        {
            caseId: 701,
            namespace: "fashion-guild",
            proposer: "asset-owner",
            capAmount: 650000,
            approvedAmount: 600000,
            requiredApprovals: 2,
            status: "Approved (Receipt)",
            primaryEvidenceDigest:
                "0x5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b",
        },
    ],
    SplitIntentTable: [
        {
            intentId: 901,
            leaseId: 101,
            mode: "COMMERCIAL_93_4_3",
            railType: "stripe_connect",
            grossAmountCents: 18000,
            owner93Cents: 16740,
            mutualShield4Cents: 720,
            saasOperator3Cents: 540,
            lenderAccount: "asset-owner",
        },
        {
            intentId: 902,
            leaseId: 102,
            mode: "COMMERCIAL_93_4_3",
            railType: "bitcoin_taproot",
            grossAmountCents: 24000,
            owner93Cents: 22320,
            mutualShield4Cents: 960,
            saasOperator3Cents: 720,
            lenderAccount: "chef-omar",
        },
        {
            intentId: 903,
            leaseId: 0,
            mode: "ZAKAT_TAMLIK_100",
            railType: "evm_safe",
            grossAmountCents: 100000,
            owner93Cents: 100000,
            mutualShield4Cents: 1500,
            saasOperator3Cents: 0,
            lenderAccount: "corridor-tr-safe",
        },
    ],
    InvoiceNettingTable: [
        {
            nettingId: 801,
            invoice1Id: 410,
            invoice2Id: 411,
            partyA: "asset-owner",
            partyB: "chef-omar",
            clearedAmountUsd4: 42000000,
            status: "ClearedZeroFee",
        },
    ],
    BridgeCorridorTable: [
        {
            deskId: 1,
            operatorAccount: "anatolia-bridge",
            corridorJurisdiction: "TR",
            fxSpreadBps: 45,
            evmSafeAddress:
                "0x71c9a2e4b8f013579bdf02468ace13579bdf02468ace13579bdf02468ace1357",
            active: true,
        },
        {
            deskId: 2,
            operatorAccount: "gulf-corridor",
            corridorJurisdiction: "AE",
            fxSpreadBps: 30,
            evmSafeAddress:
                "0x2468ace13579bdf02468ace13579bdf02468ace13579bdf02468ace13579bdf0",
            active: true,
        },
    ],
    StreamTable: [
        {
            poolId: 1,
            poolName: "MizanVest Workforce Housing & Solar Trust I",
            principalLockedUsd4: 2500000000,
            grossYieldBps: 1140,
            effectivePayoutBps: 1025,
            reserveBalanceUsd4: 112500000,
            principalGuardLocked: true,
        },
    ],
    EndowmentTable: [
        {
            endowmentId: 1,
            name: "Al-Noor Community Masjid & Scholarship Waqf",
            stewardAccount: "charity",
            principalCents: 50000000,
            availableYieldCents: 3850000,
            boardQuorum: 2,
            shurutCapBps: 1500,
        },
    ],
    ContractTable: [
        {
            contractId: 401,
            contractType: "Istisna'",
            counterpartyA: "asset-owner",
            counterpartyB: "alice",
            escrowCents: 1250000,
            status: "Milestone1Funded",
            templateHash:
                "0x6e5d4c3b2a1908f76e5d4c3b2a1908f76e5d4c3b2a1908f76e5d4c3b2a1908f7",
        },
    ],
    CredentialTable: [
        {
            account: "alice",
            trustScoreBps: 9450,
            precisionScoreBps: 9300,
            primaryBadge: "humanitarian-verifier",
            issuer: "charity",
            active: true,
        },
        {
            account: "inspector-1",
            trustScoreBps: 9910,
            precisionScoreBps: 9850,
            primaryBadge: "claim_arbitrator",
            issuer: "charity",
            active: true,
        },
        {
            account: "asset-owner",
            trustScoreBps: 9800,
            precisionScoreBps: 9650,
            primaryBadge: "solar_operator",
            issuer: "charity",
            active: true,
        },
    ],
};
