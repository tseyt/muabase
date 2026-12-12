import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MUABASE_SERVICES,
  CANONICAL_TERMINOLOGY,
  MUABASE_INVARIANTS,
  CANONICAL_SERVICE_SLUGS,
} from "./catalog.mjs";
import {
  sha256Hex,
  computeCommercialSplitCents,
  computeZakatTamlikSplit,
  validateActionPayload,
  resolveGraphqlUrl,
  resolveActionUrl,
} from "./invariants.mjs";
import {
  SCAFFOLD_TEMPLATES,
  generateScaffoldFiles,
} from "../../muabase-cli/src/scaffold.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "../../..");

const SERVER_INFO = {
  name: "muabase-mcp",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOL_VERSIONS = ["2025-03-26", "2024-11-05"];

const QUICKSTART_FILES = {
  "humanitarian-corridor": "doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md",
  "waqfury": "doc/WAQF_MASJID_TREASURY_QUICKSTART.md",
  "muamalat-tahkim": "doc/MUAMALAT_TAHKIM_QUICKSTART.md",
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
        description: "Application vertical (e.g. 'p2p-rental', 'dining-curation', 'solar-coop', 'humanitarian-corridor', 'waqfury', 'commercial-escrow').",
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

export function createMuabaseMcpServer(config = {}) {
  const state = {
    endpoint: (config.endpoint || process.env.MUABASE_ENDPOINT || "http://localhost:8080").replace(/\/$/, ""),
    transport: config.transport || process.env.MUABASE_TRANSPORT || "gateway",
    account: config.account || process.env.MUABASE_ACCOUNT || "alice",
    locale: config.locale || process.env.MUABASE_LOCALE || "institutional",
    fetchImpl: config.fetchImpl || globalThis.fetch,
  };

  function okResult(data) {
    return {
      content: [
        {
          type: "text",
          text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
        },
      ],
    };
  }

  function errResult(message, details) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify(
            details ? { error: message, ...details } : { error: message },
            null,
            2,
          ),
        },
      ],
    };
  }

  async function callTool(name, args = {}) {
    switch (name) {
      case "muabase_list_services": {
        const q = args.filter ? String(args.filter).toLowerCase() : "";
        const services = q
          ? MUABASE_SERVICES.filter(
              (s) =>
                s.slug.includes(q) ||
                s.description.toLowerCase().includes(q) ||
                s.tables.some((t) => t.toLowerCase().includes(q)) ||
                s.actions.some((a) => a.toLowerCase().includes(q)) ||
                s.canonicalKeys.some((k) => k.toLowerCase().includes(q)),
            )
          : MUABASE_SERVICES;
        return okResult({
          count: services.length,
          totalCanonicalServices: MUABASE_SERVICES.length,
          services,
        });
      }

      case "muabase_get_invariants":
        return okResult(MUABASE_INVARIANTS);

      case "muabase_translate_term": {
        const q = args.query ? String(args.query).toLowerCase().trim() : "";
        if (!q) {
          return okResult({
            count: CANONICAL_TERMINOLOGY.length,
            activeLocale: args.locale || state.locale,
            entries: CANONICAL_TERMINOLOGY,
          });
        }
        const matches = CANONICAL_TERMINOLOGY.filter(
          (t) =>
            t.key.toLowerCase().includes(q) ||
            t.institutional.toLowerCase().includes(q) ||
            t.muamalat.toLowerCase().includes(q) ||
            t.service.toLowerCase().includes(q),
        );
        return okResult({
          query: args.query,
          activeLocale: args.locale || state.locale,
          matches,
          note: "Institutional and Muamalat terms are presentation labels only. Always use the canonical Wasm 'service' slug for API/SDK calls.",
        });
      }

      case "muabase_compute_split": {
        try {
          if (args.mode === "COMMERCIAL_93_4_3") {
            return okResult(computeCommercialSplitCents(args.amountMinorUnits));
          }
          if (args.mode === "ZAKAT_TAMLIK_100") {
            return okResult(
              computeZakatTamlikSplit(
                args.amountMinorUnits,
                args.sadaqahTipAmount ?? 0,
                args.protocolFeeDeduction ?? 0,
              ),
            );
          }
          return errResult(`Unsupported split mode '${args.mode}'.`);
        } catch (err) {
          return errResult(err.message);
        }
      }

      case "muabase_hash_evidence": {
        const raw = args.salt ? `${args.salt}:${args.input}` : String(args.input);
        const digest = sha256Hex(raw, args.prefix0x !== false);
        return okResult({
          algorithm: "SHA-256",
          bytes: 32,
          salted: Boolean(args.salt),
          digest,
        });
      }

      case "muabase_validate_action": {
        const result = validateActionPayload(args.service, args.action, args.payload);
        return okResult({
          service: args.service,
          action: args.action,
          ...result,
        });
      }

      case "muabase_query_graphql": {
        if (!CANONICAL_SERVICE_SLUGS.has(args.service)) {
          return errResult(
            `Non-canonical service slug '${args.service}'. Call muabase_list_services for exact slugs.`,
          );
        }
        const ep = (args.endpoint || state.endpoint).replace(/\/$/, "");
        const tr = args.transport || state.transport;
        let url;
        try {
          url = resolveGraphqlUrl(ep, args.service, tr);
        } catch (err) {
          return errResult(err.message);
        }

        const t0 = performance.now();
        try {
          const res = await state.fetchImpl(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: args.query, variables: args.variables }),
          });
          const elapsedMs = Number((performance.now() - t0).toFixed(2));
          const text = await res.text();
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = { raw: text };
          }
          if (!res.ok) {
            return errResult(`GraphQL HTTP ${res.status} from ${url}`, {
              status: res.status,
              elapsedMs,
              response: parsed,
            });
          }
          return okResult({ url, elapsedMs, ...parsed });
        } catch (err) {
          return errResult(`Failed to reach psinode at ${url}: ${err.message}`, {
            url,
            hint: "Ensure psinode is running or pass a custom endpoint.",
          });
        }
      }

      case "muabase_call_action": {
        const validation = validateActionPayload(args.service, args.action, args.payload);
        if (!validation.valid) {
          return errResult("Blocked by Muabase pre-flight invariant guard", validation);
        }

        const ep = (args.endpoint || state.endpoint).replace(/\/$/, "");
        const tr = args.transport || state.transport;
        const sender = args.account || state.account;
        let url;
        try {
          url = resolveActionUrl(ep, args.service, args.action, tr);
        } catch (err) {
          return errResult(err.message);
        }

        if (args.dryRun) {
          return okResult({
            dryRun: true,
            url,
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Psibase-Account": sender,
            },
            body: args.payload,
            validation,
          });
        }

        const t0 = performance.now();
        try {
          const res = await state.fetchImpl(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Psibase-Account": sender,
            },
            body: JSON.stringify(args.payload),
          });
          const elapsedMs = Number((performance.now() - t0).toFixed(2));
          const text = await res.text();
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = { raw: text };
          }
          if (!res.ok) {
            return errResult(`Action HTTP ${res.status} from ${url}`, {
              status: res.status,
              elapsedMs,
              response: parsed,
            });
          }
          return okResult({
            ok: true,
            url,
            account: sender,
            elapsedMs,
            warnings: validation.warnings,
            result: parsed,
          });
        } catch (err) {
          return errResult(`Failed to reach psinode at ${url}: ${err.message}`, {
            url,
            hint: "Use dryRun: true to validate offline, or start psinode.",
          });
        }
      }

      case "muabase_fetch_state_proof": {
        if (!args.keyHex && args.keyUtf8 === undefined) {
          return errResult("Provide either keyHex or keyUtf8.");
        }
        const ep = (args.endpoint || state.endpoint).replace(/\/$/, "");
        const url = `${ep}/native/proof/state`;
        try {
          const res = await state.fetchImpl(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              db: args.db || "service",
              ...(args.keyHex ? { keyHex: args.keyHex } : { keyUtf8: args.keyUtf8 }),
            }),
          });
          const text = await res.text();
          if (!res.ok) {
            return errResult(`State proof HTTP ${res.status}`, { url, body: text });
          }
          return okResult(JSON.parse(text));
        } catch (err) {
          return errResult(`Failed to fetch state proof from ${url}: ${err.message}`);
        }
      }

      case "muabase_verify_merkle_proof": {
        try {
          const verifier = await import("../../verify-merkle-proof.mjs");
          const result = verifier.verifyAnchoredProof(args.bundle, {
            expectedRoot: args.expectedRoot,
            expectedKeyHex: args.expectedKeyHex,
          });
          return okResult({ verified: true, ...result });
        } catch (err) {
          return errResult(`Merkle proof verification failed: ${err.message}`);
        }
      }

      case "muabase_health": {
        const ep = (args.endpoint || state.endpoint).replace(/\/$/, "");
        const url = `${ep}/common/thisservice`;
        const t0 = performance.now();
        try {
          const res = await state.fetchImpl(url, { method: "GET" });
          const elapsedMs = Number((performance.now() - t0).toFixed(2));
          return okResult({
            connected: res.ok,
            status: res.status,
            endpoint: ep,
            transport: state.transport,
            account: state.account,
            locale: state.locale,
            latencyMs: elapsedMs,
          });
        } catch (err) {
          return okResult({
            connected: false,
            endpoint: ep,
            transport: state.transport,
            account: state.account,
            locale: state.locale,
            error: err.message,
            mode: "offline-catalog-ready",
          });
        }
      }

      case "muabase_scaffold_app": {
        try {
          const scaffold = generateScaffoldFiles({
            appName: args.appName || "my-muabase-app",
            template: args.template || "rental",
            endpoint: args.endpoint || state.endpoint,
            transport: args.transport || state.transport,
            locale: args.locale || state.locale,
            account: args.account || state.account,
          });
          return okResult(scaffold);
        } catch (err) {
          return errResult(err.message);
        }
      }

      default:
        return errResult(`Unknown tool '${name}'.`);
    }
  }

  function listResources() {
    const resources = [
      {
        uri: "muabase://llms.txt",
        name: "Muabase llms.txt (Machine Context)",
        description: "Canonical AI developer reference with all 14 service slugs, invariants, dual-locale table, and SDK patterns.",
        mimeType: "text/markdown",
      },
      {
        uri: "muabase://services",
        name: "Canonical Wasm Services Manifest",
        description: "Structured JSON of all 14 canonical Wasm service slugs, tables, and actions.",
        mimeType: "application/json",
      },
      {
        uri: "muabase://terminology",
        name: "Dual-Locale Terminology Dictionary (25 Keys)",
        description: "Institutional vs Fiqh al-Mu'amalat presentation label mappings to canonical Wasm services.",
        mimeType: "application/json",
      },
    ];
    for (const key of Object.keys(QUICKSTART_FILES)) {
      resources.push({
        uri: `muabase://quickstarts/${key}`,
        name: `Quickstart: ${key}`,
        description: `Muabase reference quickstart guide (${QUICKSTART_FILES[key]}).`,
        mimeType: "text/markdown",
      });
    }
    return resources;
  }

  function readResource(uri) {
    if (uri === "muabase://services") {
      return {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(MUABASE_SERVICES, null, 2),
          },
        ],
      };
    }
    if (uri === "muabase://terminology") {
      return {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(CANONICAL_TERMINOLOGY, null, 2),
          },
        ],
      };
    }
    if (uri === "muabase://llms.txt") {
      const p = resolve(REPO_ROOT, "llms.txt");
      const text = existsSync(p) ? readFileSync(p, "utf8") : "# Muabase llms.txt not found";
      return {
        contents: [{ uri, mimeType: "text/markdown", text }],
      };
    }
    if (uri.startsWith("muabase://quickstarts/")) {
      const key = uri.slice("muabase://quickstarts/".length);
      const rel = QUICKSTART_FILES[key];
      if (!rel) throw new Error(`Unknown quickstart resource: ${uri}`);
      const p = resolve(REPO_ROOT, rel);
      const text = existsSync(p) ? readFileSync(p, "utf8") : `Quickstart file missing: ${rel}`;
      return {
        contents: [{ uri, mimeType: "text/markdown", text }],
      };
    }
    throw new Error(`Unknown resource URI: ${uri}`);
  }

  function getPrompt(name, args = {}) {
    if (name === "build-muabase-app") {
      const vertical = args.vertical || "p2p-rental";
      const locale = args.locale || state.locale;
      return {
        description: `Build a zero-middleware Muabase app for ${vertical}`,
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                `Build a zero-middleware Muabase application for the '${vertical}' vertical using presentation locale '${locale}'.`,
                "",
                "Requirements:",
                "1. Call `muabase_list_services` and `muabase_get_invariants` first so every Wasm service slug and unit convention is 100% canonical.",
                "2. Use `@muabase/headless-sdk` (`createMuabaseClient`, `useMuabaseTable`) directly against `psinode` with no intermediate backend.",
                "3. Enforce hardcoded invariants: `tangibleRatioBps >= 5100`, integer currency units (`{ value }` 4-decimal for tokens/lease, integer minor units for ext-vault/waqf/muamalat), exact `COMMERCIAL_93_4_3` or `ZAKAT_TAMLIK_100` splits, `witnessQuorum >= 2`, and 32-byte SHA-256 hashes (zero PII on-chain).",
                "4. Validate every generated action payload using `muabase_validate_action`.",
              ].join("\n"),
            },
          },
        ],
      };
    }
    if (name === "audit-muabase-invariants") {
      const target = args.target || "workspace";
      return {
        description: `Audit ${target} against Muabase invariants`,
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                `Audit '${target}' for Muabase protocol compliance:`,
                "1. Verify all Wasm service slugs match `muabase_list_services` (no stale slugs like 'claimcouncil', 'creditclear', 'tokenstream', 'mutualshield', 'auth-delegate').",
                "2. Verify no raw floats are passed to `{ value }` or minor-unit fields.",
                "3. Verify `tangibleRatioBps >= 5100`, `witnessQuorum >= 2`, `protocolFeeDeduction === 0` for `ZAKAT_TAMLIK_100`, and 64-hex-char SHA-256 digests with zero PII.",
                "4. Verify institutional/muamalat presentation terms are never used as Wasm service slugs.",
              ].join("\n"),
            },
          },
        ],
      };
    }
    throw new Error(`Unknown prompt: ${name}`);
  }

  async function handleMessage(msg) {
    if (!msg || msg.jsonrpc !== "2.0" || !msg.method) {
      return {
        jsonrpc: "2.0",
        id: msg?.id ?? null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
      };
    }

    // Notifications (no id) require no response
    if (msg.id === undefined) {
      return null;
    }

    try {
      switch (msg.method) {
        case "initialize": {
          const requested = msg.params?.protocolVersion;
          const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
            ? requested
            : SUPPORTED_PROTOCOL_VERSIONS[0];
          return {
            jsonrpc: "2.0",
            id: msg.id,
            result: {
              protocolVersion,
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false },
                prompts: { listChanged: false },
              },
              serverInfo: SERVER_INFO,
              instructions:
                "Muabase MCP Server: use muabase_list_services and muabase_get_invariants before generating code, muabase_validate_action before dispatching writes, and muabase_query_graphql to inspect live Triedent tables.",
            },
          };
        }
        case "ping":
          return { jsonrpc: "2.0", id: msg.id, result: {} };
        case "tools/list":
          return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
        case "tools/call": {
          const result = await callTool(msg.params?.name, msg.params?.arguments || {});
          return { jsonrpc: "2.0", id: msg.id, result };
        }
        case "resources/list":
          return { jsonrpc: "2.0", id: msg.id, result: { resources: listResources() } };
        case "resources/read": {
          const result = readResource(msg.params?.uri);
          return { jsonrpc: "2.0", id: msg.id, result };
        }
        case "prompts/list":
          return { jsonrpc: "2.0", id: msg.id, result: { prompts: PROMPTS } };
        case "prompts/get": {
          const result = getPrompt(msg.params?.name, msg.params?.arguments || {});
          return { jsonrpc: "2.0", id: msg.id, result };
        }
        default:
          return {
            jsonrpc: "2.0",
            id: msg.id,
            error: { code: -32601, message: `Method not found: ${msg.method}` },
          };
      }
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: { code: -32603, message: err?.message || "Internal error" },
      };
    }
  }

  return { state, handleMessage, callTool };
}

