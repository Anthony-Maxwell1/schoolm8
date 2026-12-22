"use client";

import { useEffect, useMemo, useState } from "react";
import {
    Calculator,
    Clock3,
    FlaskConical,
    Grid2X2,
    Languages,
    LineChart,
    Search,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge, Card, Modal, SearchInput } from "@/components/ui/components";
import { UtilityFrontend } from "@/components/utilities/UtilityFrontend";
import { UtilityModule, utilityCatalog } from "@/utils";

type CatalogUtility = Extract<UtilityModule, { type: "applet" | "component" }>;
type UtilityView = {
    id: string;
    manifest: CatalogUtility;
    renderer: string;
    title: string;
    description: string;
    category: string;
    icon: typeof Calculator;
    kind: CatalogUtility["type"];
    tags: string[];
};
type RecentUse = {
    id: string;
    utilityId: string;
    label: string;
    detail: string;
    timestamp: number;
};

const icons: Record<string, typeof Calculator> = {
    calculator: Calculator,
    statistics: FlaskConical,
    graphing: LineChart,
    "graphing-calculator": Grid2X2,
    dictionary: Languages,
};
const RECENT_UTILITIES_KEY = "schoolm8:recent-utilities";
const RECENT_USES_KEY = "schoolm8:recent-utility-uses";

const utilityViews = utilityCatalog
    .filter(
        (utility): utility is CatalogUtility =>
            utility.type === "applet" || utility.type === "component",
    )
    .map((manifest): UtilityView => {
        const renderer =
            typeof manifest.frontend === "string" ? manifest.frontend : manifest.frontend.renderer;
        return {
            id: manifest.id,
            manifest,
            renderer,
            title: manifest.title ?? manifest.id,
            description:
                manifest.description ?? "A modular utility available in your study workspace.",
            category: manifest.category
                ? `${manifest.category[0].toUpperCase()}${manifest.category.slice(1)}`
                : "Other",
            icon: icons[renderer] ?? Calculator,
            kind: manifest.type,
            tags: manifest.tags,
        };
    });

function relativeTime(timestamp: number) {
    const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
    return `${Math.round(seconds / 86400)}d ago`;
}

