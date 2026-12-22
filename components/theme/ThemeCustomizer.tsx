"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
    ChevronLeft,
    ChevronRight,
    Compass,
    Monitor,
    Palette,
    RotateCcw,
    Smartphone,
    Sparkles,
} from "lucide-react";
import { useTheme } from "@/context/themeContext";
import { useCss } from "@/lib/css";
import { cn } from "@/lib/utils";
import type { Page } from "@/lib/layoutTypes";
import { builtin, defaultThemes } from "@/lib/themeClasses";
import {
    appearanceThemes,
    type AppearanceId,
    desktopNavigationOptions,
    mobileNavigationOptions,
} from "@/lib/theme/tokens";
import { Badge, Button, Card, Text } from "@/components/ui/components";
import { Navigation } from "@/components/Navigation";
import { Dashboard } from "@/components/Dashboard";

type PreviewDevice = "desktop" | "mobile";

const PREVIEW_DASHBOARD_PAGE: Page = {
    id: "appearance-preview-page",
    label: "Preview Dashboard",
    panels: [],
    tiles: [
        {
            id: "preview-clock",
            registryId: "clock",
            x: 0,
            y: 0,
            w: 6,
            h: 10,
            props: { timezone: "local" },
            specialEffects: ["topBar", "hovereffects", "shadow"],
        },
        {
            id: "preview-timetable",
            registryId: "timetableList",
            x: 6,
            y: 0,
            w: 7,
            h: 10,
            props: {},
            specialEffects: ["topBar", "hovereffects", "shadow"],
        },
        {
            id: "preview-todo",
            registryId: "todo-a",
            x: 13,
            y: 0,
            w: 7,
            h: 10,
            props: {},
            specialEffects: ["topBar", "hovereffects", "shadow"],
        },
    ],
};

const PREVIEW_MOBILE_DASHBOARD_PAGE: Page = {
    id: "appearance-preview-mobile-page",
    label: "Preview Mobile Dashboard",
    panels: [],
    tiles: [
        {
            id: "preview-m-clock",
            registryId: "clock",
            x: 0,
            y: 0,
            w: 20,
            h: 3,
            props: { timezone: "local" },
            specialEffects: ["hovereffects", "shadow"],
        },
        {
            id: "preview-m-timetable",
            registryId: "timetableList",
            x: 0,
            y: 3,
            w: 20,
            h: 3.5,
            props: {},
            specialEffects: ["hovereffects", "shadow"],
        },
        {
            id: "preview-m-todo",
            registryId: "todo-a",
            x: 0,
            y: 6.5,
            w: 20,
            h: 3.5,
            props: {},
            specialEffects: ["hovereffects", "shadow"],
        },
    ],
};

function subscribeToViewport(onChange: () => void) {
    const query = window.matchMedia("(max-width: 767px)");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
}

function getViewportDevice(): PreviewDevice {
    return window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop";
}

