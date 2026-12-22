"use client";

import React, {
    ComponentType,
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

export type NavigationItem = {
    id: string;
    label: string;
    href: string;
    icon?: string;
    children?: NavigationItem[];
    visible: boolean;
    collapsible?: boolean;
    collapsed?: boolean;
};

type NavigationContextValue = {
    items: NavigationItem[];
    setItems: React.Dispatch<React.SetStateAction<NavigationItem[]>>;
    sidebarCollapsed: boolean;
    setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
    ICON_MAP: Record<string, ComponentType<{ className?: string }>>;
    DEFAULT_ITEMS: NavigationItem[];
    sidebarHideable: boolean;
    setSidebarHideable: React.Dispatch<React.SetStateAction<boolean>>;
};

const NavigationContext = createContext<NavigationContextValue | undefined>(undefined);

type NavigationProviderProps = {
    children: React.ReactNode;
    defaultSidebarCollapsed?: boolean;
    defaultSidebarHideable?: boolean;
};

const DEFAULT_ITEMS: NavigationItem[] = [
    {
        id: "dashboard",
        label: "Dashboard",
        href: "/dashboard",
        icon: "LayoutGrid",
        visible: true,
        collapsible: true,
        children: [
            {
                id: "editor",
                label: "Editor",
                href: "/dashboard/editor",
                icon: "Edit",
                visible: true,
            },
        ],
    },
    {
        id: "schedule",
        label: "Schedule",
        href: "/schedule",
        icon: "CalendarClock",
        visible: true,
        collapsible: true,
        children: [
            {
                id: "timetable",
                label: "Timetable",
                href: "/timetable",
                icon: "Clock",
                visible: true,
            },
        ],
    },
    {
        id: "knowledge",
        label: "Knowledge",
        href: "/knowledge",
        icon: "Book",
        visible: true,
        collapsible: true,
        children: [
            {
                id: "notes",
                label: "Quick notes",
                href: "/notes",
                icon: "StickyNote",
                visible: true,
            },
        ],
    },
    {
        id: "classes",
        label: "Classes",
        href: "/classes",
        icon: "School",
        visible: true,
        collapsible: true,
        children: [
            { id: "lms", label: "LMS", href: "/lms", icon: "BookOpen", visible: true },
            {
                id: "tasks",
                label: "Tasks",
                href: "/tasks",
                icon: "List",
                visible: true,
            },
        ],
    },
    {
        id: "workspaces",
        label: "Workspaces",
        href: "/workspaces",
        icon: "Folder",
        visible: true,
    },
    {
        id: "study",
        label: "Study",
        href: "/study",
        icon: "BookOpenCheck",
        visible: true,
        collapsible: true,
        children: [
            {
                id: "utilities",
                label: "Utilities",
                href: "/utilities",
                icon: "Calculator",
                visible: true,
            },
        ],
    },
    {
        id: "settings",
        label: "Settings",
        href: "/settings",
        icon: "Settings",
        visible: true,
        collapsible: true,
        children: [
            {
                id: "integrations",
                label: "Integrations",
                href: "/settings/integrations",
                icon: "Link",
                visible: true,
            },
            {
                id: "ai-settings",
                label: "AI & Keys",
                href: "/settings/ai",
                icon: "Sparkles",
                visible: true,
            },
            {
                id: "appearance",
                label: "Themes & Styles",
                href: "/settings/appearance",
                icon: "Brush",
                visible: true,
            },
            {
                id: "dashboard",
                label: "Dashboard",
                href: "/settings/dashboard",
                icon: "LayoutGrid",
                visible: true,
            },
            {
                id: "advanced",
                label: "Advanced",
                href: "/settings/advanced",
                icon: "SlidersHorizontal",
                visible: true,
            },
            {
                id: "account",
                label: "Account",
                href: "/settings/account",
                icon: "User",
                visible: true,
            },
            {
                id: "tasks",
                label: "Tasks/Jobs",
                href: "/settings/tasks",
                icon: "List",
                visible: true,
            },
        ],
    },
];

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
    Home: require("lucide-react").Home,
    LayoutGrid: require("lucide-react").LayoutGrid,
    Clock: require("lucide-react").Clock,
    BookOpen: require("lucide-react").BookOpen,
    GraduationCap: require("lucide-react").GraduationCap,
    FileText: require("lucide-react").FileText,
    StickyNote: require("lucide-react").StickyNote,
    Settings: require("lucide-react").Settings,
    Edit: require("lucide-react").Pencil,
    Link: require("lucide-react").Link,
    Brush: require("lucide-react").Brush,
    SlidersHorizontal: require("lucide-react").SlidersHorizontal,
    User: require("lucide-react").User,
    List: require("lucide-react").ListChecks,
    Sparkles: require("lucide-react").Sparkles,
    Bot: require("lucide-react").Bot,
    CalendarClock: require("lucide-react").CalendarClock,
    BookOpenCheck: require("lucide-react").BookOpenCheck,
    KeyRound: require("lucide-react").KeyRound,
    Book: require("lucide-react").Book,
    School: require("lucide-react").School,
    Calculator: require("lucide-react").Calculator,
    Folder: require("lucide-react").Folder,
};

const ITEMS_STORAGE_KEY = "navigationItems:v2";
const SIDEBAR_STORAGE_KEY = "sidebarCollapsed";
const SIDEBAR_HIDEABLE_KEY = "sidebarHideable";

export function NavigationProvider({
    children,
    defaultSidebarCollapsed = false,
    defaultSidebarHideable = false,
}: NavigationProviderProps) {
    const [items, setItems] = useState<NavigationItem[]>(() => {
        if (typeof window === "undefined") return DEFAULT_ITEMS;

        try {
            const stored = localStorage.getItem(ITEMS_STORAGE_KEY);
            if (!stored) return DEFAULT_ITEMS;
            const saved = JSON.parse(stored) as NavigationItem[];
            const missingDefaults = DEFAULT_ITEMS.filter(
                (defaultItem) => !saved.some((item) => item.id === defaultItem.id),
            );
            return [...saved, ...missingDefaults];
        } catch {
            return DEFAULT_ITEMS;
        }
    });

    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        if (typeof window === "undefined") return defaultSidebarCollapsed;

        try {
            const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
            return stored ? (JSON.parse(stored) as boolean) : defaultSidebarCollapsed;
        } catch {
            return defaultSidebarCollapsed;
        }
    });

    const [sidebarHideable, setSidebarHideable] = useState(() => {
        if (typeof window === "undefined") return defaultSidebarHideable;

        try {
            const stored = localStorage.getItem(SIDEBAR_HIDEABLE_KEY);
            return stored ? (JSON.parse(stored) as boolean) : defaultSidebarHideable;
        } catch {
            return defaultSidebarHideable;
        }
    });

    const value = useMemo(
        () => ({
            items,
            setItems,
            sidebarCollapsed,
            setSidebarCollapsed,
            sidebarHideable,
            setSidebarHideable,
            ICON_MAP,
            DEFAULT_ITEMS,
        }),
        [items, sidebarCollapsed, sidebarHideable],
    );

    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(items));
        }
    }, [items]);

    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(sidebarCollapsed));
        }
    }, [sidebarCollapsed]);

    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem(SIDEBAR_HIDEABLE_KEY, JSON.stringify(sidebarHideable));
        }
    }, [sidebarHideable]);

    return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
    const context = useContext(NavigationContext);

    if (!context) {
        throw new Error("useNavigation must be used within a NavigationProvider");
    }

    return context;
}
