import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { buildMcpEntry } from "./agent-targets.mjs";
import { buildWaqfPublicSquareFiles } from "./waqf-public-square.mjs";

export const SCAFFOLD_TEMPLATES = {
  rental: {
    id: "rental",
    title: "P2P Luxury / Equipment Rental (93%/4%/3% Split)",
    services: ["tokens", "lease", "ext-vault", "takaful", "claims"],
    description:
      "Zero-middleware P2P rental app with >= 5100 bps tangible floor, 93/4/3 non-custodial splits, and charity sink late-return protection.",
  },
  dining: {
    id: "dining",
    title: "Verified Dining & Curation (Bayyinah + Condorcet)",
    services: ["staged-tx", "evals", "lease", "creds"],
    description:
      "POS receipt SHA-256 dual-witness attestation + Wasm Schulze Condorcet pairwise venue ranking (zero people-ranking).",
  },
  coop: {
    id: "coop",
    title: "Real Estate & Solar Co-Op + B2B Invoice Netting",
    services: ["tokens", "yields", "auth-delg", "netting"],
    description:
      "Fractional RWA cooperative with Hifz Asl al-Waqf principal preservation lock, yield smoothing, and zero-fee bilateral invoice netting.",
  },
  humanitarian: {
    id: "humanitarian",
    title: "Zero-Fee Zakat Tamlik 100% Humanitarian Corridor",
    services: ["netting", "staged-tx", "ext-vault", "creds"],
    description:
      "100% principal delivery Zakat corridor (protocolFeeDeduction === 0), optional separate Sadaqah ops tip, and zero-PII salted SHA-256 beneficiary commitments.",
  },
  waqf: {
    id: "waqf",
    title: "Programmable Waqf & Public Square Treasury OS",
    services: ["waqf", "auth-delg", "staged-tx", "evals", "ext-vault", "creds", "branding"],
    description:
      "Immutable endowment corpus lock, quorum-gated yield attestation, shurut-capped bounty tranches, and strict-CSP Public Square UI for sites.",
  },
  blank: {
    id: "blank",
    title: "Minimal Zero-Middleware Muabase Starter",
    services: ["tokens", "lease", "branding"],
    description:
      "Clean TypeScript starter wired directly to psinode, @muabase/headless-sdk, .mcp.json, and AGENTS.md.",
  },
};

