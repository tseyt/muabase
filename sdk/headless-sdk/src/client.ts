import type {
  AnchoredMerkleProof,
  MuabaseConfig,
  MuabaseTransportMode,
  StateProofRequest,
  TerminologyLocale,
} from "./types.js";
import {
  BPS_DENOMINATOR,
  DEFAULT_RISK_POOL_FEE_BPS,
  DEFAULT_SAAS_FEE_BPS,
  MAX_GOVERNED_SAAS_FEE_BPS,
  assertCompartmentKind,
  assertCustodyMode,
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNoSilentDefaults,
  assertNonEmptyEvidenceDigests,
  assertPositiveInteger,
  assertRecoveryKind,
  assertSettlementTrack,
  assertTangibleRatioBps,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertWitnessQuorum,
  assertZakatTamlikSplitInvariant,
  centsToQuantity,
  computeCommercialSplitCents,
  computeGovernedCommercialSplitCents,
  computeYieldSmoothingBand,
  computeZakatTamlikSplit,
  evaluateSolvencyStatus,
} from "./guards.js";
import { translateTerm } from "./i18n.js";
import {
  assertValidEndpointUrl,
  resolveServiceActionUrl,
  resolveServiceGraphqlUrl,
  type MuabaseRpcTransport,
} from "./transport.js";
import {
  MUABASE_SERVICES,
  createAuthDelgNamespace,
  createClaimsNamespace,
  createCredsNamespace,
  createCustodyNamespace,
  createEscrowNamespace,
  createEvalsNamespace,
  createGroupsNamespace,
  createLeaseNamespace,
  createNettingNamespace,
  createPayrailsNamespace,
  createRiskPoolNamespace,
  createStagedTxNamespace,
  createTokensNamespace,
  createWaqfNamespace,
  createYieldsNamespace,
} from "./services/index.js";

export {
  MUABASE_SERVICES,
  BPS_DENOMINATOR,
  DEFAULT_RISK_POOL_FEE_BPS,
  DEFAULT_SAAS_FEE_BPS,
  MAX_GOVERNED_SAAS_FEE_BPS,
  assertCompartmentKind,
  assertCustodyMode,
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNoSilentDefaults,
  assertNonEmptyEvidenceDigests,
  assertPositiveInteger,
  assertRecoveryKind,
  assertSettlementTrack,
  assertTangibleRatioBps,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertWitnessQuorum,
  assertZakatTamlikSplitInvariant,
  centsToQuantity,
  computeCommercialSplitCents,
  computeGovernedCommercialSplitCents,
  computeYieldSmoothingBand,
  computeZakatTamlikSplit,
  evaluateSolvencyStatus,
};

export type { MuabaseRpcTransport };

/**
 * Zero-middleware Muabase client aligned 1:1 with Muabase's canonical Wasm services.
 * Replaces on-chain `branding` terminology with client-side 30-key `i18n` + segregated `custody`.
 */
export class MuabaseClient implements MuabaseRpcTransport {
  public endpoint: string;
  public locale: TerminologyLocale;
  public account: string;
  public transport: MuabaseTransportMode;

  public tokens = createTokensNamespace(this);
  public lease = createLeaseNamespace(this);
  public stagedTx = createStagedTxNamespace(this);
  public evals = createEvalsNamespace(this);
  public claims = createClaimsNamespace(this);
  public riskpool = createRiskPoolNamespace(this);
  public payrails = createPayrailsNamespace(this);
  public netting = createNettingNamespace(this);
  public yields = createYieldsNamespace(this);
  public authDelg = createAuthDelgNamespace(this);
  public creds = createCredsNamespace(this);
  public waqf = createWaqfNamespace(this);
  public escrow = createEscrowNamespace(this);
  public custody = createCustodyNamespace(this);
  public groups = createGroupsNamespace(this);

  constructor(config: MuabaseConfig) {
    this.endpoint = assertValidEndpointUrl(config.endpoint);
    this.locale = config.locale || "institutional";
    this.account = config.account || "anonymous";
    this.transport = config.transport || "gateway";
  }

  /**
   * Resolves a canonical protocol concept across `"institutional"` and `"muamalat"` locales client-side.
   */
  public translateTerm(query: string, locale: TerminologyLocale = this.locale): string {
    return translateTerm(query, locale);
  }

  /**
   * Resolves a service GraphQL URL using either native psinode virtual-hosted subdomains
   * (`https://<service>.<host>/graphql`) or gateway path routing (`<endpoint>/api/<service>/graphql`).
   */
  public resolveGraphqlUrl(service: string): string {
    return resolveServiceGraphqlUrl(this.endpoint, this.transport, service);
  }

  public resolveActionUrl(service: string, method: string): string {
    return resolveServiceActionUrl(this.endpoint, this.transport, service, method);
  }

  /**
   * Raw GraphQL query runner directly against psinode
   */
  public async query<T = any>(
    service: string,
    queryStr: string,
    variables?: Record<string, any>,
  ): Promise<T> {
    const url = this.resolveGraphqlUrl(service);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: queryStr, variables }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `Muabase Query Failed [${res.status} ${res.statusText}] (${url}): ${body || "empty response"}`,
      );
    }

    const json = await res.json();
    if (json.errors && json.errors.length > 0) {
      const messages = json.errors.map((e: any) => e.message).join("; ");
      throw new Error(`GraphQL Error: ${messages}`);
    }
    return json.data;
  }

  /**
   * Fetches an anchored `veritrie.state_proof.v1` JSON inclusion/non-inclusion proof
   * directly from psinode's native `POST /native/proof/state` endpoint.
   */
  public async fetchStateProof(request: StateProofRequest): Promise<AnchoredMerkleProof> {
    if (!request.keyHex && request.keyUtf8 === undefined) {
      throw new Error("StateProofRequest requires either keyHex or keyUtf8");
    }
    const res = await fetch(`${this.endpoint}/native/proof/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ db: "service", ...request }),
    });
    if (!res.ok) {
      throw new Error(`Muabase State Proof Failed [${res.status}]: ${await res.text()}`);
    }
    return (await res.json()) as AnchoredMerkleProof;
  }

  /**
   * Action submission via configured gateway proxy or native psinode subdomain routing
   */
  public async transact<T = any>(
    service: string,
    method: string,
    args: Record<string, any>,
  ): Promise<T> {
    const url = this.resolveActionUrl(service, method);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.account && this.account !== "anonymous") {
      headers["X-Psibase-Account"] = this.account;
    }
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
    });

    if (!res.ok) {
      const raw = await res.text().catch(() => "");
      let detail = raw || res.statusText;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.error === "string") {
          detail = parsed.code ? `${parsed.code}: ${parsed.error}` : parsed.error;
        }
      } catch {
        // non-JSON revert response
      }
      throw new Error(
        `Transaction Execution Reverted [${res.status}] (${service}::${method}): ${detail}`,
      );
    }

    return (await res.json()) as T;
  }
}

export function createMuabaseClient(config: MuabaseConfig): MuabaseClient {
  return new MuabaseClient(config);
}
