import test from "node:test";
import assert from "node:assert/strict";
import {
  INTENT_SPEC_VERSION,
  MAX_GOVERNED_SAAS_FEE_BPS,
  canonicalIntentPayload,
  computeIntentHash,
  previewIntent,
  evaluateSolvency,
  computeGovernedCommercialSplit,
  validateActionPayload,
} from "./lib/invariants.mjs";
import { generateScaffoldFiles } from "./lib/scaffold.mjs";
import { buildWaqfPublicSquareFiles } from "./lib/waqf-public-square.mjs";

const GOLDEN_HASH = "b44f08325c5a924b0b62ae90c9a648f90e2f072509f6cd8a0545a28139d5064a";
const NON_ZERO_DIGEST = "0x" + "a".repeat(64);
const ZERO_DIGEST = "0x" + "0".repeat(64);

test("GIVEN muabase.intent.v1 golden parity vector WHEN serialized and hashed THEN matches rust/muabase_core byte-for-byte", () => {
  const input = {
    service: "payrails",
    action: "createZakatRemittanceSplit",
    custodyMode: "WADIAH_TRUST",
    reversibility: "REVERSIBLE",
    // Intentionally supply unsorted keys to verify UTF-8 lexicographical canonical ordering
    params: {
      zakat_principal_amount: "100000",
      attestation_id: "1",
      corridor_jurisdiction: "TR",
      mode: "ZAKAT_TAMLIK_100",
      protocol_fee_deduction: "0",
      recipient_commitment_hash: "0x" + "11".repeat(32),
      sadaqah_tip_amount: "0",
      settlement_track: "CUSTODIAL_ATOMIC",
    },
    flows: [
      { from: "donor", to: "custody-tr", amount: 100_000, compartment: "ZAKAT_TRUST" },
    ],
  };

  const expectedPreimage = [
    "muabase.intent.v1",
    "service=payrails",
    "action=createZakatRemittanceSplit",
    "custody_mode=WADIAH_TRUST",
    "reversibility=REVERSIBLE",
    `params=attestation_id=1&corridor_jurisdiction=TR&mode=ZAKAT_TAMLIK_100&protocol_fee_deduction=0&recipient_commitment_hash=0x${"1".repeat(64)}&sadaqah_tip_amount=0&settlement_track=CUSTODIAL_ATOMIC&zakat_principal_amount=100000`,
    "flows=donor->custody-tr:100000:ZAKAT_TRUST",
    "",
  ].join("\n");

  assert.equal(canonicalIntentPayload(input), expectedPreimage);
  assert.equal(computeIntentHash(input), GOLDEN_HASH);
  assert.equal(computeIntentHash(input, true), `0x${GOLDEN_HASH}`);

  const preview = previewIntent(input);
  assert.equal(preview.version, INTENT_SPEC_VERSION);
  assert.equal(preview.intentHash, `0x${GOLDEN_HASH}`);
  assert.equal(preview.intentHashHex, GOLDEN_HASH);
  assert.ok(preview.systemGuarantees.length > 0);
  assert.ok(preview.userChoices.length > 0);
});

test("GIVEN compartmental reserve inputs WHEN evaluating solvency THEN returns SOLVENT, FROZEN_SHORTFALL, or FROZEN_STALE while keeping depositor exits open", () => {
  const solvent = evaluateSolvency({
    totalLiabilities: 500_000,
    verifiedReserve: 500_000,
    attestedAtSec: 1_000,
    maxAgeSec: 86_400,
    nowSec: 2_000,
  });
  assert.equal(solvent.status, "SOLVENT");
  assert.equal(solvent.inflowsAllowed, true);
  assert.equal(solvent.operatorFeesAllowed, true);
  assert.equal(solvent.depositorWithdrawalsAllowed, true);

  const shortfall = evaluateSolvency({
    totalLiabilities: 500_000,
    verifiedReserve: 450_000,
    attestedAtSec: 1_000,
    maxAgeSec: 86_400,
    nowSec: 2_000,
  });
  assert.equal(shortfall.status, "FROZEN_SHORTFALL");
  assert.equal(shortfall.shortfall, 50_000);
  assert.equal(shortfall.inflowsAllowed, false);
  assert.equal(shortfall.operatorFeesAllowed, false);
  assert.equal(shortfall.depositorWithdrawalsAllowed, true);
  assert.equal(shortfall.unilateralExitAllowed, true);

  const stale = evaluateSolvency({
    totalLiabilities: 500_000,
    verifiedReserve: 500_000,
    attestedAtSec: 1_000,
    maxAgeSec: 3_600,
    nowSec: 5_000,
  });
  assert.equal(stale.status, "FROZEN_STALE");
  assert.equal(stale.stale, true);
  assert.equal(stale.inflowsAllowed, false);
  assert.equal(stale.operatorFeesAllowed, false);
  assert.equal(stale.depositorWithdrawalsAllowed, true);
  assert.equal(stale.unilateralExitAllowed, true);

  const missingAttestation = evaluateSolvency({
    totalLiabilities: 100_000,
    nowSec: 5_000,
  });
  assert.equal(missingAttestation.status, "FROZEN_STALE");
  assert.equal(missingAttestation.inflowsAllowed, false);
  assert.equal(missingAttestation.depositorWithdrawalsAllowed, true);

  const zeroLiab = evaluateSolvency({ totalLiabilities: 0 });
  assert.equal(zeroLiab.status, "SOLVENT");
});

