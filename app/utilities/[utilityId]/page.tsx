"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui/components";
import { UtilityFrontend } from "@/components/utilities/UtilityFrontend";
import { UtilityModule, utilityCatalog } from "@/utils";

export default function UtilityPage() {
    const router = useRouter();
    const params = useParams<{ utilityId: string }>();
    const manifest = useMemo(
        () =>
            utilityCatalog.find(
                (utility) => utility.id === decodeURIComponent(params.utilityId),
            ) as Extract<UtilityModule, { type: "applet" | "component" }> | undefined,
        [params.utilityId],
    );

    if (!manifest) {
        return (
            <main className="mx-auto max-w-3xl px-4 py-8">
                <Card className="p-6">
                    <p className="font-medium">Utility not found</p>
                    <Button
                        className="mt-4"
                        variant="ghost"
                        onClick={() => router.back()}
                        leftIcon={<ArrowLeft size={14} />}
                    >
                        Back to utilities
                    </Button>
                </Card>
            </main>
        );
    }

    const title = manifest.title ?? manifest.id;
    const handleUse = (label: string, detail: string) => {
        const key = "schoolm8:recent-utility-uses";
        const existing = JSON.parse(window.localStorage.getItem(key) ?? "[]") as Array<{
            id: string;
            utilityId: string;
            label: string;
            detail: string;
            timestamp: number;
        }>;
        window.localStorage.setItem(
            key,
            JSON.stringify(
                [
                    {
                        id: `${manifest.id}-${Date.now()}`,
                        utilityId: manifest.id,
                        label,
                        detail,
                        timestamp: Date.now(),
                    },
                    ...existing,
                ].slice(0, 8),
            ),
        );
    };
    const isGraphing =
        manifest.frontend !== undefined &&
        typeof manifest.frontend !== "string" &&
        ["graphing", "graphing-calculator"].includes(manifest.frontend.renderer);
    return (
        <main
            className={`mx-auto max-w-none text-(--color-text-primary) ${isGraphing ? "" : "space-y-6 px-4 py-6 sm:px-6"}`}
        >
            <header
                className={`sticky top-0 z-10 flex items-center gap-3 border-b border-(--color-border) bg-(--color-background)/95 py-3 backdrop-blur ${isGraphing ? "px-4" : "-mx-4 px-4 sm:-mx-6 sm:px-6"}`}
            >
                <Link
                    href="/utilities"
                    className="inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm text-(--color-text-secondary) hover:bg-(--color-muted) hover:text-(--color-text-primary)"
                >
                    <ArrowLeft size={16} />
                    Back
                </Link>
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{title}</p>
                    <p className="truncate text-xs text-(--color-text-secondary)">
                        {manifest.description}
                    </p>
                </div>
            </header>
            <section className={isGraphing ? "" : "min-h-[calc(100vh-7rem)]"}>
                <UtilityFrontend manifest={manifest} onUse={handleUse} />
            </section>
        </main>
    );
}
