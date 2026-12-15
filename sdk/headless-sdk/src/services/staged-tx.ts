import type {
  AttestationReceipt,
  AttestBeneficiaryCommitmentInput,
  AttestEvidenceInput,
  PersonalRemittanceAttestation,
  ProposeEvidenceAttestationInput,
  ProposeRemittanceAttestationInput,
  VerifyEvidenceQuorumInput,
} from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import {
  assertNamespace,
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertWitnessQuorum,
} from "../guards.js";
import { MUABASE_SERVICES } from "./slugs.js";

export function createStagedTxNamespace(rpc: MuabaseRpcTransport) {
  return {
    /**
     * Propose a tenant-isolated, domain-agnostic 2-witness Bayyinah evidence attestation.
     * Wasm Service: "staged-tx", Action: "proposeEvidenceAttestation"
     */
    proposeEvidenceAttestation: async (
      input: ProposeEvidenceAttestationInput,
    ): Promise<{ attestationId: number }> => {
      const namespace = assertNamespace(input.namespace);
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      const schemaHash = input.schemaHash
        ? assertValidSha256Commitment(input.schemaHash, "schemaHash")
        : null;
      const witnessQuorum = assertWitnessQuorum(input.witnessQuorum ?? 2);

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeEvidenceAttestation", {
        namespace,
        subject_digest: subjectDigest,
        schema_hash: schemaHash,
        required_domain: input.requiredDomain ?? null,
        min_trust_score: input.minTrustScore ?? 8000,
        min_precision_score: input.minPrecisionScore ?? 8000,
        witness_quorum: witnessQuorum,
        conflict_set: input.conflictSet ?? [],
      });
    },

    /**
     * Co-sign a tenant-isolated EvidenceAttestation as an independent witness outside conflictSet.
     * Wasm Service: "staged-tx", Action: "attestEvidence"
     */
    attestEvidence: async (input: AttestEvidenceInput) => {
      const attestationId = assertPositiveInteger(input.attestationId, "attestationId");
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "attestEvidence", {
        attestation_id: attestationId,
        subject_digest: subjectDigest,
        domain_badge: input.domainBadge,
      });
    },

    /**
     * Verify that an EvidenceAttestation belongs to expectedNamespace, matches subjectDigest,
     * and has satisfied witnessQuorum >= 2.
     * Wasm Service: "staged-tx", Action: "verifyEvidenceQuorum"
     */
    verifyEvidenceQuorum: async (input: VerifyEvidenceQuorumInput): Promise<boolean> => {
      const attestationId = assertPositiveInteger(input.attestationId, "attestationId");
      const expectedNamespace = assertNamespace(input.expectedNamespace);
      const subjectDigest = assertValidSha256Commitment(input.subjectDigest, "subjectDigest");
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "verifyEvidenceQuorum", {
        attestation_id: attestationId,
        expected_namespace: expectedNamespace,
        subject_digest: subjectDigest,
      });
    },

    /**
     * Fetch the immutable pull-based AttestationReceipt once quorum is satisfied.
     * Wasm Service: "staged-tx", Action: "getAttestationReceipt"
     */
    getAttestationReceipt: async (attestationId: number): Promise<AttestationReceipt | null> => {
      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "getAttestationReceipt", {
        attestation_id: assertPositiveInteger(attestationId, "attestationId"),
      });
    },

    /**
     * Propose a zero-PII `PersonalRemittanceAttestation` Ricardian record (OFAC GL 6 / Non-Commercial P2P).
     * Wasm Service: `"staged-tx"`, Action: `"proposeRemittanceAttestation"`
     */
    proposeRemittanceAttestation: async (
      input: ProposeRemittanceAttestationInput,
    ): Promise<{ attestationId: number }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const nonCommercialPersonalDeclarationHash = assertValidSha256Commitment(
        input.nonCommercialPersonalDeclarationHash,
        "nonCommercialPersonalDeclarationHash",
      );
      const corridorJurisdiction = assertValidCorridorJurisdiction(input.corridorJurisdiction);
      const witnessQuorum = assertWitnessQuorum(input.witnessQuorum ?? 2);

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "proposeRemittanceAttestation", {
        recipient_commitment_hash: recipientCommitmentHash,
        corridor_jurisdiction: corridorJurisdiction,
        non_commercial_personal_declaration_hash: nonCommercialPersonalDeclarationHash,
        asnaf_category: input.asnafCategory ?? null,
        witness_quorum: witnessQuorum,
      });
    },

    /**
     * Co-sign a zero-PII beneficiary commitment as an independent witness holding an active
     * soulbound `domain_badge` (`"humanitarian-verifier"`) and `trust_score >= 8000`.
     * Wasm Service: `"staged-tx"`, Action: `"attestBeneficiaryCommitment"`
     */
    attestBeneficiaryCommitment: async (
      input: AttestBeneficiaryCommitmentInput,
    ): Promise<{ attestationId: number; quorumSatisfied?: boolean }> => {
      const recipientCommitmentHash = assertValidSha256Commitment(
        input.recipientCommitmentHash,
        "recipientCommitmentHash",
      );
      const domainBadge = input.domainBadge ?? "humanitarian-verifier";

      return rpc.transact(MUABASE_SERVICES.STAGED_TX, "attestBeneficiaryCommitment", {
        attestation_id: input.attestationId,
        recipient_commitment_hash: recipientCommitmentHash,
        domain_badge: domainBadge,
      });
    },

    /**
     * Query a single `PersonalRemittanceAttestation` quorum state record via GraphQL.
     * Wasm Query Service: `"staged-tx"` (`RemittanceAttestationTable`)
     */
    getRemittanceAttestation: async (
      attestationId: number,
    ): Promise<PersonalRemittanceAttestation | null> => {
      const data = await rpc.query<{
        remittanceAttestation: PersonalRemittanceAttestation | null;
      }>(
        MUABASE_SERVICES.STAGED_TX,
        `query GetRemittanceAttestation($attestationId: Int!) {
          remittanceAttestation(attestationId: $attestationId) {
            attestationId
            proposer
            recipientCommitmentHash
            corridorJurisdiction
            nonCommercialPersonalDeclarationHash
            asnafCategory
            witnessQuorum
            requiredDomain
            verifiedWitnesses
            quorumSatisfied
            createdAt
          }
        }`,
        { attestationId },
      );
      return data.remittanceAttestation ?? null;
    },
  };
}
