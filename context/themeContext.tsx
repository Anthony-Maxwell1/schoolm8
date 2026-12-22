"use client";

import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import { useThemes, Theme, ClassKey } from "@/lib/themeClasses";
import {
    appearanceThemes,
    AppearanceId,
    ThemeCustomizationPatch,
    ThemeNavigation,
    ThemeTokens,
    WebsiteThemeDefinition,
} from "@/lib/theme/tokens";
import {
    type ComponentStylePatches,
    generateThemeStylesheet,
    resolveComponentStyles,
} from "@/lib/theme/stylePatch";

type ThemeContextType = {
    themes: Record<string, Theme>;
    currentTheme: string;
    appearance: AppearanceId;
    themeDefinition: WebsiteThemeDefinition;
    navigation: ThemeNavigation;
    tokens: ThemeTokens;
    componentPatches: ComponentStylePatches;
    generatedStylesheet: string;

    classes: Record<ClassKey, string>;
    topBar: string;
    extraHtml: string;

    setTheme: (themeKey: string) => void;
    setAppearance: (themeKey: AppearanceId) => void;
    patchAppearance: (patch: ThemeCustomizationPatch) => void;
    resetAppearancePatch: () => void;
    setThemes: (themes: Record<string, Theme>) => void;
};

const THEME_KEY_STORAGE = "app-current-theme";
const APPEARANCE_KEY_STORAGE = "schoolm8:appearance";
const CUSTOMIZATION_STORAGE_PREFIX = "schoolm8:theme-customization:";
const SETTINGS_CHANGE_EVENT = "schoolm8:theme-settings-change";

function subscribeToThemeSettings(onChange: () => void): () => void {
    window.addEventListener("storage", onChange);
    window.addEventListener(SETTINGS_CHANGE_EVENT, onChange);
    return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener(SETTINGS_CHANGE_EVENT, onChange);
    };
}

function readSetting(key: string, fallback: string): string {
    try {
        return localStorage.getItem(key) ?? fallback;
    } catch {
        return fallback;
    }
}

function getCurrentThemeSnapshot(): string {
    return readSetting(THEME_KEY_STORAGE, "basic-minimal");
}

function getAppearanceSnapshot(): AppearanceId {
    const stored = readSetting(APPEARANCE_KEY_STORAGE, "daylight");
    return stored in appearanceThemes ? (stored as AppearanceId) : "daylight";
}

