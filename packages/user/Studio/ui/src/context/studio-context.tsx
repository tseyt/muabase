import React, {
    createContext,
    useContext,
    useMemo,
    useState,
    useCallback,
    useEffect,
} from "react";
import {
    computeCommercialSplitCents,
    createMuabaseClient,
    MUABASE_SERVICES,
    MuabaseClient,
} from "@shared/headless-sdk/src";
import type {
    MuabaseTransportMode,
    TerminologyLocale,
} from "@shared/headless-sdk/src/types";

import {
    INITIAL_TABLE_ROWS,
    STUDIO_ACCOUNTS,
    STUDIO_TABLES,
    StudioAccountProfile,
    formatTerm,
} from "../lib/studio-data";

export interface StudioEventLog {
    id: string;
    timestamp: string;
    service: string;
    action: string;
    account: string;
    latencyMs: number;
    status: "success" | "reverted";
    mode: "live" | "sandbox";
    summary: string;
    payload: Record<string, any>;
}

export type StudioConnectionStatus = "checking" | "live" | "sandbox";

interface StudioContextValue {
    endpoint: string;
    setEndpoint: (url: string) => void;
    transport: MuabaseTransportMode;
    setTransport: (mode: MuabaseTransportMode) => void;
    connectionStatus: StudioConnectionStatus;
    latencyMs: number | null;
    checkConnection: () => Promise<void>;
    locale: TerminologyLocale;
    setLocale: (locale: TerminologyLocale) => void;
    toggleLocale: () => void;
    activeAccount: StudioAccountProfile;
    setActiveAccountByName: (name: string) => void;
    client: MuabaseClient;
    tables: Record<string, Record<string, any>[]>;
    events: StudioEventLog[];
    eventStreamPaused: boolean;
    setEventStreamPaused: (paused: boolean) => void;
    clearEvents: () => void;
    term: (canonicalKey: string) => string;
    executeStudioAction: (
        service: string,
        action: string,
        payload: Record<string, any>,
    ) => Promise<{ ok: boolean; message: string; mode: "live" | "sandbox"; result?: any }>;
    executeGraphqlQuery: (
        service: string,
        query: string,
        variables?: Record<string, any>,
    ) => Promise<{
        ok: boolean;
        mode: "live" | "sandbox";
        elapsedMs: number;
        data?: any;
        error?: string;
    }>;
    resetStudioState: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

function makeEventId(): string {
    return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function computeSha256Hex(input: string): Promise<string> {
    if (typeof window !== "undefined" && window.crypto?.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(input);
        const digest = await window.crypto.subtle.digest("SHA-256", data);
        const hex = Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
        return `0x${hex}`;
    }
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    const base = Math.abs(h).toString(16).padStart(8, "0");
    return `0x${base.repeat(8)}`;
}

const INITIAL_EVENTS: StudioEventLog[] = [
    {
        id: "evt-init-3",
        timestamp: "Just now",
        service: "ext-vault",
        action: "generateSplitIntent",
        account: "asset-owner",
        latencyMs: 0.16,
        status: "success",
        mode: "sandbox",
        summary:
            "0-Key split routed: 93% ($167.40) owner, 4% ($7.20) mutual_shield, 3% ($5.40) SaaS",
        payload: {
            leaseId: 101,
            railType: "stripe_connect",
            grossAmountCents: 18000,
        },
    },
    {
        id: "evt-init-2",
        timestamp: "1m ago",
        service: "staged-tx",
        action: "recordAttestation",
        account: "alice",
        latencyMs: 0.19,
        status: "success",
        mode: "sandbox",
        summary:
            "Dual-witness Bayyinah digest verified (quorum: 2, score: 9400 bps)",
        payload: {
            service: "evals",
            entityId: 3001,
            witnessQuorum: 2,
        },
    },
    {
        id: "evt-init-1",
        timestamp: "3m ago",
        service: "tokens",
        action: "configureAssetPool",
        account: "custodian",
        latencyMs: 0.21,
        status: "success",
        mode: "sandbox",
        summary:
            "AssetPool #1042 registered with tangibleRatioBps = 10000 (>= 5100 floor)",
        payload: {
            tokenId: 1042,
            tangibleRatioBps: 10000,
            charitySinkAccount: "waqf-sadaqah",
        },
    },
];

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [endpoint, setEndpoint] = useState<string>(
        typeof window !== "undefined" ? window.location.origin : "http://localhost:8080",
    );
    const [transport, setTransport] = useState<MuabaseTransportMode>("gateway");
    const [connectionStatus, setConnectionStatus] =
        useState<StudioConnectionStatus>("checking");
    const [latencyMs, setLatencyMs] = useState<number | null>(null);
    const [locale, setLocale] = useState<TerminologyLocale>("institutional");
    const [accountName, setAccountName] = useState<string>("alice");
    const [tables, setTables] =
        useState<Record<string, Record<string, any>[]>>(INITIAL_TABLE_ROWS);
    const [events, setEvents] = useState<StudioEventLog[]>(INITIAL_EVENTS);
    const [eventStreamPaused, setEventStreamPaused] = useState<boolean>(false);

    const activeAccount = useMemo(
        () =>
            STUDIO_ACCOUNTS.find((a) => a.account === accountName) ??
            STUDIO_ACCOUNTS[0],
        [accountName],
    );

    const client = useMemo(() => {
        try {
            return createMuabaseClient({
                endpoint,
                locale,
                account: activeAccount.account,
                transport,
            });
        } catch {
            return createMuabaseClient({
                endpoint: "http://localhost:8080",
                locale,
                account: activeAccount.account,
                transport: "gateway",
            });
        }
    }, [endpoint, locale, activeAccount.account, transport]);

    const pushEvent = useCallback(
        (evt: StudioEventLog) => {
            if (!eventStreamPaused) {
                setEvents((prev) => [evt, ...prev].slice(0, 200));
            }
        },
        [eventStreamPaused],
    );

    const checkConnection = useCallback(async () => {
        setConnectionStatus("checking");
        const t0 = performance.now();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        try {
            const clean = endpoint.replace(/\/$/, "");
            const res = await fetch(`${clean}/common/thisservice`, {
                method: "GET",
                signal: controller.signal,
            });
            const rtt = Number(Math.max(0.1, performance.now() - t0).toFixed(2));
            if (res.ok) {
                setConnectionStatus("live");
                setLatencyMs(rtt);
            } else {
                setConnectionStatus("sandbox");
                setLatencyMs(null);
            }
        } catch {
            setConnectionStatus("sandbox");
            setLatencyMs(null);
        } finally {
            clearTimeout(timer);
        }
    }, [endpoint]);

    useEffect(() => {
        void checkConnection();
    }, [checkConnection]);

    const toggleLocale = useCallback(() => {
        setLocale((prev) =>
            prev === "institutional" ? "muamalat" : "institutional",
        );
    }, []);

    const term = useCallback(
        (canonicalKey: string) => formatTerm(canonicalKey, locale),
        [locale],
    );

    const clearEvents = useCallback(() => {
        setEvents([]);
    }, []);

    const executeStudioAction = useCallback(
        async (
            service: string,
            action: string,
            payload: Record<string, any>,
        ): Promise<{
            ok: boolean;
            message: string;
            mode: "live" | "sandbox";
            result?: any;
        }> => {
            const t0 = performance.now();

            // Hardcoded commercial invariant validation
            if (service === "tokens" && action === "configureAssetPool") {
                const cfg = payload.config ?? payload;
                const ratio = Number(cfg.tangibleRatioBps ?? 10000);
                if (ratio < 5100) {
                    const revertEvent: StudioEventLog = {
                        id: makeEventId(),
                        timestamp: new Date().toLocaleTimeString(),
                        service,
                        action,
                        account: activeAccount.account,
                        latencyMs: 0.08,
                        status: "reverted",
                        mode: connectionStatus === "live" ? "live" : "sandbox",
                        summary: `Reverted: Bay' al-Dayn Violation — tangibleRatioBps (${ratio}) < 5100 bps minimum floor`,
                        payload,
                    };
                    pushEvent(revertEvent);
                    return {
                        ok: false,
                        mode: revertEvent.mode,
                        message: `Bay' al-Dayn Violation: tangibleRatioBps (${ratio}) must be >= 5100 (51.00% tangible asset floor).`,
                    };
                }
            }

            if (
                service === "staged-tx" &&
                (action === "recordAttestation" ||
                    action === "proposeRemittanceAttestation")
            ) {
                const hash = String(
                    payload.evidenceHash ?? payload.recipientCommitmentHash ?? "",
                );
                if (!/^(?:0x)?[0-9a-fA-F]{64}$/.test(hash)) {
                    const revertEvent: StudioEventLog = {
                        id: makeEventId(),
                        timestamp: new Date().toLocaleTimeString(),
                        service,
                        action,
                        account: activeAccount.account,
                        latencyMs: 0.07,
                        status: "reverted",
                        mode: connectionStatus === "live" ? "live" : "sandbox",
                        summary:
                            "Reverted: Invalid Ricardian SHA-256 digest (must be 64 hex chars)",
                        payload,
                    };
                    pushEvent(revertEvent);
                    return {
                        ok: false,
                        mode: revertEvent.mode,
                        message:
                            "Invalid Evidence Digest: hash must be a 32-byte SHA-256 hex string (64 hex chars, optional 0x prefix).",
                    };
                }
                if (Number(payload.witnessQuorum ?? 2) < 2) {
                    const revertEvent: StudioEventLog = {
                        id: makeEventId(),
                        timestamp: new Date().toLocaleTimeString(),
                        service,
                        action,
                        account: activeAccount.account,
                        latencyMs: 0.09,
                        status: "reverted",
                        mode: connectionStatus === "live" ? "live" : "sandbox",
                        summary:
                            "REVERTED: Dual-Witness Gate Invariant (witnessQuorum < 2)",
                        payload,
                    };
                    pushEvent(revertEvent);
                    return {
                        ok: false,
                        mode: revertEvent.mode,
                        message:
                            "Dual-Witness Gate Invariant: witnessQuorum must be >= 2.",
                    };
                }
            }

            if (
                service === MUABASE_SERVICES.EXTERNAL_VAULT &&
                action === "createZakatRemittanceSplit"
            ) {
                if (Number(payload.protocolFeeDeduction ?? 0) !== 0) {
                    const revertEvent: StudioEventLog = {
                        id: makeEventId(),
                        timestamp: new Date().toLocaleTimeString(),
                        service,
                        action,
                        account: activeAccount.account,
                        latencyMs: 0.06,
                        status: "reverted",
                        mode: connectionStatus === "live" ? "live" : "sandbox",
                        summary:
                            "REVERTED: Tamlik Violation — protocolFeeDeduction MUST be 0 for ZAKAT_TAMLIK_100",
                        payload,
                    };
                    pushEvent(revertEvent);
                    return {
                        ok: false,
                        mode: revertEvent.mode,
                        message:
                            "Tamlik Violation: protocolFeeDeduction MUST be 0 for ZAKAT_TAMLIK_100 (100% principal delivery).",
                    };
                }
            }

            // Try live psinode RPC call first, marking sandbox fallback explicitly when offline
            let mode: "live" | "sandbox" = "live";
            let rpcResult: any = undefined;
            try {
                rpcResult = await client.transact(service, action, payload);
            } catch {
                mode = "sandbox";
            }

            const elapsed = Number(
                Math.max(0.05, performance.now() - t0).toFixed(2),
            );

            let summary = `${mode === "sandbox" ? "[Sandbox] " : ""}Executed ${service}::${action}`;

            setTables((prev) => {
                const next = { ...prev };

                if (service === "tokens" && action === "configureAssetPool") {
                    const cfg = payload.config ?? payload;
                    const newRow = {
                        tokenId: Number(
                            cfg.tokenId || Math.floor(1000 + Math.random() * 8000),
                        ),
                        title: String(
                            cfg.title || `RWA Asset Pool #${cfg.tokenId || 1099}`,
                        ),
                        tangibleRatioBps: Number(cfg.tangibleRatioBps ?? 10000),
                        minTrustScore: Number(cfg.minTrustScore ?? 7000),
                        priorityWindowSec: Number(cfg.priorityWindowSec ?? 86400),
                        maxHolders: Number(cfg.maxHolders ?? 99),
                        custodianAccount: String(cfg.custodianAccount || "custodian"),
                        charitySinkAccount: String(
                            cfg.charitySinkAccount || "waqf-sadaqah",
                        ),
                        legalWrapperHash: String(
                            cfg.legalWrapperHash || "0x" + "a1b2c3d4".repeat(8),
                        ),
                    };
                    next.AssetPoolTable = [newRow, ...(prev.AssetPoolTable || [])];
                    summary = `Configured AssetPool #${newRow.tokenId} (${(newRow.tangibleRatioBps / 100).toFixed(1)}% tangible backing)`;
                } else if (service === "lease" && action === "createLease") {
                    const grossVal =
                        typeof payload.grossPayment === "object"
                            ? Number(payload.grossPayment.value ?? 1800000)
                            : Number(payload.grossPayment ?? 1800000);
                    const newLeaseId =
                        Math.max(
                            100,
                            ...(prev.UsufructLeaseTable || []).map((r) =>
                                Number(r.leaseId || 100),
                            ),
                        ) + 1;
                    const newRow = {
                        leaseId: newLeaseId,
                        lessor: String(payload.lessor || "asset-owner"),
                        lessee: activeAccount.account,
                        tokenId: Number(payload.tokenId || 1042),
                        durationSec: Number(payload.durationSec || 345600),
                        grossPayment: grossVal,
                        status: "Active",
                        isProgressiveBuyout: Boolean(payload.isProgressiveBuyout),
                        charitySinkAccount: String(
                            payload.charitySinkAccount || "waqf-sadaqah",
                        ),
                        preConditionEvidenceHash: String(
                            payload.preConditionEvidenceHash ||
                                "0x" + "c4f1e2d3".repeat(8),
                        ),
                    };
                    next.UsufructLeaseTable = [
                        newRow,
                        ...(prev.UsufructLeaseTable || []),
                    ];
                    summary = `Created Lease #${newLeaseId} ($${(grossVal / 10000).toFixed(2)}) with 93%/4%/3% split`;
                } else if (
                    service === "lease" &&
                    action === "confirmCleanReturn"
                ) {
                    const targetId = Number(payload.leaseId);
                    next.UsufructLeaseTable = (prev.UsufructLeaseTable || []).map(
                        (r) =>
                            Number(r.leaseId) === targetId
                                ? { ...r, status: "ReturnedClean" }
                                : r,
                    );
                    summary = `Confirmed clean return for Lease #${targetId} with post-condition digest`;
                } else if (
                    service === "lease" &&
                    action === "settleCancellation"
                ) {
                    const targetId = Number(payload.leaseId);
                    const penaltyVal =
                        typeof payload.punitivePenalty === "object"
                            ? Number(payload.punitivePenalty.value ?? 0)
                            : Number(payload.punitivePenalty ?? 0);
                    next.UsufructLeaseTable = (prev.UsufructLeaseTable || []).map(
                        (r) =>
                            Number(r.leaseId) === targetId
                                ? { ...r, status: "Completed" }
                                : r,
                    );
                    summary = `Settled Lease #${targetId}: 100% of punitive surcharge ($${(penaltyVal / 10000).toFixed(2)}) routed to ${payload.charitySinkAccount || "waqf-sadaqah"}`;
                } else if (
                    service === "staged-tx" &&
                    (action === "recordAttestation" ||
                        action === "proposeRemittanceAttestation")
                ) {
                    const nextId =
                        Math.max(
                            500,
                            ...(prev.EvidenceAttestationTable || []).map((r) =>
                                Number(r.attestationId || 500),
                            ),
                        ) + 1;
                    const newRow = {
                        attestationId: nextId,
                        service: String(payload.service || "staged-tx"),
                        entityId: Number(payload.entityId || nextId),
                        attester: String(payload.attester || activeAccount.account),
                        witnessQuorum: Number(payload.witnessQuorum || 2),
                        ratingBps: Number(payload.metadata?.ratingBps ?? 10000),
                        evidenceHash: String(
                            payload.evidenceHash ?? payload.recipientCommitmentHash,
                        ),
                        verified: true,
                    };
                    next.EvidenceAttestationTable = [
                        newRow,
                        ...(prev.EvidenceAttestationTable || []),
                    ];
                    summary =
                        action === "proposeRemittanceAttestation"
                            ? `Zero-PII Asnaf attestation #${nextId} (${payload.corridorJurisdiction || "TR"} / ${payload.asnafCategory || "FUQARA"})`
                            : `Attestation #${nextId} recorded with ${newRow.witnessQuorum}-witness Bayyinah gate`;
                } else if (
                    service === MUABASE_SERVICES.EVALUATIONS &&
                    action === "recordPairwiseVote"
                ) {
                    const winnerId = Number(payload.winnerId);
                    const loserId = Number(payload.loserId);
                    const updated = (prev.CondorcetRankingTable || []).map((r) => {
                        if (Number(r.entityId) === winnerId) {
                            return { ...r, pairwiseWins: Number(r.pairwiseWins) + 1 };
                        }
                        if (Number(r.entityId) === loserId) {
                            return {
                                ...r,
                                pairwiseLosses: Number(r.pairwiseLosses) + 1,
                            };
                        }
                        return r;
                    });
                    updated.sort(
                        (a, b) =>
                            Number(b.pairwiseWins) -
                            Number(b.pairwiseLosses) -
                            (Number(a.pairwiseWins) - Number(a.pairwiseLosses)),
                    );
                    next.CondorcetRankingTable = updated.map((r, idx) => ({
                        ...r,
                        schulzeRank: idx + 1,
                    }));
                    summary = `Condorcet pairwise ballot recorded: Entity #${winnerId} > Entity #${loserId}`;
                } else if (
                    service === MUABASE_SERVICES.EXTERNAL_VAULT &&
                    action === "generateSplitIntent"
                ) {
                    const grossCents = Math.max(
                        0,
                        Math.trunc(Number(payload.grossAmountCents || 18000)),
                    );
                    const split = computeCommercialSplitCents(grossCents);
                    const nextId =
                        Math.max(
                            900,
                            ...(prev.SplitIntentTable || []).map((r) =>
                                Number(r.intentId || 900),
                            ),
                        ) + 1;
                    const newRow = {
                        intentId: nextId,
                        leaseId: Number(payload.leaseId || 101),
                        mode: "COMMERCIAL_93_4_3",
                        railType: String(payload.railType || "stripe_connect"),
                        grossAmountCents: grossCents,
                        owner93Cents: split.ownerAmountCents,
                        mutualShield4Cents: split.mutualShieldReserveCents,
                        saasOperator3Cents: split.platformFeeCents,
                        lenderAccount: String(
                            payload.lenderAccount || "asset-owner",
                        ),
                    };
                    next.SplitIntentTable = [
                        newRow,
                        ...(prev.SplitIntentTable || []),
                    ];
                    summary = `Non-custodial split #${nextId} (${newRow.railType}): 93% ($${(split.ownerAmountCents / 100).toFixed(2)}) / 4% ($${(split.mutualShieldReserveCents / 100).toFixed(2)}) / 3% ($${(split.platformFeeCents / 100).toFixed(2)})`;
                } else if (
                    service === MUABASE_SERVICES.EXTERNAL_VAULT &&
                    action === "createZakatRemittanceSplit"
                ) {
                    const principal = Math.max(
                        0,
                        Math.trunc(Number(payload.zakatPrincipalAmount || 100000)),
                    );
                    const tip = Math.max(
                        0,
                        Math.trunc(Number(payload.sadaqahTipAmount || 0)),
                    );
                    const nextId =
                        Math.max(
                            900,
                            ...(prev.SplitIntentTable || []).map((r) =>
                                Number(r.intentId || 900),
                            ),
                        ) + 1;
                    const newRow = {
                        intentId: nextId,
                        leaseId: 0,
                        mode: "ZAKAT_TAMLIK_100",
                        railType: String(payload.railType || "evm_safe"),
                        grossAmountCents: principal,
                        owner93Cents: principal,
                        mutualShield4Cents: tip,
                        saasOperator3Cents: 0,
                        lenderAccount: `corridor-${String(payload.corridorJurisdiction || "TR").toLowerCase()}`,
                    };
                    next.SplitIntentTable = [
                        newRow,
                        ...(prev.SplitIntentTable || []),
                    ];
                    summary = `ZAKAT_TAMLIK_100 #${nextId}: 100% ($${(principal / 100).toFixed(2)}) beneficiary principal, $0 fee, +$${(tip / 100).toFixed(2)} Sadaqah ops tip`;
                } else if (
                    service === MUABASE_SERVICES.CLAIM_COUNCIL &&
                    action === "submitDamageClaim"
                ) {
                    const nextId =
                        Math.max(
                            700,
                            ...(prev.DamageClaimTable || []).map((r) =>
                                Number(r.claimId || 700),
                            ),
                        ) + 1;
                    const claimedVal =
                        typeof payload.claimedAmount === "object"
                            ? Number(payload.claimedAmount.value ?? 500000)
                            : Number(payload.claimedAmount ?? 500000);
                    const newRow = {
                        claimId: nextId,
                        leaseId: Number(payload.leaseId || 101),
                        respondent: String(payload.respondent || "alice"),
                        claimedAmount: claimedVal,
                        votesApprove: 1,
                        votesReject: 0,
                        status: "InTriage",
                        repairQuoteHash: String(
                            payload.repairQuoteHash ||
                                "0x" + "d5e6f7a8".repeat(8),
                        ),
                    };
                    next.DamageClaimTable = [
                        newRow,
                        ...(prev.DamageClaimTable || []),
                    ];
                    summary = `Submitted Damage Claim #${nextId} ($${(claimedVal / 10000).toFixed(2)}) to 3-peer ClaimCouncil`;
                } else if (
                    service === MUABASE_SERVICES.CREDIT_CLEAR &&
                    action === "executeBilateralNetting"
                ) {
                    const nextId =
                        Math.max(
                            800,
                            ...(prev.InvoiceNettingTable || []).map((r) =>
                                Number(r.nettingId || 800),
                            ),
                        ) + 1;
                    const newRow = {
                        nettingId: nextId,
                        invoice1Id: Number(payload.invoice1Id || 501),
                        invoice2Id: Number(payload.invoice2Id || 502),
                        partyA: activeAccount.account,
                        partyB: "asset-owner",
                        clearedAmountUsd4: Number(
                            payload.clearedAmountUsd4 || 28500000,
                        ),
                        status: "ClearedZeroFee",
                    };
                    next.InvoiceNettingTable = [
                        newRow,
                        ...(prev.InvoiceNettingTable || []),
                    ];
                    summary = `Executed zero-fee bilateral netting #${nextId} between Invoice #${newRow.invoice1Id} & #${newRow.invoice2Id}`;
                } else if (
                    service === MUABASE_SERVICES.WAQF_TREASURY &&
                    action === "createEndowment"
                ) {
                    const nextId =
                        Math.max(
                            1,
                            ...(prev.WaqfTreasuryTable || []).map((r) =>
                                Number(r.endowmentId || 1),
                            ),
                        ) + 1;
                    const newRow = {
                        endowmentId: nextId,
                        name: String(payload.name || `Community Waqf #${nextId}`),
                        stewardAccount: activeAccount.account,
                        principalCents: Number(payload.principalCents || 10000000),
                        availableYieldCents: 0,
                        boardQuorum: Number(payload.boardQuorum || 2),
                        shurutCapBps: Number(payload.shurutCapBps || 1500),
                    };
                    next.WaqfTreasuryTable = [
                        newRow,
                        ...(prev.WaqfTreasuryTable || []),
                    ];
                    summary = `Created Waqf Endowment #${nextId} ($${(newRow.principalCents / 100).toLocaleString()} locked corpus)`;
                }

                return next;
            });

            const newEvt: StudioEventLog = {
                id: makeEventId(),
                timestamp: new Date().toLocaleTimeString(),
                service,
                action,
                account: activeAccount.account,
                latencyMs: elapsed,
                status: "success",
                mode,
                summary,
                payload,
            };
            pushEvent(newEvt);

            return { ok: true, mode, message: summary, result: rpcResult };
        },
        [activeAccount.account, client, connectionStatus, pushEvent],
    );

    const executeGraphqlQuery = useCallback(
        async (
            service: string,
            query: string,
            variables?: Record<string, any>,
        ) => {
            const t0 = performance.now();
            try {
                const data = await client.query(service, query, variables);
                const elapsedMs = Number(
                    Math.max(0.05, performance.now() - t0).toFixed(2),
                );
                return { ok: true, mode: "live" as const, elapsedMs, data };
            } catch {
                const matchingTables = STUDIO_TABLES.filter(
                    (t) => t.service === service,
                );
                const data: Record<string, any> = {};
                for (const t of matchingTables) {
                    const fieldName =
                        t.tableName.charAt(0).toLowerCase() +
                        t.tableName.slice(1);
                    data[fieldName] = tables[t.id] || [];
                }
                const elapsedMs = Number(
                    Math.max(0.08, performance.now() - t0).toFixed(2),
                );
                return { ok: true, mode: "sandbox" as const, elapsedMs, data };
            }
        },
        [client, tables],
    );

    const resetStudioState = useCallback(() => {
        setTables(INITIAL_TABLE_ROWS);
        setEvents(INITIAL_EVENTS);
    }, []);

    return (
        <StudioContext.Provider
            value={{
                endpoint,
                setEndpoint,
                transport,
                setTransport,
                connectionStatus,
                latencyMs,
                checkConnection,
                locale,
                setLocale,
                toggleLocale,
                activeAccount,
                setActiveAccountByName: setAccountName,
                client,
                tables,
                events,
                eventStreamPaused,
                setEventStreamPaused,
                clearEvents,
                term,
                executeStudioAction,
                executeGraphqlQuery,
                resetStudioState,
            }}
        >
            {children}
        </StudioContext.Provider>
    );
};

export function useStudio() {
    const ctx = useContext(StudioContext);
    if (!ctx) {
        throw new Error("useStudio must be used inside StudioProvider");
    }
    return ctx;
}
