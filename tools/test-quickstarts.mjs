import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CANONICAL_SERVICE_SLUGS, CANONICAL_TERMINOLOGY } from './lib/catalog.mjs';

const QUICKSTARTS = [
  'doc/HUMANITARIAN_CORRIDOR_QUICKSTART.md',
  'doc/WAQF_MASJID_TREASURY_QUICKSTART.md',
  'doc/ESCROW_TAHKIM_QUICKSTART.md',
];

// Core psibase system service `producers` is used alongside Muabase's 14 canonical services in quickstarts.
const VALID_SERVICES = new Set([...CANONICAL_SERVICE_SLUGS, 'producers']);

const EXAMPLE_QUICKSTARTS = [
  'packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md',
  'packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md',
  'packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md',
  'packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md',
];

const HASH_FIELD_RE = /(?:^|_)hash$/;

test('GIVEN all three institutional quickstarts WHEN audited THEN zero fictional CLI flags or unresolvable IP subdomains exist, all JSON actions parse, and all 32-byte hashes are 64 hex chars', () => {
  for (const path of QUICKSTARTS) {
    assert.ok(existsSync(path), `Missing quickstart: ${path}`);
    const md = readFileSync(path, 'utf8');

    // Guard against known fictional CLI drift and unresolvable IP subdomains
    assert.ok(!md.includes('psinode --database'), `${path} must not use fictional --database flag`);
    assert.ok(!md.includes('psibase create-account'), `${path} must not use fictional create-account subcommand`);
    assert.ok(!md.includes('psibase boot --host'), `${path} must use psibase -a ... boot -p ...`);
    assert.ok(!md.includes('psibase push --host'), `${path} must use psibase -a ... push <file>`);
    assert.ok(!/https?:\/\/[a-z0-9-]+\.127\.0\.0\.1/.test(md), `${path} must not use unresolvable *.127.0.0.1 subdomain URLs`);

    // Parse every fenced ```json block and validate canonical service slugs & 32-byte hash lengths
    const jsonBlocks = [...md.matchAll(/```json\n([\s\S]*?)```/g)];
    assert.ok(jsonBlocks.length >= 2, `${path} should include runnable JSON action examples`);
    for (const [, raw] of jsonBlocks) {
      const parsed = JSON.parse(raw);
      assert.ok(Array.isArray(parsed), `${path} push JSON block must be an action array`);
      for (const action of parsed) {
        assert.ok(action.sender && action.service && action.method && action.data, 'Incomplete action object');
        assert.ok(VALID_SERVICES.has(action.service), `Non-canonical service '${action.service}' in ${path}`);
        for (const [key, val] of Object.entries(action.data)) {
          if (HASH_FIELD_RE.test(key) && typeof val === 'string' && !val.startsWith('<')) {
            const clean = val.replace(/^0x/i, '');
            assert.match(clean, /^[0-9a-fA-F]{64}$/, `${path} field '${key}' must be 64 hex chars, got length ${clean.length}`);
          }
        }
      }
    }
  }
});

test('GIVEN llms.txt, SDK examples, Studio UI, and tools WHEN scanned for drifted service slugs THEN only canonical Wasm service slugs appear', () => {
  const STALE_SLUGS = [
    'claimcouncil',
    'creditclear',
    'tokenstream',
    'mutualshield',
    'psinode-saas',
    'auth-delegate',
    'lease-eng',
    'claim-coun',
    'mut-shield',
    'cred-clear',
    'tok-stream',
    'waqf-treas',
  ];
  const FILES = [
    'llms.txt',
    '.agents/skills/muabase/SKILL.md',
    '.agents/skills/muabase-humanitarian-waqf/SKILL.md',
    '.agents/skills/muabase-studio/SKILL.md',
    'packages/shared-ui/headless-sdk/examples/irfan-markets-quickstart.md',
    'packages/shared-ui/headless-sdk/examples/mizanvest-quickstart.md',
    'packages/shared-ui/headless-sdk/examples/beli-competitor-quickstart.md',
    'packages/shared-ui/headless-sdk/examples/fashion-guild-quickstart.md',
    'packages/user/Studio/ui/src/lib/studio-data.ts',
    'packages/user/Studio/ui/src/context/studio-context.tsx',
    'packages/user/Studio/ui/src/pages/overview-page.tsx',
    'packages/user/Studio/ui/src/pages/actions-playground-page.tsx',
    'packages/user/Studio/ui/src/pages/invariants-studio-page.tsx',
    'tools/lib/catalog.mjs',
    'tools/lib/scaffold.mjs',
  ];

  const RETIRED_ACTIONS = [
    'submitDamageClaim',
    'voteDamageClaim',
    'recordAttestation',
    "createJu'alahBounty",
    "resolveJu'alahBounty",
    "claimJu'alahReward",
  ];

  for (const file of FILES) {
    assert.ok(existsSync(file), `Missing audited file: ${file}`);
    const content = readFileSync(file, 'utf8');
    for (const stale of STALE_SLUGS) {
      assert.ok(
        !content.includes(stale),
        `${file} must not reference stale service slug '${stale}'`,
      );
    }
    for (const retired of RETIRED_ACTIONS) {
      assert.ok(
        !content.includes(retired),
        `${file} must not reference retired action '${retired}' (use tenant-isolated composable primitives)`,
      );
    }
  }
});