test("GIVEN governed commercial split WHEN saasFeeBps <= 500 THEN conserves exact integer sum and rejects 501 bps", () => {
  assert.equal(MAX_GOVERNED_SAAS_FEE_BPS, 500);
  const split = computeGovernedCommercialSplit(18_000, 500, 400, 100);
  assert.equal(split.platformFeeCents, 900);
  assert.equal(split.riskPoolReserveCents, 720);
  assert.equal(split.custodianFeeCents, 180);
  assert.equal(split.ownerAmountCents, 16_200);
  assert.equal(split.sumCheck, true);

  assert.throws(
    () => computeGovernedCommercialSplit(18_000, 501, 400, 0),
    /Commercial Fee Ceiling Violation/,
  );
});

test("GIVEN Wave 2 action guards WHEN payrails tip lacks infraOpsVault, intentHash is zero, or arbitrators panel is even THEN rejects", () => {
  const missingInfraVault = validateActionPayload("payrails", "createZakatRemittanceSplit", {
    attestationId: 1,
    mode: "ZAKAT_TAMLIK_100",
    corridorJurisdiction: "TR",
    zakatPrincipalAmount: 100_000,
    sadaqahTipAmount: 500,
    protocolFeeDeduction: 0,
    recipientCommitmentHash: NON_ZERO_DIGEST,
    settlementTrack: "CUSTODIAL_ATOMIC",
    intentHash: NON_ZERO_DIGEST,
  });
  assert.equal(missingInfraVault.valid, false);
  assert.ok(missingInfraVault.errors.some((e) => /infraOpsVault/.test(e)));

  const charityInfraVault = validateActionPayload("payrails", "createZakatRemittanceSplit", {
    attestationId: 1,
    mode: "ZAKAT_TAMLIK_100",
    corridorJurisdiction: "TR",
    zakatPrincipalAmount: 100_000,
    sadaqahTipAmount: 500,
    infraOpsVault: "charity",
    protocolFeeDeduction: 0,
    recipientCommitmentHash: NON_ZERO_DIGEST,
    settlementTrack: "CUSTODIAL_ATOMIC",
    intentHash: NON_ZERO_DIGEST,
  });
  assert.equal(charityInfraVault.valid, false);
  assert.ok(charityInfraVault.errors.some((e) => /infraOpsVault/.test(e)));

  const zeroIntent = validateActionPayload("payrails", "createZakatRemittanceSplit", {
    attestationId: 1,
    mode: "ZAKAT_TAMLIK_100",
    corridorJurisdiction: "TR",
    zakatPrincipalAmount: 100_000,
    sadaqahTipAmount: 0,
    protocolFeeDeduction: 0,
    recipientCommitmentHash: NON_ZERO_DIGEST,
    settlementTrack: "CUSTODIAL_ATOMIC",
    intentHash: ZERO_DIGEST,
  });
  assert.equal(zeroIntent.valid, false);
  assert.ok(zeroIntent.errors.some((e) => /intentHash/i.test(e)));

  const zeroAuthIntent = validateActionPayload("auth-delg", "setEndowmentPolicy", {
    account: "waqf1",
    yieldAccount: "yields",
    approvedInvestments: ["pool1"],
    intentHash: ZERO_DIGEST,
  });
  assert.equal(zeroAuthIntent.valid, false);
  assert.ok(zeroAuthIntent.errors.some((e) => /intentHash/i.test(e)));

  const evenEscrow = validateActionPayload("escrow", "createContract", {
    templateId: 1,
    expectedTemplateHash: NON_ZERO_DIGEST,
    contractor: "builder",
    arbitrators: ["arb1", "arb2"],
    milestoneAmounts: [100_000],
    termsCommitmentHash: NON_ZERO_DIGEST,
    custodyMode: "WADIAH_TRUST",
    custodian: "custody",
    intentHash: NON_ZERO_DIGEST,
  });
  assert.equal(evenEscrow.valid, false);
  assert.ok(evenEscrow.errors.some((e) => /Tahkim Panel Invariant/.test(e)));

  const legacyScore = validateActionPayload("tokens", "configureAssetPool", {
    config: { tokenId: 1, tangibleRatioBps: 10_000, minTrustScore: 7000 },
  });
  assert.equal(legacyScore.valid, false);
  assert.ok(legacyScore.errors.some((e) => /numeric trust\/precision score/i.test(e)));
});

test("GIVEN generated templates and Waqf Public Square WHEN checking initial defaults THEN contain zero pre-checked opt-ins, zero pre-selected tip, and zero numeric trust scores", () => {
  const publicSquare = buildWaqfPublicSquareFiles({ appName: "test-waqf" });
  assert.match(publicSquare["public/index.html"], /id="contrib-tip-usd"[^>]*value="0"/);
  assert.match(publicSquare["src/App.tsx"], /useState<number>\(0\)/);
  assert.doesNotMatch(publicSquare["public/app.js"], /min_trust_score|min_precision_score|trust_score/);
  assert.match(publicSquare["sites-deploy.json"], /custody\.\{\{root\}\}/);
  assert.doesNotMatch(publicSquare["sites-deploy.json"], /branding\.\{\{root\}\}/);

  for (const tpl of ["rental", "humanitarian", "waqf", "escrow", "amanah"]) {
    const out = generateScaffoldFiles({ appName: `app-${tpl}`, template: tpl });
    const wf = out.files["src/workflow.ts"];
    assert.ok(wf.includes("previewIntent("), `${tpl} workflow.ts must call previewIntent before dispatch`);
    assert.doesNotMatch(wf, /minTrustScore|minPrecisionScore|autoReleaseOnAuditorAttest:\s*true/);
  }
});
