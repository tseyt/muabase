import {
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
            (action === "recordAttestation" ||
                action === "proposeRemittanceAttestation")
        ) {
            const field =
                action === "recordAttestation"
                    ? "evidenceHash"
                    : "recipientCommitmentHash";
            assertValidSha256Commitment(
                String(payload.evidenceHash ?? payload.recipientCommitmentHash ?? ""),
                field,
            );
            assertWitnessQuorum(Number(payload.witnessQuorum ?? 2));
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