function presetLabel(value: string): string {
    return value.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function useContainerWidth(ref: React.RefObject<HTMLDivElement | null>, fallback: number) {
    const [width, setWidth] = useState(fallback);

    useEffect(() => {
        const element = ref.current;
        if (!element) return;

        const update = () => {
            const measured = element.clientWidth;
            if (measured > 0) setWidth(measured);
        };

        update();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(update);
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);

    return width;
}

function ComponentCarousel({
    label,
    activeLabel,
    subtitle,
    items,
    index,
    onChange,
    children,
    className,
}: {
    label: string;
    activeLabel: string;
    subtitle?: string;
    items: { label: string }[];
    index: number;
    onChange: (index: number) => void;
    children: React.ReactNode;
    className?: string;
}) {
    const touchStartX = useRef<number | null>(null);
    const move = (delta: number) => onChange((index + delta + items.length) % items.length);

    return (
        <section
            className={cn("min-w-0", className)}
            aria-label={`${label} carousel`}
            onTouchStart={(event) => {
                touchStartX.current = event.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
                if (touchStartX.current === null || items.length < 2) return;
                const endX = event.changedTouches[0]?.clientX;
                if (typeof endX !== "number") return;
                const delta = endX - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(delta) < 40) return;
                move(delta < 0 ? 1 : -1);
            }}
        >
            {/* Text above the carousel selector */}
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-1">
                <div className="flex items-baseline gap-2 min-w-0">
                    <Text
                        variant="label"
                        className="text-[11px] uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]"
                    >
                        {label}
                    </Text>
                    <span className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                        {activeLabel}
                    </span>
                </div>
                {subtitle && (
                    <Text variant="caption" className="text-[var(--color-text-tertiary)]">
                        {subtitle}
                    </Text>
                )}
            </div>

            {/* Arrows flanking left and right of the component */}
            <div className="flex items-center gap-1.5 sm:gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconOnly
                    className="h-8 w-8 shrink-0 rounded-full bg-[var(--color-surface-raised)]/90 shadow-[var(--shadow-sm)]"
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                    aria-label={`Previous ${label.toLowerCase()}`}
                    disabled={items.length < 2}
                    onClick={() => move(-1)}
                />

                <div className="min-w-0 flex-1">{children}</div>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconOnly
                    className="h-8 w-8 shrink-0 rounded-full bg-[var(--color-surface-raised)]/90 shadow-[var(--shadow-sm)]"
                    leftIcon={<ChevronRight className="h-4 w-4" />}
                    aria-label={`Next ${label.toLowerCase()}`}
                    disabled={items.length < 2}
                    onClick={() => move(1)}
                />
            </div>

            {/* Small dots underneath */}
            <div className="mt-2.5 flex min-h-3 items-center justify-center gap-1.5">
                {items.map((item, dotIndex) => (
                    <button
                        key={`${item.label}-${dotIndex}`}
                        type="button"
                        className={cn(
                            "h-1.5 rounded-full transition-all duration-200",
                            dotIndex === index
                                ? "w-5 bg-[var(--color-primary)]"
                                : "w-1.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-text-tertiary)]",
                        )}
                        aria-label={`Select ${item.label}`}
                        aria-current={dotIndex === index ? "true" : undefined}
                        onClick={() => onChange(dotIndex)}
                    />
                ))}
            </div>
        </section>
    );
}

function ScaledFrame({
    virtualWidth,
    virtualHeight,
    className,
    children,
}: {
    virtualWidth: number;
    virtualHeight: number;
    className?: string;
    children: React.ReactNode;
}) {
    const outerRef = useRef<HTMLDivElement | null>(null);
    const measuredWidth = useContainerWidth(outerRef, virtualWidth);
    const scale = Math.min(1, measuredWidth / virtualWidth);

    return (
        <div
            ref={outerRef}
            className={cn("relative w-full overflow-hidden", className)}
            style={{ height: `${Math.round(virtualHeight * scale)}px` }}
        >
            <div
                style={{
                    width: `${virtualWidth}px`,
                    height: `${virtualHeight}px`,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                }}
            >
                {children}
            </div>
        </div>
    );
}

export default function ThemeCustomizer() {
    const { tileThemes, currentTileTheme, setTileTheme } = useCss();
    const {
        currentTheme: currentDashboardTheme,
        setTheme: setDashboardTheme,
        appearance,
        themeDefinition,
        setAppearance,
        navigation,
        patchAppearance,
        resetAppearancePatch,
    } = useTheme();

    const viewportDevice = useSyncExternalStore<PreviewDevice>(
        subscribeToViewport,
        getViewportDevice,
        (): PreviewDevice => "desktop",
    );
    const [deviceOverride, setDeviceOverride] = useState<PreviewDevice | null>(null);
    const device = deviceOverride ?? viewportDevice;

    const navigationOptions =
        device === "desktop" ? desktopNavigationOptions : mobileNavigationOptions;
    const activeNavigation = device === "desktop" ? navigation.desktop : navigation.mobile;
    const navigationIndex = Math.max(
        0,
        navigationOptions.findIndex((option) => option.value === activeNavigation),
    );

    const dashboardOptions = builtin.filter((key) => key in defaultThemes && key !== "custom");
    const dashboardIndex = Math.max(0, dashboardOptions.indexOf(currentDashboardTheme));

    const tilepackOptions = Object.keys(tileThemes);
    const tilepackIndex = Math.max(0, tilepackOptions.indexOf(currentTileTheme));

    const colorOptions = Object.entries(appearanceThemes) as [
        AppearanceId,
        (typeof appearanceThemes)[AppearanceId],
    ][];
    const colorIndex = Math.max(
        0,
        colorOptions.findIndex(([key]) => key === appearance),
    );

    const changeNavigation = (index: number) => {
        const value = navigationOptions[index].value;
        if (device === "desktop") {
            patchAppearance({ navigation: { desktop: value as typeof navigation.desktop } });
        } else {
            patchAppearance({ navigation: { mobile: value as typeof navigation.mobile } });
        }
    };

    const navigationItems = navigationOptions.map((option) => ({ label: option.label }));
    const dashboardItems = dashboardOptions.map((key) => ({ label: presetLabel(key) }));
    const tilepackItems = tilepackOptions.map((key) => ({
        label: key === "default" ? "Default" : presetLabel(key),
    }));
    const colorItems = colorOptions.map(([, theme]) => ({ label: theme.label }));

    const isMobilePreview = device === "mobile";
    const siteVirtualWidth = isMobilePreview ? 390 : 1120;
    const siteVirtualHeight = isMobilePreview ? 800 : 660;

    return (
        <main className="min-h-screen bg-[var(--color-surface)] px-4 py-6 text-[var(--color-text-primary)] sm:px-8 sm:py-10">
            <div className="mx-auto max-w-6xl space-y-6">
                {/* Header */}
                <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                    <div>
                        <Text variant="label" className="text-[var(--color-text-tertiary)]">
                            Settings
                        </Text>
                        <h1 className="mt-1 font-sans text-3xl font-semibold tracking-tight">
                            Appearance
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] p-1">
                            <Button
                                type="button"
                                size="sm"
                                variant={device === "desktop" ? "secondary" : "ghost"}
                                leftIcon={<Monitor className="h-4 w-4" />}
                                aria-pressed={device === "desktop"}
                                onClick={() => setDeviceOverride("desktop")}
                            >
                                Desktop
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={device === "mobile" ? "secondary" : "ghost"}
                                leftIcon={<Smartphone className="h-4 w-4" />}
                                aria-pressed={device === "mobile"}
                                onClick={() => setDeviceOverride("mobile")}
                            >
                                Mobile
                            </Button>
                        </div>

                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={resetAppearancePatch}
                        >
                            Reset layout
                        </Button>
                    </div>
                </header>

                {/* Central Rendered Site Stage */}
                <div
                    data-theme-preview
                    aria-label="Interactive appearance preview"
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)]/60 p-3 shadow-[var(--shadow-md)] sm:p-5"
                >
                    {/* Navigation Carousel controlling the real Navigation component inside the rendered page */}
                    <ComponentCarousel
                        label={isMobilePreview ? "Mobile navigation" : "Desktop navigation"}
                        activeLabel={navigationOptions[navigationIndex].label}
                        subtitle={
                            isMobilePreview
                                ? "Tap the menu icon inside the preview to test drawer motion"
                                : "Positions the live sidebar or bar around the site"
                        }
                        items={navigationItems}
                        index={navigationIndex}
                        onChange={changeNavigation}
                    >
                        <div
                            className={cn(
                                "mx-auto overflow-hidden rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] shadow-[var(--shadow-xl)]",
                                isMobilePreview ? "max-w-[390px]" : "w-full",
                            )}
                        >
                            {/* Browser / Device chrome bar */}
                            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2">
                                <div className="flex items-center gap-1.5">
                                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                                </div>
                                <span className="rounded-md bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-text-tertiary)]">
                                    schoolm8 · {themeDefinition.label}
                                </span>
                                <Badge variant="primary" pill>
                                    {themeDefinition.colorScheme}
                                </Badge>
                            </div>

                            {/* Actual Rendered Site: Navigation + Main Content */}
                            <ScaledFrame
                                virtualWidth={siteVirtualWidth}
                                virtualHeight={siteVirtualHeight}
                            >
                                <Navigation
                                    preview={{
                                        device,
                                        desktopLayout: navigation.desktop,
                                        mobileLayout: navigation.mobile,
                                        initialOpen: false,
                                    }}
                                >
                                    <div className="flex h-full flex-col gap-5 bg-[var(--color-surface)] p-5 text-[var(--color-text-primary)]">
                                        {/* Color scheme carousel on the main content component */}
                                        <ComponentCarousel
                                            label="Color scheme"
                                            activeLabel={themeDefinition.label}
                                            subtitle={themeDefinition.description}
                                            items={colorItems}
                                            index={colorIndex}
                                            onChange={(next) =>
                                                setAppearance(colorOptions[next][0])
                                            }
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-3 shadow-[var(--shadow-sm)]">
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className="h-8 w-8 rounded-lg border border-[var(--color-border)] shadow-inner"
                                                        style={{
                                                            background: `linear-gradient(135deg, ${themeDefinition.tokens["--color-primary"]}, ${themeDefinition.tokens["--color-accent"]})`,
                                                        }}
                                                    />
                                                    <div>
                                                        <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                                                            {themeDefinition.label}
                                                        </div>
                                                        <div className="text-xs text-[var(--color-text-secondary)]">
                                                            {themeDefinition.description}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    {(
                                                        [
                                                            "--color-primary",
                                                            "--color-secondary",
                                                            "--color-accent",
                                                            "--color-surface",
                                                            "--color-surface-raised",
                                                        ] as const
                                                    ).map((token) => (
                                                        <span
                                                            key={token}
                                                            title={token}
                                                            className="h-5 w-5 rounded-full border border-[var(--color-border-strong)]"
                                                            style={{
                                                                backgroundColor:
                                                                    themeDefinition.tokens[token],
                                                            }}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        </ComponentCarousel>

                                        {/* Dashboard style carousel wrapping the actual Dashboard + 3 real tiles */}
                                        <ComponentCarousel
                                            label="Dashboard style"
                                            activeLabel={
                                                dashboardItems[dashboardIndex]?.label ??
                                                "Basic Minimal"
                                            }
                                            subtitle="Frames & chrome around dashboard widgets"
                                            items={dashboardItems}
                                            index={dashboardIndex}
                                            onChange={(next) =>
                                                setDashboardTheme(dashboardOptions[next])
                                            }
                                        >
                                            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] shadow-[var(--shadow-sm)]">
                                                <div
                                                    className={cn(
                                                        "w-full",
                                                        isMobilePreview ? "h-[360px]" : "h-[280px]",
                                                    )}
                                                >
                                                    <Dashboard
                                                        editable={false}
                                                        previewPage={
                                                            isMobilePreview
                                                                ? PREVIEW_MOBILE_DASHBOARD_PAGE
                                                                : PREVIEW_DASHBOARD_PAGE
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </ComponentCarousel>

                                        {/* Tilepack carousel controlling the 3 tiles inside the rendered Dashboard */}
                                        <ComponentCarousel
                                            label="Tile pack"
                                            activeLabel={
                                                tilepackItems[tilepackIndex]?.label ?? "Default"
                                            }
                                            subtitle="Applies across Timetable, To-Do, and Clock tiles above"
                                            items={tilepackItems}
                                            index={tilepackIndex}
                                            onChange={(next) => setTileTheme(tilepackOptions[next])}
                                        >
                                            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-2.5 text-xs text-[var(--color-text-secondary)]">
                                                <span>
                                                    Previewing <strong>3 live tiles</strong> (Clock,
                                                    Timetable, To-Do)
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    {tilepackOptions.map((pack, idx) => (
                                                        <button
                                                            key={pack}
                                                            type="button"
                                                            onClick={() => setTileTheme(pack)}
                                                            className={cn(
                                                                "rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                                                                idx === tilepackIndex
                                                                    ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                                                                    : "bg-[var(--color-muted)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
                                                            )}
                                                        >
                                                            {presetLabel(pack)}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </ComponentCarousel>
                                    </div>
                                </Navigation>
                            </ScaledFrame>
                        </div>
                    </ComponentCarousel>
                </div>

                {/* Bottom Panel: Navigation Settings + Community Styles */}
                <Card className="p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <Palette className="h-4 w-4 text-[var(--color-primary)]" />
                                <Text variant="h5">Navigation & Community Styles</Text>
                            </div>
                            <Text variant="bodySm" className="text-[var(--color-text-secondary)]">
                                Configure sidebar links and icons, or browse community-created
                                themes and tilepacks.
                            </Text>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link href="/settings/navigation">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="md"
                                    leftIcon={<Compass className="h-4 w-4" />}
                                >
                                    Navigation settings
                                </Button>
                            </Link>
                            <Link href="/themes">
                                <Button
                                    type="button"
                                    variant="primary"
                                    size="md"
                                    leftIcon={<Sparkles className="h-4 w-4" />}
                                >
                                    Community styles
                                </Button>
                            </Link>
                        </div>
                    </div>
                </Card>
            </div>
        </main>
    );
}