export function generateScaffoldFiles({
  appName = "my-muabase-app",
  template = "rental",
  endpoint = "http://localhost:8080",
  transport = "gateway",
  locale = "institutional",
  account = "alice",
  mcpBinPath = "tools/muabase-mcp/bin/muabase-mcp.mjs",
} = {}) {
  const tpl = SCAFFOLD_TEMPLATES[template];
  if (!tpl) {
    throw new Error(
      `Unknown template '${template}'. Available templates: ${Object.keys(SCAFFOLD_TEMPLATES).join(", ")}`,
    );
  }

  const workflowSnippet = {
    rental: `  // 1. Register tangible RWA asset pool (>= 5100 bps floor)
  await client.tokens.configureAssetPool({
    tokenId: 1042,
    legalWrapperHash: "0x" + "a".repeat(64),
    maxHolders: 99,
    minTrustScore: 7000,
    tangibleRatioBps: 10000,
    priorityWindowSec: 86400,
    custodianAccount: "custodian",
    custodianFeeBps: 0,
    charitySinkAccount: "charity",
  });

  // 2. Create 4-day usufruct lease ($180.00 = 1800000 in 4-decimal integer units)
  const lease = await client.lease.createLease({
    lessor: "asset-owner",
    tokenId: 1042,
    durationSec: 4 * 86400,
    grossPayment: { value: 1800000 },
    paymentTokenId: 1,
    preConditionEvidenceHash: "0x" + "c".repeat(64),
    charitySinkAccount: "charity",
  });

  // 3. Emit 0-key 93%/4%/3% non-custodial split intent
  return client.extVault.generateSplitIntent({
    leaseId: lease.leaseId,
    railType: "stripe_connect",
    grossAmountCents: 18000,
    lenderAccount: "asset-owner",
  });`,
    dining: `  const venueA = "0x" + "a".repeat(64);
  const venueB = "0x" + "b".repeat(64);
  const receiptDigest = "0x" + "c".repeat(64);

  // 1. Propose tenant-isolated 2-witness SHA-256 POS receipt attestation
  await client.stagedTx.proposeEvidenceAttestation({
    namespace: "dining-guild",
    subjectDigest: receiptDigest,
    requiredDomain: "verified-diner",
    witnessQuorum: 2,
  });

  // 2. Open Condorcet ranking round over artifact digests (people are never ranked)
  const { roundId } = await client.evals.createRankingRound({
    namespace: "dining-guild",
    candidateDigests: [venueA, venueB],
    requiredDomain: "verified-diner",
  });

  // 3. Submit pairwise Condorcet ballot
  return client.evals.recordPairwiseVote({
    roundId,
    winnerDigest: venueA,
    loserDigest: venueB,
    evidenceDigest: receiptDigest,
  });`,
    coop: `  // 1. Report verified solar PPA / cooperative revenue
  await client.coop.pools.reportRevenue({
    poolId: 1,
    source: "commercial_solar_ppa",
    grossAmountCents: 4250000,
    operatingExpensesCents: 650000,
    evidenceHash: "0x" + "e".repeat(64),
  });

  // 2. Execute zero-fee bilateral invoice netting (Muqassah)
  return client.netting.executeBilateralNetting({
    invoice1Id: 501,
    invoice2Id: 502,
  });`,
    humanitarian: `  // 1. Discover active non-custodial bridge corridor
  const [desk] = await client.netting.listBridgeCorridors({
    corridorJurisdiction: "TR",
    activeOnly: true,
  });

  // 2. Propose zero-PII salted SHA-256 beneficiary commitment (quorum >= 2)
  const { attestationId } = await client.stagedTx.proposeRemittanceAttestation({
    recipientCommitmentHash: "0x" + "d".repeat(64),
    corridorJurisdiction: "TR",
    nonCommercialPersonalDeclarationHash: "0x" + "e".repeat(64),
    asnafCategory: "FUQARA",
    witnessQuorum: 2,
  });

  // 3. Route 100% Zakat principal intact (protocolFeeDeduction MUST be 0)
  return client.extVault.createZakatRemittanceSplit({
    attestationId,
    mode: "ZAKAT_TAMLIK_100",
    railType: "evm_safe",
    corridorJurisdiction: "TR",
    recipientBridgeVault: desk?.evmSafeAddress || "0x71c9a2e4b8f013579bdf02468ace13579bdf0246",
    infraOpsVault: "0x0000000000000000000000000000000000005ada",
    zakatPrincipalAmount: 100_000,
    sadaqahTipAmount: 1_500,
    recipientCommitmentHash: "0x" + "d".repeat(64),
  });`,
    waqf: `  // 1. Create rule-locked Waqf endowment (principal_lock + 2-of-3 board quorum)
  const endowment = await client.waqf.createEndowment({
    label: "Community Masjid & Open-Source Waqf",
    corpusPrincipal: 25_000_000, // $250,000.00 in integer cents
    shurutHash: "0x" + "a".repeat(64),
    scholarAttestationHash: "0x" + "b".repeat(64),
    allowedCategories: ["bounties", "scholarship"],
    maxSingleDisbursement: 250_000,
    boardMembers: ["chair", "treas", "trustee"],
    quorumThreshold: 2,
  });

  // 2. Lock quarterly shurut bounty tranche cap (2% quarterly cap, 5% anti-inflation bound)
  return client.waqf.configureShurutTranchePolicy({
    endowmentId: endowment?.endowmentId ?? 1,
    quarterlyCapBps: 200,
    maxPeriodYieldBps: 500,
    bountyCategory: "bounties",
    evalsPoolAccount: "evals",
    allowCpaCoAttest: true,
    autoUnlockOnCpaAttest: false,
  });`,
    blank: `  // Query live Triedent state directly with zero backend middleware
  return client.query("tokens", "{ assetPoolTable { tokenId title tangibleRatioBps } }");`,
  }[template];

  const mcpEntry = buildMcpEntry({ endpoint, transport, account, locale, mcpBinPath });
  const isWaqf = template === "waqf";

  const pkgJson = {
    name: appName,
    version: "0.1.0",
    private: true,
    type: "module",
    scripts: {
      start: "node --experimental-strip-types src/workflow.ts",
      "test:invariants": "node --test test/invariants.test.mjs",
      ...(isWaqf
        ? {
            preview: "node scripts/preview.mjs",
            build: "vite build",
          }
        : {}),
    },
    dependencies: {
      "@muabase/headless-sdk": "^1.0.0",
      ...(isWaqf ? { react: "^19.1.0", "react-dom": "^19.1.0" } : {}),
    },
    ...(isWaqf
      ? {
          devDependencies: {
            "@types/react": "^19.1.0",
            typescript: "^5.7.3",
            vite: "^5.4.1",
          },
        }
      : {}),
  };

  const invariantTest = isWaqf
    ? `import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildReceiptProof, verifyReceiptProof } from "../public/merkle.js";

test("muabase.json preserves canonical protocol invariants", () => {
  const cfg = JSON.parse(readFileSync(new URL("../muabase.json", import.meta.url), "utf8"));
  assert.ok(cfg.invariants.tangibleRatioFloorBps >= 5100);
  assert.ok(cfg.invariants.witnessQuorumMin >= 2);
  assert.equal(cfg.invariants.zakatProtocolFeeDeduction, 0);
  assert.equal(cfg.invariants.charitySinkAccount, "charity");
});

test("Public Square static bundle enforces strict CSP (script-src 'self', zero external CDNs)", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /script-src 'self'/);
  assert.doesNotMatch(html, /<script(?![^>]*src="\\.\\/app\\.js")/i);
  assert.doesNotMatch(html, /(?:src|href)=["']https?:\\/\\//i);

  const deploy = JSON.parse(readFileSync(new URL("../sites-deploy.json", import.meta.url), "utf8"));
  const cspAction = deploy.find((a) => a.service === "sites" && a.method === "setCsp");
  assert.ok(cspAction, "sites-deploy.json must configure strict sites::setCsp");
  assert.match(cspAction.data.csp, /script-src 'self'/);
  assert.doesNotMatch(cspAction.data.csp, /unsafe-inline/);
});

test("Public Square offline muabase.dwal_merkle.v1 receipt proof verifies and rejects tampering", async () => {
  const proof = await buildReceiptProof({
    keyUtf8: "receipt/waqf/contribution/1",
    receiptPayload: { mode: "ZAKAT_TAMLIK_100", principalCents: 25_000, protocolFeeDeduction: 0 },
  });
  assert.equal((await verifyReceiptProof(proof)).valid, true);
  const tampered = structuredClone(proof);
  tampered.valueHex = tampered.valueHex.replace(/^.{2}/, "00");
  assert.equal((await verifyReceiptProof(tampered)).valid, false);
});
`
    : `import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("muabase.json preserves canonical protocol invariants", () => {
  const cfg = JSON.parse(readFileSync(new URL("../muabase.json", import.meta.url), "utf8"));
  assert.ok(cfg.invariants.tangibleRatioFloorBps >= 5100);
  assert.ok(cfg.invariants.witnessQuorumMin >= 2);
  assert.equal(cfg.invariants.zakatProtocolFeeDeduction, 0);
  assert.equal(cfg.invariants.charitySinkAccount, "charity");
});
`;

  const files = {
    "package.json": JSON.stringify(pkgJson, null, 2) + "\n",

    "muabase.json": JSON.stringify(
      {
        name: appName,
        template: tpl.id,
        endpoint,
        transport,
        locale,
        account,
        services: tpl.services,
        invariants: {
          tangibleRatioFloorBps: 5100,
          witnessQuorumMin: 2,
          charitySinkAccount: "charity",
          zakatProtocolFeeDeduction: 0,
        },
      },
      null,
      2,
    ) + "\n",

    ".mcp.json": JSON.stringify(
      {
        mcpServers: {
          muabase: mcpEntry,
        },
      },
      null,
      2,
    ) + "\n",

    "AGENTS.md": `# ${appName} — Muabase Agent Guide

This app runs directly on **Muabase** (Triedent Wasm-in-Database on \`psibase\`) with **zero intermediate backend servers**.

- **Template**: \`${tpl.id}\` (${tpl.title})
- **Canonical Wasm Services**: ${tpl.services.map((s) => `\`"${s}"\``).join(", ")}
- **MCP Server**: Pre-configured in \`.mcp.json\`. Call \`muabase_list_services\`, \`muabase_validate_action\`, and \`muabase_query_graphql\` before modifying protocol calls.
- **Hardcoded Invariants**:
  - Exact integer units only (no raw floats in \`{ value }\` or minor-unit cents).
  - \`tangibleRatioBps >= 5100\`, \`witnessQuorum >= 2\`, \`protocolFeeDeduction === 0\` for \`ZAKAT_TAMLIK_100\`.
  - 64-hex-char SHA-256 digests with zero beneficiary PII on-chain.
`,

    "src/client.ts": `import { createMuabaseClient } from "@muabase/headless-sdk";

export const muabase = createMuabaseClient({
  endpoint: process.env.NEXT_PUBLIC_PSIBASE_RPC_URL || "${endpoint}",
  transport: "${transport}",
  locale: "${locale}",
  account: "${account}",
});
`,

    "src/workflow.ts": `import { muabase as client } from "./client.ts";

/**
 * ${tpl.title}
 * ${tpl.description}
 */
export async function runPrimaryWorkflow() {
${workflowSnippet}
}
`,

    "test/invariants.test.mjs": invariantTest,
    ...(isWaqf
      ? buildWaqfPublicSquareFiles({ appName, endpoint, transport, locale, account })
      : {}),
  };

  return {
    appName,
    template: tpl,
    fileCount: Object.keys(files).length,
    files,
  };
}

export function writeScaffoldToDisk(targetDir, options = {}) {
  const result = generateScaffoldFiles(options);
  const absDir = resolve(targetDir);
  const written = [];
  for (const [relPath, content] of Object.entries(result.files)) {
    const full = resolve(absDir, relPath);
    if (!existsSync(dirname(full))) {
      mkdirSync(dirname(full), { recursive: true });
    }
    writeFileSync(full, content, "utf8");
    written.push(full);
  }
  return { ...result, directory: absDir, written };
}