export default function UtilitiesPage() {
    const router = useRouter();
    const [category, setCategory] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [embedded, setEmbedded] = useState<UtilityView | null>(null);
    const [recentUtilities, setRecentUtilities] = useState<string[]>([]);
    const [recentUses, setRecentUses] = useState<RecentUse[]>([]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                setRecentUtilities(JSON.parse(localStorage.getItem(RECENT_UTILITIES_KEY) ?? "[]"));
                setRecentUses(JSON.parse(localStorage.getItem(RECENT_USES_KEY) ?? "[]"));
            } catch {
                setRecentUtilities([]);
                setRecentUses([]);
            }
        }, 0);
        return () => window.clearTimeout(timer);
    }, []);

    const categories = useMemo(
        () => [...new Set(utilityViews.map((utility) => utility.category))],
        [],
    );
    const visibleUtilities = utilityViews.filter(
        (utility) =>
            utility.category === category &&
            `${utility.title} ${utility.description} ${utility.tags.join(" ")}`
                .toLowerCase()
                .includes(query.toLowerCase()),
    );
    const recent = recentUtilities
        .map((id) => utilityViews.find((utility) => utility.id === id))
        .filter((utility): utility is UtilityView => !!utility);

    const remember = (utility: UtilityView) => {
        const next = [utility.id, ...recentUtilities.filter((id) => id !== utility.id)].slice(0, 8);
        setRecentUtilities(next);
        localStorage.setItem(RECENT_UTILITIES_KEY, JSON.stringify(next));
    };
    const openUtility = (utility: UtilityView, shiftKey = false) => {
        remember(utility);
        if (shiftKey) setEmbedded(utility);
        else router.push(`/utilities/${encodeURIComponent(utility.id)}`);
    };
    const recordUse = (utility: UtilityView, label: string, detail: string) => {
        const next = [
            {
                id: `${utility.id}-${Date.now()}`,
                utilityId: utility.id,
                label,
                detail,
                timestamp: Date.now(),
            },
            ...recentUses,
        ].slice(0, 8);
        setRecentUses(next);
        localStorage.setItem(RECENT_USES_KEY, JSON.stringify(next));
    };

    return (
        <main className="mx-auto max-w-375 space-y-6 px-4 py-6 text-(--color-text-primary) sm:px-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-(--color-text-secondary)">
                        Study
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold">Utilities</h1>
                    <p className="mt-1 max-w-2xl text-sm text-(--color-text-secondary)">
                        Open a plugin utility as a full page, or Shift-click to embed it here.
                    </p>
                </div>
                <div className="w-full sm:w-72">
                    <SearchInput
                        aria-label="Search utilities"
                        placeholder="Search utilities..."
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onClear={() => setQuery("")}
                    />
                </div>
            </header>
            <section className="space-y-4" aria-label="Utility catalogue">
                {category ? (
                    <>
                        <button
                            className="text-sm text-(--color-primary)"
                            onClick={() => setCategory(null)}
                        >
                            ← All categories
                        </button>
                        <h2 className="text-lg font-semibold">{category} utilities</h2>
                        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                            {visibleUtilities.map((utility) => (
                                <UtilityCard
                                    key={utility.id}
                                    utility={utility}
                                    onOpen={openUtility}
                                />
                            ))}
                        </div>
                        {!visibleUtilities.length && (
                            <Card className="p-8 text-center">
                                <Search className="mx-auto" size={22} />
                                <p className="mt-2 text-sm font-medium">No utilities found</p>
                            </Card>
                        )}
                    </>
                ) : (
                    <>
                        <h2 className="text-lg font-semibold">Browse by category</h2>
                        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                            {categories.map((item) => (
                                <button
                                    key={item}
                                    className="text-left"
                                    onClick={() => setCategory(item)}
                                >
                                    <Card variant="hoverable" className="h-full p-5">
                                        <Grid2X2 size={21} className="text-(--color-primary)" />
                                        <h2 className="mt-4 font-semibold">{item}</h2>
                                        <p className="mt-1 text-xs text-(--color-text-secondary)">
                                            {
                                                utilityViews.filter(
                                                    (utility) => utility.category === item,
                                                ).length
                                            }{" "}
                                            utilities
                                        </p>
                                    </Card>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </section>
            <div className="grid gap-5 lg:grid-cols-2">
                <RecentUtilities utilities={recent} onOpen={openUtility} />
                <aside className="space-y-3" aria-label="Recent utility uses">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                        <Clock3 size={16} /> Recent uses
                    </div>
                    <Card className="divide-y divide-(--color-border) p-0">
                        {recentUses.length ? (
                            recentUses.map((use) => (
                                <button
                                    key={use.id}
                                    onClick={() => {
                                        const utility = utilityViews.find(
                                            (item) => item.id === use.utilityId,
                                        );
                                        if (utility) openUtility(utility);
                                    }}
                                    className="w-full p-3 text-left hover:bg-(--color-surface)"
                                >
                                    <p className="text-xs font-medium">{use.label}</p>
                                    <p className="mt-1 text-xs text-(--color-text-secondary)">
                                        {use.detail} · {relativeTime(use.timestamp)}
                                    </p>
                                </button>
                            ))
                        ) : (
                            <p className="p-4 text-xs text-(--color-text-secondary)">
                                Your recent formulas and searches will appear here.
                            </p>
                        )}
                    </Card>
                </aside>
            </div>
            <Modal
                open={!!embedded}
                onClose={() => setEmbedded(null)}
                title={embedded?.title}
                description="Embedded plugin frontend"
                size="lg"
            >
                {embedded && (
                    <UtilityFrontend
                        manifest={embedded.manifest}
                        onUse={(label, detail) => recordUse(embedded, label, detail)}
                    />
                )}
            </Modal>
        </main>
    );
}

function RecentUtilities({
    utilities,
    onOpen,
}: {
    utilities: UtilityView[];
    onOpen: (utility: UtilityView) => void;
}) {
    return (
        <aside className="space-y-3" aria-label="Recent utilities">
            <div className="flex items-center gap-2 text-sm font-semibold">
                <Clock3 size={16} /> Recent utilities
            </div>
            <Card className="p-2">
                {utilities.length ? (
                    utilities.map((utility) => (
                        <button
                            key={utility.id}
                            onClick={() => onOpen(utility)}
                            className="flex w-full items-center gap-3 rounded-lg p-3 text-left text-sm hover:bg-(--color-surface)"
                        >
                            <utility.icon size={16} className="text-(--color-primary)" />
                            <span>{utility.title}</span>
                        </button>
                    ))
                ) : (
                    <p className="p-3 text-xs text-(--color-text-secondary)">
                        Utilities you open will appear here.
                    </p>
                )}
            </Card>
        </aside>
    );
}

function UtilityCard({
    utility,
    onOpen,
}: {
    utility: UtilityView;
    onOpen: (utility: UtilityView, shiftKey?: boolean) => void;
}) {
    return (
        <button
            onClick={(event) => onOpen(utility, event.shiftKey)}
            className="text-left"
            title="Shift-click to embed"
        >
            <Card variant="hoverable" className="h-full p-5">
                <div className="flex items-start justify-between gap-3">
                    <span className="rounded-xl bg-(--color-surface) p-2.5 text-(--color-primary)">
                        <utility.icon size={21} />
                    </span>
                    <Badge>{utility.kind === "component" ? "Component" : "Applet"}</Badge>
                </div>
                <h2 className="mt-4 font-semibold">{utility.title}</h2>
                <p className="mt-1 min-h-10 text-xs leading-relaxed text-(--color-text-secondary)">
                    {utility.description}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                    {utility.tags.map((tag) => (
                        <span
                            key={tag}
                            className="rounded-full bg-(--color-surface) px-2 py-1 text-[10px] text-(--color-text-secondary)"
                        >
                            {tag}
                        </span>
                    ))}
                </div>
            </Card>
        </button>
    );
}
