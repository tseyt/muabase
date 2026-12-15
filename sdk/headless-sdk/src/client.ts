import type {
  AnchoredMerkleProof,
  MuabaseConfig,
  MuabaseTransportMode,
  StateProofRequest,
  TerminologyLocale,
} from "./types.js";
import { MUABASE_SERVICES } from "./services.js";
import {
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNonEmptyEvidenceDigests,
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertZakatTamlikSplitInvariant,
  computeCommercialSplitCents,
} from "./guards.js";
import {
  assertValidEndpointUrl,
  createBrandingNamespace,
  resolveServiceActionUrl,
  resolveServiceGraphqlUrl,
  type MuabaseRpcTransport,
} from "./transport.js";
import {
  createClaimsNamespace,
  createCredsNamespace,
  createEvalsNamespace,
  createLeaseNamespace,
  createTakafulNamespace,
  createTokensNamespace,
  createYieldsNamespace,
} from "./modules/commerce.js";
import {
  createEscrowNamespace,
  createExtVaultNamespace,
  createNettingNamespace,
  createStagedTxNamespace,
  createWaqfNamespace,
} from "./modules/institutional.js";
import {
  createCoopDomain,
  createDiningDomain,
  createForecastingDomain,
  createGuildDomain,
} from "./modules/domains.js";

export {
  MUABASE_SERVICES,
  assertDistinctCandidateDigests,
  assertNamespace,
  assertNonEmptyEvidenceDigests,
  assertPositiveInteger,
  assertValidCorridorJurisdiction,
  assertValidSha256Commitment,
  assertZakatTamlikSplitInvariant,
  computeCommercialSplitCents,
};

export type { MuabaseRpcTransport };

export class MuabaseClient implements MuabaseRpcTransport {
  public endpoint: string;
  public locale: TerminologyLocale;
  public account: string;
  public transport: MuabaseTransportMode;

  public branding = createBrandingNamespace(this);
  public tokens = createTokensNamespace(this);
  public lease = createLeaseNamespace(this);
  public stagedTx = createStagedTxNamespace(this);
  public evals = createEvalsNamespace(this);
  public claims = createClaimsNamespace(this);
  public extVault = createExtVaultNamespace(this);
  public netting = createNettingNamespace(this);
  public waqf = createWaqfNamespace(this);
  public escrow = createEscrowNamespace(this);
  public yields = createYieldsNamespace(this);
  public takaful = createTakafulNamespace(this);
  public creds = createCredsNamespace(this);

  public guild = createGuildDomain(this);
  public coop = createCoopDomain(this);
  public forecasting = createForecastingDomain(this);
  public dining = createDiningDomain(this);

  constructor(config: MuabaseConfig) {
    this.endpoint = assertValidEndpointUrl(config.endpoint);
    this.locale = config.locale || "institutional";
    this.account = config.account || "anonymous";
    this.transport = config.transport || "gateway";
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
   * Fetches an anchored `muabase.dwal_merkle.v1` JSON inclusion/non-inclusion proof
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
  public async transact(service: string, method: string, args: Record<string, any>): Promise<any> {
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

    return await res.json();
  }
}

export function createMuabaseClient(config: MuabaseConfig): MuabaseClient {
  return new MuabaseClient(config);
}
