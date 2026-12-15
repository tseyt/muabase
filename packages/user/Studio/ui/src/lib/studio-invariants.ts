import {
    assertDistinctCandidateDigests,
    assertNamespace,
    assertNonEmptyEvidenceDigests,
    assertPositiveInteger,
    assertTangibleRatioBps,
    assertValidSha256Commitment,
    assertWitnessQuorum,
    assertZakatTamlikSplitInvariant,
    MUABASE_SERVICES,
} from "@shared/headless-sdk/src";

export interface StudioInvariantViolation {
    summary: string;
    message: string;
}

/**
 * Validates Studio action payloads against canonical @muabase/headless-sdk guards
 * before live or sandbox dispatch.
 */
export function validateStudioActionInvariants(
    service: string,
    action: string,
    payload: Record<string, any>,
): StudioInvariantViolation | null {
    try {
        if (service === MUABASE_SERVICES.TOKENS && action === "configureAssetPool") {
            const cfg = payload.config ?? payload;
            const ratio = Number(cfg.tangibleRatioBps ?? 10000);
            assertTangibleRatioBps(ratio);
        }

        if (
            service === MUABASE_SERVICES.STAGED_TX &&
            (action === "proposeEvidenceAttestation" ||
                action === "proposeRemittanceAttestation")
        ) {
            const field =
                action === "proposeEvidenceAttestation"
                    ? "subjectDigest"
                    : "recipientCommitmentHash";
            if (action === "proposeEvidenceAttestation") {
                assertNamespace(String(payload.namespace ?? ""));
            }
            assertValidSha256Commitment(
                String(
                    payload.subjectDigest ??
                        payload.subject_digest ??
                        payload.recipientCommitmentHash ??
                        "",
                ),
                field,
            );
            assertWitnessQuorum(Number(payload.witnessQuorum ?? payload.witness_quorum ?? 2));
        }

        if (service === MUABASE_SERVICES.CLAIMS && action === "submitTriageCase") {
            assertNamespace(String(payload.namespace ?? ""));
            assertNonEmptyEvidenceDigests(
                payload.evidenceDigests ?? payload.evidence_digests ?? [],
            );
            const cap = payload.capAmount ?? payload.cap_amount;
            const capVal = typeof cap === "object" ? Number(cap?.value) : Number(cap);
            assertPositiveInteger(capVal, "capAmount.value");
            assertWitnessQuorum(
                Number(payload.requiredApprovals ?? payload.required_approvals ?? 2),
            );
        }

        if (service === MUABASE_SERVICES.EVALS && action === "createRankingRound") {
            assertNamespace(String(payload.namespace ?? ""));
            assertDistinctCandidateDigests(
                payload.candidateDigests ?? payload.candidate_digests ?? [],
            );
        }

        if (service === MUABASE_SERVICES.EVALS && action === "recordPairwiseVote") {
            const win = assertValidSha256Commitment(
                String(payload.winnerDigest ?? payload.winner_digest ?? ""),
                "winnerDigest",
            );
            const lose = assertValidSha256Commitment(
                String(payload.loserDigest ?? payload.loser_digest ?? ""),
                "loserDigest",
            );
            if (win === lose) {
                throw new Error("winnerDigest and loserDigest must be distinct");
            }
        }

        if (
            service === MUABASE_SERVICES.EXT_VAULT &&
            action === "createZakatRemittanceSplit"
        ) {
            assertZakatTamlikSplitInvariant({
                attestationId: Number(payload.attestationId ?? 1),
                mode: payload.mode ?? "ZAKAT_TAMLIK_100",
                railType: payload.railType ?? "evm_safe",
                corridorJurisdiction: payload.corridorJurisdiction ?? "TR",
                recipientBridgeVault: payload.recipientBridgeVault ?? "",
                zakatPrincipalAmount: Math.max(
                    1,
                    Math.trunc(Number(payload.zakatPrincipalAmount ?? 100000)),
                ),
                sadaqahTipAmount: Math.max(
                    0,
                    Math.trunc(Number(payload.sadaqahTipAmount ?? 0)),
                ),
                protocolFeeDeduction: Number(payload.protocolFeeDeduction ?? 0),
                recipientCommitmentHash: payload.recipientCommitmentHash ?? "",
            });
        }

        return null;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
            summary: `REVERTED: ${message}`,
            message,
        };
    }
}
