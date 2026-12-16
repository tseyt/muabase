import test from "node:test";
import assert from "node:assert/strict";
import {
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNonEmptyEvidenceDigests,
  assertTangibleRatioBps,
  assertWitnessQuorum,
  computeSha256Hex,
  createMuabaseClient,
} from "../dist/core.js";

test("GIVEN subdomain transport with a raw IP endpoint WHEN resolving GraphQL or action URL THEN an actionable error is thrown instead of an unresolvable host", () => {
  const client = createMuabaseClient({
    endpoint: "http://127.0.0.1:8080",
    transport: "subdomain",
  });
  assert.throws(
    () => client.resolveGraphqlUrl("payrails"),
    /muabase\.localhost:8080/,
  );
  assert.throws(
    () => client.resolveActionUrl("payrails", "generateSplitIntent"),
    /muabase\.localhost:8080/,
  );

  const localHostClient = createMuabaseClient({
    endpoint: "http://muabase.localhost:8080",
    transport: "subdomain",
  });
  assert.equal(
    localHostClient.resolveGraphqlUrl("payrails"),
    "http://payrails.muabase.localhost:8080/graphql",
  );
  assert.equal(
    localHostClient.resolveActionUrl("payrails", "generateSplitIntent"),
    "http://payrails.muabase.localhost:8080/action/generateSplitIntent",
  );
});

