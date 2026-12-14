import test from "node:test";
import assert from "node:assert/strict";
import {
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
    () => client.resolveGraphqlUrl("ext-vault"),
    /muabase\.localhost:8080/,
  );
  assert.throws(
    () => client.resolveActionUrl("ext-vault", "generateSplitIntent"),
    /muabase\.localhost:8080/,
  );

  const localHostClient = createMuabaseClient({
    endpoint: "http://muabase.localhost:8080",
    transport: "subdomain",
  });
  assert.equal(
    localHostClient.resolveGraphqlUrl("ext-vault"),
    "http://ext-vault.muabase.localhost:8080/graphql",
  );
  assert.equal(
    localHostClient.resolveActionUrl("ext-vault", "generateSplitIntent"),
    "http://ext-vault.muabase.localhost:8080/action/generateSplitIntent",
  );
});

test("GIVEN guards and computeSha256Hex WHEN invoked THEN enforce tangible floor, witness quorum, and 32-byte digests", async () => {
  assert.equal(assertTangibleRatioBps(5100), 5100);
  assert.throws(() => assertTangibleRatioBps(5099), /Bay' al-Dayn/);
  assert.equal(assertWitnessQuorum(2), 2);
  assert.throws(() => assertWitnessQuorum(1), /Bayyinah/);

  const digest = await computeSha256Hex("muabase-receipt-1");
  assert.match(digest, /^0x[0-9a-f]{64}$/);
  assert.equal(await computeSha256Hex("muabase-receipt-1", false), digest.slice(2));
});

test("GIVEN domain helper actions WHEN invoked THEN canonical Wasm slugs, integer amounts, and cent-conserving splits are emitted", async () => {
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

    await client.guild.claims.submitEvidence({
      leaseId: "9",
      claimedAmountUsd: 1.14,
      preConditionEvidenceHash: "0x" + "a".repeat(64),
      postConditionEvidenceHash: "0x" + "b".repeat(64),
      repairQuoteHash: "0x" + "c".repeat(64),
    });
    assert.equal(calls[0].url, "https://node.muabase.org/api/claims/action/submitDamageClaim");
    assert.equal(calls[0].body.claimed_amount.value, 11400);

    await client.guild.credit.netInvoices("10", "20");
    assert.equal(calls[1].url, "https://node.muabase.org/api/netting/action/executeBilateralNetting");
    assert.equal(calls[1].body.invoice_1_id, 10);

    await client.netting.executeBilateralNetting({ invoice1Id: 30, invoice2Id: 40 });
    assert.equal(calls[2].url, "https://node.muabase.org/api/netting/action/executeBilateralNetting");
    assert.deepEqual(calls[2].body, { invoice_1_id: 30, invoice_2_id: 40 });

    await client.claims.voteDamageClaim({
      claimId: 12,
      approve: true,
      approvedPayout: { value: 50000 },
    });
    assert.equal(calls[3].url, "https://node.muabase.org/api/claims/action/voteDamageClaim");
    assert.deepEqual(calls[3].body, {
      claim_id: 12,
      approve: true,
      approved_payout: { value: 50000 },
    });

    const booking = await client.dining.supperClubs.book({
      clubId: 5,
      seats: 1,
      pricePerSeatCents: 101,
    });
    assert.equal(
      booking.splits.hostTakeHomeCents +
        booking.splits.mutualShieldReserveCents +
        booking.splits.platformFeeCents,
      101,
    );

    const locale = await client.branding.getTerminologyLocale();
    assert.equal(locale, "muamalat");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
