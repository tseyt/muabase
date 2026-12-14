import { SCAFFOLD_TEMPLATES } from "../../lib/scaffold.mjs";

export const SERVER_INFO = {
  name: "muabase-mcp",
  version: "1.0.0",
};

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-03-26", "2024-11-05"];

export const QUICKSTART_FILES = {
  "humanitarian-corridor": "doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md",
  "waqfury": "doc/WAQF_MASJID_TREASURY_QUICKSTART.md",
  "escrow-tahkim": "doc/ESCROW_TAHKIM_QUICKSTART.md",
  "fashion-guild": "packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md",
  "beli-competitor": "packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md",
  "mizanvest": "packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md",
  "irfan-markets": "packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md",
};

export const TOOLS = [
  {
    name: "muabase_list_services",
    description:
      "List all 14 canonical Muabase Wasm service slugs, Triedent tables, actions, and dual-locale keys. Always call this before writing Muabase SDK or GraphQL code so you never hallucinate a service slug.",
    inputSchema: {
      type: "object",
      properties: {
        filter: {
          type: "string",
          description: "Optional substring filter on service slug, table, action, or description.",
        },
      },
    },
  },
  {
    name: "muabase_get_invariants",
    description:
      "Return Muabase's hardcoded mathematical invariants, basis-point scales, 4-decimal currency vs integer-cent rules, 93/4/3 & ZAKAT_TAMLIK_100 split formulas, zero-PII hash rules, and charity sink defaults.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "muabase_translate_term",
    description:
      "Translate between Muabase canonical keys, 'institutional' presentation terms, and 'muamalat' (Fiqh al-Mu'amalat) terms, and return the canonical underlying Wasm service slug.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Canonical key (e.g. 'lease', 'zakat_tamlik'), institutional term, or muamalat term (e.g. 'Ijarah', 'Takaful'). Omit to return the full 25-key dictionary.",
        },
        locale: {
          type: "string",
          enum: ["institutional", "muamalat"],
          description: "Optional preferred target locale.",
        },
      },
    },
  },
  {
    name: "muabase_compute_split",
    description:
      "Compute exact integer payout splits with zero floating-point drift for COMMERCIAL_93_4_3 (93% owner / 4% mutual_shield / 3% SaaS) or ZAKAT_TAMLIK_100 (100% beneficiary principal + optional separate Sadaqah tip).",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["COMMERCIAL_93_4_3", "ZAKAT_TAMLIK_100"],
          description: "Split mode.",
        },
        amountMinorUnits: {
          type: "integer",
          description: "Gross amount in integer minor units (e.g. cents: $180.00 = 18000).",
        },
        sadaqahTipAmount: {
          type: "integer",
          description: "Optional separate Sadaqah tip in minor units (ZAKAT_TAMLIK_100 only).",
        },
        protocolFeeDeduction: {
          type: "integer",
          description: "Must be 0 for ZAKAT_TAMLIK_100 (non-zero triggers Tamlik Violation).",
        },
      },
      required: ["mode", "amountMinorUnits"],
    },
  },
  {
    name: "muabase_hash_evidence",
    description:
      "Compute a 32-byte 0x-prefixed SHA-256 Ricardian evidence digest or zero-PII salted beneficiary commitment hash for Muabase actions.",
    inputSchema: {
      type: "object",
      properties: {
        input: {
          type: "string",
          description: "Raw text, receipt JSON, or salted beneficiary payload to hash.",
        },
        salt: {
          type: "string",
          description: "Optional salt prepended before hashing (recommended for zero-PII commitments).",
        },
        prefix0x: {
          type: "boolean",
          description: "Include '0x' prefix (default true).",
        },
      },
      required: ["input"],
    },
  },
  {
    name: "muabase_validate_action",
    description:
      "Validate a Muabase Wasm service action payload offline against canonical service slugs and hardcoded protocol invariants before dispatching.",
    inputSchema: {
      type: "object",
      properties: {
        service: { type: "string", description: "Canonical Wasm service slug (e.g. 'tokens', 'lease', 'ext-vault')." },
        action: { type: "string", description: "Action method name (e.g. 'configureAssetPool', 'createLease')." },
        payload: { type: "object", description: "JSON action arguments." },
      },
      required: ["service", "action", "payload"],
    },
  },
  {
    name: "muabase_query_graphql",
    description:
      "Execute a live GraphQL query against a Muabase Wasm service on psinode (Triedent storage engine).",
    inputSchema: {
      type: "object",
      properties: {
        service: { type: "string", description: "Canonical Wasm service slug (e.g. 'lease', 'tokens', 'netting')." },
        query: { type: "string", description: "GraphQL query string." },
        variables: { type: "object", description: "Optional GraphQL variables." },
        endpoint: { type: "string", description: "Optional psinode endpoint override." },
        transport: { type: "string", enum: ["gateway", "subdomain"], description: "Optional transport override." },
      },
      required: ["service", "query"],
    },
  },
  {
    name: "muabase_call_action",
    description:
      "Pre-flight validate commercial invariants and dispatch a Wasm service action to psinode. Set dryRun=true to inspect the resolved URL and invariant checks without sending.",
    inputSchema: {
      type: "object",
      properties: {
        service: { type: "string", description: "Canonical Wasm service slug." },
        action: { type: "string", description: "Wasm action method name." },
        payload: { type: "object", description: "Action arguments JSON." },
        account: { type: "string", description: "Optional sender account override." },
        endpoint: { type: "string", description: "Optional psinode endpoint override." },
        transport: { type: "string", enum: ["gateway", "subdomain"], description: "Optional transport override." },
        dryRun: { type: "boolean", description: "If true, validate and return resolved request without sending HTTP." },
      },
      required: ["service", "action", "payload"],
    },
  },
  {
    name: "muabase_fetch_state_proof",
    description:
      "Fetch an anchored muabase.dwal_merkle.v1 state inclusion/non-inclusion proof from psinode POST /native/proof/state.",
    inputSchema: {
      type: "object",
      properties: {
        db: { type: "string", description: "Triedent database name (default 'service')." },
        keyHex: { type: "string", description: "Hex-encoded state key." },
        keyUtf8: { type: "string", description: "UTF-8 state key (alternative to keyHex)." },
        endpoint: { type: "string", description: "Optional psinode endpoint override." },
      },
    },
  },
  {
    name: "muabase_verify_merkle_proof",
    description:
      "Cryptographically verify a muabase.dwal_merkle.v1 anchored Merkle proof bundle offline.",
    inputSchema: {
      type: "object",
      properties: {
        bundle: { type: "object", description: "Full muabase.dwal_merkle.v1 proof bundle JSON." },
        expectedRoot: { type: "string", description: "Optional expected 32-byte root hex." },
        expectedKeyHex: { type: "string", description: "Optional expected key hex." },
      },
      required: ["bundle"],
    },
  },
  {
    name: "muabase_health",
    description:
      "Check connectivity, RTT latency, and active configuration for the target psinode endpoint.",
    inputSchema: {
      type: "object",
      properties: {
        endpoint: { type: "string", description: "Optional psinode endpoint override." },
      },
    },
  },
  {
    name: "muabase_scaffold_app",
    description:
      "Generate a complete, zero-middleware Muabase project (muabase.json, .mcp.json, AGENTS.md, typed @muabase/headless-sdk client, vertical workflow, and invariant test) in one call instead of reinventing backend infrastructure.",
    inputSchema: {
      type: "object",
      properties: {
        appName: { type: "string", description: "Project package name (e.g. 'my-rental-app')." },
        template: {
          type: "string",
          enum: Object.keys(SCAFFOLD_TEMPLATES),
          description: "Vertical template: rental, dining, coop, humanitarian, waqf, or blank.",
        },
        endpoint: { type: "string", description: "Optional psinode RPC endpoint." },
        transport: { type: "string", enum: ["gateway", "subdomain"] },
        locale: { type: "string", enum: ["institutional", "muamalat"] },
        account: { type: "string", description: "Default Muabase account." },
      },
    },
  },
];

export const PROMPTS = [
  {
    name: "build-muabase-app",
    description:
      "Guided workflow for building a zero-middleware frontend or Wasm integration on Muabase using canonical slugs, @muabase/headless-sdk, and hardcoded commercial invariants.",
    arguments: [
      {
        name: "vertical",
        description:
          "Application vertical (e.g. 'p2p-rental', 'dining-curation', 'solar-coop', 'humanitarian-corridor', 'waqfury', 'commercial-escrow').",
        required: true,
      },
      {
        name: "locale",
        description: "Presentation terminology locale: 'institutional' or 'muamalat'.",
        required: false,
      },
    ],
  },
  {
    name: "audit-muabase-invariants",
    description:
      "Audit a codebase or PR against Muabase's canonical 14 service slugs, basis-point floors, integer currency units, 93/4/3 & ZAKAT_TAMLIK_100 splits, and zero-PII rules.",
    arguments: [
      {
        name: "target",
        description: "File, directory, or feature description to audit.",
        required: true,
      },
    ],
  },
];