test("GIVEN guards and computeSha256Hex WHEN invoked THEN enforce tangible floor, witness quorum, namespace, and distinct 32-byte digests", async () => {
  assert.equal(assertTangibleRatioBps(5100), 5100);
  assert.throws(() => assertTangibleRatioBps(5099), /Bay' al-Dayn/);
  assert.equal(assertWitnessQuorum(2), 2);
  assert.throws(() => assertWitnessQuorum(1), /Bayyinah/);

  assert.equal(assertNamespace("halal-trace"), "halal-trace");
  assert.throws(() => assertNamespace(""), /namespace/i);
  assert.throws(() => assertNamespace("bad namespace!"), /namespace/i);

  const digestA = "0x" + "1".repeat(64);
  const digestB = "0x" + "2".repeat(64);
  assert.deepEqual(assertNonEmptyEvidenceDigests([digestA]), [digestA]);
  assert.throws(() => assertNonEmptyEvidenceDigests([]), /evidence/i);
  assert.throws(() => assertNonEmptyEvidenceDigests(["0x" + "0".repeat(64)]), /zero/i);

  assert.deepEqual(assertDistinctCandidateDigests([digestA, digestB]), [digestA, digestB]);
  assert.throws(() => assertDistinctCandidateDigests([digestA]), /at least 2/i);
  assert.throws(() => assertDistinctCandidateDigests([digestA, digestA]), /duplicate/i);

  const digest = await computeSha256Hex("muabase-receipt-1");
  assert.match(digest, /^0x[0-9a-f]{64}$/);
  assert.equal(await computeSha256Hex("muabase-receipt-1", false), digest.slice(2));
});

test("GIVEN 1:1 canonical service namespaces and opt-in recipes WHEN invoked THEN canonical Wasm slugs, normalized snake_case wire params, integer amounts, and cent-conserving splits are emitted", async () => {
  const { createRentalRecipe, createDiningRecipe, createForecastingRecipe } = await import(
    "../dist/recipes/index.js"
  );
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? "{}")) });
    return new Response(JSON.stringify({ leaseId: 77, data: { terminologyLocale: "muamalat" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const client = createMuabaseClient({ endpoint: "https://node.muabase.org", account: "alice" });
    const digestA = "0x" + "1".repeat(64);
    const digestB = "0x" + "2".repeat(64);
    const digestC = "0x" + "3".repeat(64);

    // Core client exposes strictly the 15 canonical services (no hardcoded demo vertical facades)
    assert.equal("guild" in client, false);
    assert.equal("coop" in client, false);
    assert.equal("forecasting" in client, false);
    assert.equal("dining" in client, false);
    assert.equal("takaful" in client, false);
    assert.equal("groups" in client, true);
    assert.equal(typeof client.groups.createGroup, "function");
    assert.equal(typeof client.groups.createCircle, "function");
    assert.equal(typeof client.groups.proposeRecall, "function");
    assert.equal(typeof client.groups.openDelegateSelection, "function");
    assert.equal(typeof client.riskpool.contribute, "function");
    assert.equal(typeof client.riskpool.disbursePayout, "function");
    assert.equal(typeof client.riskpool.distributeSurplus, "function");
    assert.equal("disburseClaim" in client.riskpool, false);
    assert.equal("rebateSurplus" in client.riskpool, false);
    assert.equal(typeof client.authDelg.setEndowmentPolicy, "function");

    const rental = createRentalRecipe(client, {
      namespace: "fashion-guild",
      lessor: "asset-owner",
    });

    await rental.submitDamageTriage({
      respondent: "renter-1",
      claimedAmountCents: 114,
      evidenceDigests: [digestA, digestB, digestC],
    });
    assert.equal(calls[0].url, "https://node.muabase.org/api/claims/action/submitTriageCase");
    assert.equal(calls[0].body.namespace, "fashion-guild");
    assert.equal(calls[0].body.cap_amount.value, 11400);
    assert.equal(calls[0].body.evidence_digests.length, 3);
    assert.equal(calls[0].body.required_approvals, 2);

    await client.netting.executeBilateralNetting({ invoice1Id: 30, invoice2Id: 40 });
    assert.equal(calls[1].url, "https://node.muabase.org/api/netting/action/executeBilateralNetting");
    assert.deepEqual(calls[1].body, { invoice_1_id: 30, invoice_2_id: 40 });

    await client.claims.voteTriageCase({
      caseId: 12,
      approve: true,
      approvedAmount: { value: 50000 },
    });
    assert.equal(calls[2].url, "https://node.muabase.org/api/claims/action/voteTriageCase");
    assert.deepEqual(calls[2].body, {
      case_id: 12,
      approve: true,
      approved_amount: { value: 50000 },
    });

    await client.stagedTx.proposeEvidenceAttestation({
      namespace: "halal-trace",
      subjectDigest: digestA,
      requiredDomain: "food-auditor",
      witnessQuorum: 2,
      conflictSet: ["distributor"],
    });
    assert.equal(calls[3].url, "https://node.muabase.org/api/staged-tx/action/proposeEvidenceAttestation");
    assert.equal(calls[3].body.namespace, "halal-trace");
    assert.equal(calls[3].body.witness_quorum, 2);

    await client.evals.createRankingRound({
      namespace: "research-grants",
      candidateDigests: [digestA, digestB],
      requiredDomain: "grant-reviewer",
    });
    assert.equal(calls[4].url, "https://node.muabase.org/api/evals/action/createRankingRound");
    assert.deepEqual(calls[4].body.candidate_digests, [digestA, digestB]);

    await client.evals.recordPairwiseVote({
      roundId: 1,
      winnerDigest: digestA,
      loserDigest: digestB,
    });
    assert.equal(calls[5].url, "https://node.muabase.org/api/evals/action/recordPairwiseVote");
    assert.equal(calls[5].body.winner_digest, digestA);

    await client.yields.claimYieldReward({ positionId: 42 });
    assert.equal(calls[6].url, "https://node.muabase.org/api/yields/action/claimYieldReward");
    assert.deepEqual(calls[6].body, { position_id: 42, claimer: "alice" });

    // Lease and Payrails normalize to consistent snake_case wire params across all recipes
    const dining = createDiningRecipe(client, {
      namespace: "dining-guild",
      hostAccount: "chef-omar",
    });
    const booking = await dining.bookSupperClub({
      clubId: 5,
      seats: 1,
      pricePerSeatCents: 101,
      preConditionEvidenceHash: digestA,
      rail: "stripe_connect",
    });
    assert.equal(
      booking.splits.hostTakeHomeCents +
        booking.splits.riskPoolReserveCents +
        booking.splits.platformFeeCents,
      101,
    );
    assert.equal(calls[7].url, "https://node.muabase.org/api/lease/action/createLease");
    assert.equal(calls[7].body.token_id, 5);
    assert.equal(calls[7].body.gross_payment.value, 10100);
    assert.equal(calls[8].url, "https://node.muabase.org/api/payrails/action/generateSplitIntent");
    assert.equal(calls[8].body.gross_amount_cents, 101);
    assert.equal(calls[8].body.lender_account, "chef-omar");

    await client.authDelg.setEndowmentPolicy({
      principalAccount: "waqf-corpus",
      yieldDestination: "waqf-yield",
      locked: true,
    });
    assert.equal(calls[9].url, "https://node.muabase.org/api/auth-delg/action/setEndowmentPolicy");
    assert.equal(calls[9].body.locked, true);

    const locale = await client.branding.getTerminologyLocale();
    assert.equal(locale, "muamalat");

    await client.waqf.configurePeriodPolicy({
      endowmentId: 1,
      periodCapBps: 200,
      maxPeriodYieldBps: 500,
      trancheCategory: "grants",
      trancheSinkAccount: "charity",
      auditorBadgeDomain: "cpa-auditor",
      allowAuditorCoAttest: true,
      autoReleaseOnAuditorAttest: false,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/waqf/action/configurePeriodPolicy");
    assert.equal(calls.at(-1).body.period_cap_bps, 200);
    assert.equal(calls.at(-1).body.tranche_sink_account, "charity");

    await client.waqf.proposeYieldAttestation({
      endowmentId: 1,
      periodId: "2026-Q4",
      statementHash: digestA,
      grossYield: 300_000,
      custodyExpenses: 20_000,
      netYield: 280_000,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/waqf/action/proposeYieldAttestation");
    assert.equal(calls.at(-1).body.net_yield, 280_000);
    assert.equal(calls.at(-1).body.auto_release_tranche, true);

    await client.waqf.attestYieldAsAuditor(1);
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/waqf/action/attestYieldAsAuditor");
    assert.equal(calls.at(-1).body.domain_badge, "cpa-auditor");

    await client.waqf.releasePeriodTranche({
      endowmentId: 1,
      periodId: "2026-Q4",
      amount: 100_000,
      evidenceHash: digestA,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/waqf/action/releasePeriodTranche");
    assert.equal(calls.at(-1).body.amount, 100_000);

    await assert.rejects(
      () =>
        client.waqf.proposeYieldAttestation({
          endowmentId: 1,
          periodId: "2026-Q4",
          statementHash: digestA,
          grossYield: 300_000,
          custodyExpenses: 10_000,
          netYield: 280_000,
        }),
      /Yield Conservation Violation/,
    );

    await client.payrails.createBountyPayoutSplit({
      attestationId: 1,
      namespace: "waqf",
      bountyId: 7,
      railType: "evm_safe",
      recipientVault: "0x71c9a2e4b8f013579bdf02468ace13579bdf0246",
      payoutAmountCents: 250_000,
      deliverableDigest: digestA,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/payrails/action/createBountyPayoutSplit");
    assert.equal(calls.at(-1).body.payout_amount_cents, 250_000);

    await client.riskpool.contribute({ poolId: 1, amount: { value: 10000 }, from: "alice" });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/riskpool/action/contribute");
    assert.deepEqual(calls.at(-1).body, { pool_id: 1, amount: { value: 10000 }, from: "alice" });

    await client.riskpool.disbursePayout({
      claimId: 9,
      poolId: 1,
      recipient: "bob",
      amount: { value: 5000 },
      evidenceHash: digestA,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/riskpool/action/disbursePayout");
    assert.deepEqual(calls.at(-1).body, {
      claim_id: 9,
      pool_id: 1,
      recipient: "bob",
      amount: { value: 5000 },
      evidence_hash: digestA,
    });

    await client.riskpool.distributeSurplus({ poolId: 1, epochId: 3 });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/riskpool/action/distributeSurplus");
    assert.deepEqual(calls.at(-1).body, { pool_id: 1, epoch_id: 3 });

    const dining = createDiningRecipe(client, { namespace: "dining-guild" });
    await dining.createTastemakerGroup({
      name: "Tokyo Omakase Club",
      curatorDomainBadge: "sommelier_l3",
      charterHash: digestA,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/groups/action/createGroup");
    assert.deepEqual(calls.at(-1).body, {
      account: null,
      parent_group_id: null,
      label: "Tokyo Omakase Club",
      charter_hash: digestA,
      required_domain: "sommelier_l3",
      min_trust_score: 8000,
      ends_at: null,
    });

    await client.groups.createCircle({
      namespace: "dining-guild",
      label: "Tasting Roundtable #1",
      mandateHash: digestB,
    });
    assert.equal(calls.at(-1).url, "https://node.muabase.org/api/groups/action/createCircle");
    assert.equal(calls.at(-1).body.min_size, 3);
    assert.equal(calls.at(-1).body.max_size, 7);
    assert.equal(calls.at(-1).body.lifecycle, 0);

    await assert.rejects(
      () =>
        client.groups.createCircle({
          namespace: "dining-guild",
          label: "Invalid Circle",
          mandateHash: digestB,
          minSize: 8,
          maxSize: 4,
        }),
      /Circle bounds Violation/,
    );

    // Recipes compose strictly over canonical service namespaces so client-side guards run in one place
    await assert.rejects(
      () =>
        rental.registerAsset({
          tokenId: 1042,
          legalWrapperHash: digestA,
          tangibleRatioBps: 5000,
        }),
      /Bay' al-Dayn/,
    );
    const forecasting = createForecastingRecipe(client, { namespace: "irfan-markets" });
    await assert.rejects(
      () =>
        forecasting.proposeResolution({
          evidenceHash: "plaintext-not-sha256",
        }),
      /64-hex-char|SHA-256|hex/i,
    );
    await assert.rejects(
      () =>
        client.evals.recordPairwiseVote({
          roundId: 1,
          winnerDigest: digestA,
          loserDigest: digestA,
        }),
      /distinct/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GIVEN buildSingleEntryReceiptProof WHEN verified by SDK and tools/verify-merkle-proof.mjs THEN both pass and reject tampering", async () => {
  const { buildSingleEntryReceiptProof, verifySingleEntryReceiptProof } = await import("../dist/merkle.js");
  const { verifyAnchoredProof } = await import("../../../tools/verify-merkle-proof.mjs");

  const bundle = await buildSingleEntryReceiptProof({
    keyUtf8: "receipt/waqf/donation/42",
    receiptPayload: { mode: "ZAKAT_TAMLIK_100", principalCents: 100_000, protocolFeeDeduction: 0 },
  });

  const sdkCheck = await verifySingleEntryReceiptProof(bundle);
  assert.equal(sdkCheck.valid, true);

  const cliCheck = verifyAnchoredProof(bundle);
  assert.equal(cliCheck.valid, true);

  const tampered = structuredClone(bundle);
  tampered.valueHex = tampered.valueHex.replace(/^.{2}/, "ff");
  assert.equal((await verifySingleEntryReceiptProof(tampered)).valid, false);
  assert.equal(verifyAnchoredProof(tampered).valid, false);
});