test('GIVEN headless-sdk example quickstarts WHEN audited THEN no deprecated service slugs or syntax-breaking quotes exist', () => {
  for (const path of EXAMPLE_QUICKSTARTS) {
    assert.ok(existsSync(path), `Missing example quickstart: ${path}`);
    const md = readFileSync(path, 'utf8');
    assert.ok(!md.includes("table: 'Ju'alahBountyTable'"), `${path} contains unescaped quote syntax error`);
    assert.ok(!/service:\s*['"](?:eval|tokenstream|claimcouncil|creditclear|lease-eng|claim-coun|mut-shield|cred-clear|tok-stream|waqf-treas|evaluation|credential)['"]/.test(md), `${path} uses non-canonical service slug`);
  }
});

test('GIVEN llms.txt, compliance.md, AGENTS.md, and SKILL.md WHEN audited THEN all documented slugs and all 25 terminology keys stay in sync', () => {
  const forbidden = ['"claimcouncil"', '"creditclear"', '"mutualshield"', '"tokenstream"', '"auth-delegate"', '"credentials"', '"lease-eng"', '"claim-coun"', '"mut-shield"', '"cred-clear"', '"tok-stream"', '"waqf-treas"', '"evaluation"', '"credential"'];
  for (const path of ['llms.txt', 'compliance.md', '.agents/skills/muabase/SKILL.md']) {
    const md = readFileSync(path, 'utf8');
    for (const bad of forbidden) {
      assert.ok(!md.includes(bad), `${path} must not contain non-canonical service slug ${bad}`);
    }
  }

  // Guard against known AGENTS.md / SKILL.md contradictions & stale slugs
  const agentsMd = readFileSync('AGENTS.md', 'utf8');
  assert.ok(!agentsMd.includes('presentation terms (`ijarah`, `takaful`'), 'AGENTS.md must not contradict canonical slug takaful');
  const skillMd = readFileSync('.agents/skills/muabase/SKILL.md', 'utf8');
  assert.ok(!skillMd.includes('"ijarah" or "takaful"'), 'SKILL.md must not contradict canonical slug takaful');
  assert.ok(!skillMd.includes('"ext-vault", "waqf", "muamalat"'), 'SKILL.md must use "escrow" instead of stale "muamalat"');
  assert.ok(!skillMd.includes('"eval" Condorcet'), 'SKILL.md must use canonical "evals" instead of "eval"');

  // Verify all 25 canonical terminology keys exist across Branding Rust service and all 4 canonical docs
  const brandingRs = readFileSync('packages/user/Branding/service/src/lib.rs', 'utf8');
  const docTargets = ['llms.txt', 'compliance.md', 'doc/MUABASE_SPEC.md', 'README.md'];
  const docContents = Object.fromEntries(docTargets.map((p) => [p, readFileSync(p, 'utf8')]));
  assert.equal(CANONICAL_TERMINOLOGY.length, 25);
  for (const entry of CANONICAL_TERMINOLOGY) {
    assert.ok(
      brandingRs.includes(`"${entry.key}"`),
      `Branding/service/src/lib.rs missing canonical terminology key '${entry.key}'`,
    );
    for (const docPath of docTargets) {
      assert.ok(
        docContents[docPath].includes(`\`${entry.key}\``),
        `${docPath} missing canonical terminology key \`${entry.key}\``,
      );
    }
  }
});
