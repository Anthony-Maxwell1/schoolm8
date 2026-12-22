"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import {
    dataRecord,
    type DataDestination,
    type DataRecord,
    type DataTransfer,
} from "@/lib/data/types";

const RECORDS_KEY = "schoolm8:data-records";
const TRANSFERS_KEY = "schoolm8:data-transfers";
const MAX_RECORDS = 100;

type DataBusContextValue = {
    records: DataRecord[];
    publish: (record: Omit<DataRecord, "id" | "createdAt">) => DataRecord;
    search: (query?: string, types?: string[]) => DataRecord[];
    transfer: (destination: DataDestination, record: DataRecord) => DataTransfer;
};

const DataBusContext = createContext<DataBusContextValue | null>(null);

function readRecords() {
    if (typeof window === "undefined") return [];
    try {
        return JSON.parse(localStorage.getItem(RECORDS_KEY) ?? "[]") as DataRecord[];
    } catch {
        return [];
    }
}

export function DataBusProvider({ children }: { children: ReactNode }) {
    const [records, setRecords] = useState<DataRecord[]>([]);

    useEffect(() => {
        const timer = window.setTimeout(() => setRecords(readRecords()), 0);
        return () => window.clearTimeout(timer);
    }, []);

    const publish = useCallback((input: Omit<DataRecord, "id" | "createdAt">) => {
        const record = dataRecord.parse({
            ...input,
            id: crypto.randomUUID(),
            createdAt: Date.now(),
        });
        setRecords((current) => {
            const next = [
                record,
                ...current.filter(
                    (item) => item.title !== record.title || item.source !== record.source,
                ),
            ].slice(0, MAX_RECORDS);
            localStorage.setItem(RECORDS_KEY, JSON.stringify(next));
            return next;
        });
        return record;
    }, []);

    const search = useCallback(
        (query = "", types?: string[]) => {
            const normalized = query.trim().toLowerCase();
            return records.filter((record) => {
                const matchesType = !types?.length || types.includes(record.value.type);
                const haystack =
                    `${record.title} ${record.source} ${record.searchableText ?? ""} ${JSON.stringify(record.value.value)}`.toLowerCase();
                return matchesType && (!normalized || haystack.includes(normalized));
            });
        },
        [records],
    );

    const transfer = useCallback((destination: DataDestination, record: DataRecord) => {
        const transferRecord: DataTransfer = { destination, record, transferredAt: Date.now() };
        const current = JSON.parse(localStorage.getItem(TRANSFERS_KEY) ?? "[]") as DataTransfer[];
        localStorage.setItem(
            TRANSFERS_KEY,
            JSON.stringify([transferRecord, ...current].slice(0, MAX_RECORDS)),
        );
        return transferRecord;
    }, []);

    const value = useMemo(
        () => ({ records, publish, search, transfer }),
        [records, publish, search, transfer],
    );
    return <DataBusContext.Provider value={value}>{children}</DataBusContext.Provider>;
}

export function useDataBus() {
    const context = useContext(DataBusContext);
    if (!context) throw new Error("useDataBus must be used within DataBusProvider");
    return context;
}