function parseCustomization(value: string): ThemeCustomizationPatch {
    try {
        const parsed = JSON.parse(value) as ThemeCustomizationPatch;
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const { themes, setThemes } = useThemes();
    const currentTheme = useSyncExternalStore(
        subscribeToThemeSettings,
        getCurrentThemeSnapshot,
        () => "basic-minimal",
    );
    const appearance = useSyncExternalStore<AppearanceId>(
        subscribeToThemeSettings,
        getAppearanceSnapshot,
        () => "daylight",
    );
    const customizationValue = useSyncExternalStore(
        subscribeToThemeSettings,
        () => readSetting(`${CUSTOMIZATION_STORAGE_PREFIX}${appearance}`, "{}"),
        () => "{}",
    );
    const customizationPatch = useMemo(
        () => parseCustomization(customizationValue),
        [customizationValue],
    );
    const themeDefinition: WebsiteThemeDefinition = appearanceThemes[appearance];
    const tokens: ThemeTokens = useMemo(
        () => ({ ...themeDefinition.tokens, ...customizationPatch.tokens }),
        [customizationPatch, themeDefinition],
    );
    const navigation: ThemeNavigation = useMemo(
        () => ({ ...themeDefinition.navigation, ...customizationPatch.navigation }),
        [customizationPatch, themeDefinition],
    );
    const componentPatches: ComponentStylePatches = useMemo(() => {
        const base = themeDefinition.componentPatches ?? {};
        const custom = customizationPatch.componentPatches ?? {};
        const merged: ComponentStylePatches = { ...base };
        for (const [componentId, slots] of Object.entries(custom)) {
            merged[componentId] = { ...(merged[componentId] ?? {}), ...slots };
        }
        return merged;
    }, [customizationPatch, themeDefinition]);
    const generatedStylesheet = useMemo(
        () => generateThemeStylesheet(tokens, themeDefinition.colorScheme),
        [tokens, themeDefinition.colorScheme],
    );

    /* ---------------- ACTIVE THEME ---------------- */

    const selectedTheme = themes[currentTheme]
        ? currentTheme
        : (Object.keys(themes)[0] ?? "basic-minimal");
    const activeTheme: Theme = themes[selectedTheme] ?? themes["basic-minimal"];

    /* ---------------- SET THEME ---------------- */

    const setTheme = (themeKey: string) => {
        if (!themes[themeKey]) return;

        try {
            localStorage.setItem(THEME_KEY_STORAGE, themeKey);
        } catch {}
        window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT));
    };

    const setAppearance = (themeKey: AppearanceId) => {
        if (!appearanceThemes[themeKey]) return;
        try {
            localStorage.setItem(APPEARANCE_KEY_STORAGE, themeKey);
        } catch {}
        window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT));
    };

    const patchAppearance = (patch: ThemeCustomizationPatch) => {
        const storageKey = `${CUSTOMIZATION_STORAGE_PREFIX}${appearance}`;
        const previous = parseCustomization(readSetting(storageKey, "{}"));
        const next: ThemeCustomizationPatch = {
            tokens: { ...previous.tokens, ...patch.tokens },
            navigation: { ...previous.navigation, ...patch.navigation },
            componentPatches: { ...previous.componentPatches, ...patch.componentPatches },
        };
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {}
        window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT));
    };

    const resetAppearancePatch = () => {
        const storageKey = `${CUSTOMIZATION_STORAGE_PREFIX}${appearance}`;
        try {
            localStorage.removeItem(storageKey);
        } catch {}
        window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT));
    };

    useEffect(() => {
        const root = document.documentElement;
        root.dataset.appearance = appearance;
        root.dataset.desktopNavigation = navigation.desktop;
        root.dataset.mobileNavigation = navigation.mobile;
        root.style.colorScheme = themeDefinition.colorScheme;
        root.classList.toggle("dark", themeDefinition.colorScheme === "dark");
        for (const [token, value] of Object.entries(tokens) as [string, string][]) {
            root.style.setProperty(token, value);
        }

        let sheetEl = document.getElementById("schoolm8-theme-sheet") as HTMLStyleElement | null;
        if (!sheetEl) {
            sheetEl = document.createElement("style");
            sheetEl.id = "schoolm8-theme-sheet";
            document.head.appendChild(sheetEl);
        }
        sheetEl.textContent = generatedStylesheet;
    }, [appearance, navigation, themeDefinition, tokens, generatedStylesheet]);

    return (
        <ThemeContext.Provider
            value={{
                themes,
                currentTheme: selectedTheme,
                appearance,
                themeDefinition,
                navigation,
                tokens,
                componentPatches,
                generatedStylesheet,

                classes: activeTheme.classes,
                topBar: activeTheme.TopBar || "",
                extraHtml: activeTheme.extraHtml || "",

                setTheme,
                setAppearance,
                patchAppearance,
                resetAppearancePatch,
                setThemes, // full override
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const theme = useContext(ThemeContext);
    if (!theme) throw new Error("useTheme must be used within ThemeProvider");
    return theme;
};

/**
 * Code-first styling hook: define Tailwind classes directly in your React component,
 * automatically register them, and receive theme-patched classes via tailwind-merge.
 */
export function useComponentStyles<TSlots extends Record<string, string>>(
    componentId: string,
    defaultSlots: TSlots,
): TSlots {
    const { componentPatches } = useTheme();
    return useMemo(
        () => resolveComponentStyles(componentId, defaultSlots, componentPatches),
        [componentId, defaultSlots, componentPatches],
    );
}
