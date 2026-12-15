import type { TerminologyLocale } from "../types.js";
import type { MuabaseRpcTransport } from "../transport.js";
import { MUABASE_SERVICES } from "./slugs.js";

/**
 * Dual-locale presentation engine ("branding").
 * Isolates `"institutional"` vs `"muamalat"` UI labels from canonical protocol identifiers.
 */
export function createBrandingNamespace(rpc: MuabaseRpcTransport) {
  return {
    setNetworkName: async (name: string) => {
      return rpc.transact(MUABASE_SERVICES.BRANDING, "setNetworkName", { name });
    },

    setTerminologyLocale: async (locale: TerminologyLocale) => {
      return rpc.transact(MUABASE_SERVICES.BRANDING, "setTerminologyLocale", { locale });
    },

    getNetworkName: async (): Promise<string> => {
      const data = await rpc.query<{ networkName: string }>(
        MUABASE_SERVICES.BRANDING,
        "{ networkName }",
      );
      return data.networkName;
    },

    getTerminologyLocale: async (): Promise<TerminologyLocale> => {
      const data = await rpc.query<{ terminologyLocale: TerminologyLocale }>(
        MUABASE_SERVICES.BRANDING,
        "{ terminologyLocale }",
      );
      return data.terminologyLocale;
    },

    getTerminologyDictionary: async (): Promise<
      Array<{ key: string; institutional: string; muamalat: string }>
    > => {
      const data = await rpc.query<{
        terminologyDictionary: Array<{
          key: string;
          institutional: string;
          muamalat: string;
        }>;
      }>(MUABASE_SERVICES.BRANDING, "{ terminologyDictionary { key institutional muamalat } }");
      return data.terminologyDictionary;
    },

    translateTerm: async (term: string): Promise<string> => {
      const data = await rpc.query<{ translateTerm: string }>(
        MUABASE_SERVICES.BRANDING,
        "query ($term: String!) { translateTerm(term: $term) }",
        { term },
      );
      return data.translateTerm;
    },
  };
}