/**
 * Starts the MCP server over stdio, supporting both newline-delimited JSON-RPC
 * (standard MCP stdio transport) and Content-Length framed messages.
 */
export function startStdioServer(config = {}) {
  const server = createMuabaseMcpServer(config);
  let buffer = Buffer.alloc(0);
  let useContentLength = false;

  function send(response) {
    if (!response) return;
    const payload = JSON.stringify(response);
    if (useContentLength) {
      const len = Buffer.byteLength(payload, "utf8");
      process.stdout.write(`Content-Length: ${len}\r\n\r\n${payload}`);
    } else {
      process.stdout.write(`${payload}\n`);
    }
  }

  async function processMessage(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      send({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      });
      return;
    }
    const response = await server.handleMessage(parsed);
    send(response);
  }

  function drain() {
    while (buffer.length > 0) {
      const str = buffer.toString("utf8");
      if (str.startsWith("Content-Length:")) {
        useContentLength = true;
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd === -1) return;
        const header = buffer.slice(0, headerEnd).toString("utf8");
        const match = /Content-Length:\s*(\d+)/i.exec(header);
        if (!match) {
          buffer = buffer.slice(headerEnd + 4);
          continue;
        }
        const len = Number(match[1]);
        const bodyStart = headerEnd + 4;
        if (buffer.length < bodyStart + len) return;
        const body = buffer.slice(bodyStart, bodyStart + len).toString("utf8");
        buffer = buffer.slice(bodyStart + len);
        void processMessage(body);
      } else {
        const nl = buffer.indexOf("\n");
        if (nl === -1) return;
        const line = buffer.slice(0, nl).toString("utf8");
        buffer = buffer.slice(nl + 1);
        void processMessage(line);
      }
    }
  }

  process.stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);
    drain();
  });

  process.stdin.resume();
  return server;
}
