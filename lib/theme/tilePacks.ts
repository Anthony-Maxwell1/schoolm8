export type BuiltinTilePack = {
    Timetable: {
        TimetableList: {
            main: {
                "ROOT-STYLE": string;
                title: { "ROOT-STYLE": string; CONTENT: string };
                noclasses: { "ROOT-STYLE": string; CONTENT: string };
                inner: {
                    "ROOT-STYLE": string;
                    day: {
                        "ROOT-STYLE": string;
                        "date-time": { "ROOT-STYLE": string };
                        inner: {
                            "ROOT-STYLE": string;
                            event: {
                                "ROOT-STYLE": string;
                                main: {
                                    "ROOT-STYLE": string;
                                    name: { "ROOT-STYLE": string };
                                    room: { "ROOT-STYLE": string };
                                };
                                time: { "ROOT-STYLE": string };
                            };
                        };
                    };
                };
            };
        };
        TimetableGrid: {
            main: {
                "ROOT-STYLE": string;
                loading: { "ROOT-STYLE": string; CONTENT: string };
                inner: {
                    "ROOT-STYLE": string;
                    inner: {
                        "ROOT-STYLE": string;
                        hourlabels: { "ROOT-STYLE": string; label: { "ROOT-STYLE": string } };
                        daycolumns: {
                            "ROOT-STYLE": string;
                            column: {
                                "ROOT-STYLE": string;
                                header: {
                                    "ROOT-STYLE": string;
                                    weekday: Record<string, unknown>;
                                    date: { "ROOT-STYLE": string };
                                };
                                grid: {
                                    "ROOT-STYLE": string;
                                    hourlines: { "ROOT-STYLE": string };
                                    event: {
                                        "ROOT-STYLE": string;
                                        name: { "ROOT-STYLE": string };
                                        details: { "ROOT-STYLE": string; delimeter: string };
                                    };
                                };
                            };
                        };
                    };
                };
                tooltip: {
                    "ROOT-STYLE": string;
                    name: { "ROOT-STYLE": string };
                    time: { "ROOT-STYLE": string };
                    room: Record<string, unknown>;
                };
            };
        };
    };
};

function createTilePack(opts: {
    title: string;
    muted: string;
    eventCard: string;
    eventName: string;
    eventSub: string;
    timePill: string;
    gridBg: string;
    gridEvent: string;
    gridName: string;
    gridDetails: string;
}): BuiltinTilePack {
    return {
        Timetable: {
            TimetableList: {
                main: {
                    "ROOT-STYLE": "overflow-y-auto h-full",
                    title: {
                        "ROOT-STYLE": opts.title,
                        CONTENT: "Timetable",
                    },
                    noclasses: {
                        "ROOT-STYLE": opts.muted,
                        CONTENT: "No classes scheduled.",
                    },
                    inner: {
                        "ROOT-STYLE": "space-y-4",
                        day: {
                            "ROOT-STYLE": "space-y-2",
                            "date-time": {
                                "ROOT-STYLE": opts.muted,
                            },
                            inner: {
                                "ROOT-STYLE": "space-y-2",
                                event: {
                                    "ROOT-STYLE": opts.eventCard,
                                    main: {
                                        "ROOT-STYLE": "min-w-0",
                                        name: {
                                            "ROOT-STYLE": opts.eventName,
                                        },
                                        room: {
                                            "ROOT-STYLE": opts.eventSub,
                                        },
                                    },
                                    time: {
                                        "ROOT-STYLE": opts.timePill,
                                    },
                                },
                            },
                        },
                    },
                },
            },
            TimetableGrid: {
                main: {
                    "ROOT-STYLE": "relative",
                    loading: {
                        "ROOT-STYLE":
                            "absolute inset-0 flex items-center justify-center bg-black/20 z-50",
                        CONTENT: "Syncing...",
                    },
                    inner: {
                        "ROOT-STYLE": "max-h-[70vh] overflow-auto rounded-lg",
                        inner: {
                            "ROOT-STYLE": "flex min-w-max",
                            hourlabels: {
                                "ROOT-STYLE": "mt-10 flex w-14 shrink-0 flex-col",
                                label: {
                                    "ROOT-STYLE":
                                        "flex h-16 items-start justify-end pr-2 text-xs text-[var(--color-text-tertiary)]",
                                },
                            },
                            daycolumns: {
                                "ROOT-STYLE": "flex gap-1",
                                column: {
                                    "ROOT-STYLE": "w-36 shrink-0",
                                    header: {
                                        "ROOT-STYLE":
                                            "mb-1 h-10 text-center text-xs font-medium uppercase tracking-wide text-[var(--color-text-tertiary)]",
                                        weekday: {},
                                        date: {
                                            "ROOT-STYLE":
                                                "text-base font-semibold text-[var(--color-text-primary)]",
                                        },
                                    },
                                    grid: {
                                        "ROOT-STYLE": opts.gridBg,
                                        hourlines: {
                                            "ROOT-STYLE":
                                                "absolute left-0 right-0 border-t border-[var(--color-border-subtle)]",
                                        },
                                        event: {
                                            "ROOT-STYLE": opts.gridEvent,
                                            name: {
                                                "ROOT-STYLE": opts.gridName,
                                            },
                                            details: {
                                                "ROOT-STYLE": opts.gridDetails,
                                                delimeter: " · ",
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    tooltip: {
                        "ROOT-STYLE":
                            "fixed max-w-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] p-2.5 text-[var(--color-text-primary)] shadow-lg z-50 pointer-events-none",
                        name: {
                            "ROOT-STYLE": "text-base font-semibold",
                        },
                        time: {
                            "ROOT-STYLE": "text-sm text-[var(--color-primary)]",
                        },
                        room: {},
                    },
                },
            },
        },
    };
}

export const builtinTilePacks: Record<string, BuiltinTilePack> = {
    default: createTilePack({
        title: "mb-3 text-base font-semibold text-[var(--color-text-primary)]",
        muted: "text-xs font-medium uppercase tracking-wide text-[var(--color-text-tertiary)]",
        eventCard:
            "flex items-center justify-between rounded-lg border border-blue-200/80 bg-blue-50/90 p-2.5 transition-colors",
        eventName: "truncate text-sm font-medium text-blue-950",
        eventSub: "text-xs text-blue-700",
        timePill:
            "ml-3 shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-blue-700 shadow-xs",
        gridBg: "relative rounded-lg border border-blue-100 bg-blue-50/40",
        gridEvent:
            "absolute left-0 right-0 mx-1 overflow-hidden rounded-md bg-blue-100 px-2 py-1 shadow-sm cursor-pointer",
        gridName: "truncate text-xs font-semibold text-blue-950",
        gridDetails: "truncate text-xs text-blue-700",
    }),
    adaptive: createTilePack({
        title: "mb-3 text-base font-semibold text-[var(--color-text-primary)]",
        muted: "text-xs font-medium uppercase tracking-wide text-[var(--color-text-tertiary)]",
        eventCard:
            "flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-2.5 transition-colors hover:border-[var(--color-primary)]/40",
        eventName: "truncate text-sm font-semibold text-[var(--color-text-primary)]",
        eventSub: "text-xs text-[var(--color-text-secondary)]",
        timePill:
            "ml-3 shrink-0 rounded-md bg-[var(--color-primary)] px-2 py-1 text-xs font-semibold text-[var(--color-on-primary)]",
        gridBg: "relative rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]",
        gridEvent:
            "absolute left-0 right-0 mx-1 overflow-hidden rounded-md border border-[var(--color-primary)]/30 bg-[var(--color-secondary)] px-2 py-1 shadow-sm cursor-pointer",
        gridName: "truncate text-xs font-semibold text-[var(--color-on-secondary)]",
        gridDetails: "truncate text-xs text-[var(--color-text-secondary)]",
    }),
    glass: createTilePack({
        title: "mb-3 text-base font-semibold text-[var(--color-text-primary)]",
        muted: "text-xs font-medium uppercase tracking-wide text-[var(--color-text-tertiary)]",
        eventCard:
            "flex items-center justify-between rounded-2xl border border-white/30 bg-white/15 backdrop-blur-md p-2.5 shadow-sm",
        eventName: "truncate text-sm font-semibold text-[var(--color-text-primary)]",
        eventSub: "text-xs text-[var(--color-text-secondary)]",
        timePill:
            "ml-3 shrink-0 rounded-full border border-white/30 bg-white/25 px-2.5 py-1 text-xs font-semibold text-[var(--color-text-primary)]",
        gridBg: "relative rounded-xl border border-white/25 bg-white/10 backdrop-blur-sm",
        gridEvent:
            "absolute left-0 right-0 mx-1 overflow-hidden rounded-lg border border-white/35 bg-white/25 backdrop-blur-md px-2 py-1 shadow-sm cursor-pointer",
        gridName: "truncate text-xs font-semibold text-[var(--color-text-primary)]",
        gridDetails: "truncate text-xs text-[var(--color-text-secondary)]",
    }),
    pastel: createTilePack({
        title: "mb-3 text-base font-semibold text-violet-950",
        muted: "text-xs font-medium uppercase tracking-wide text-violet-500",
        eventCard:
            "flex items-center justify-between rounded-2xl border border-violet-200/80 bg-gradient-to-r from-violet-50 to-sky-50 p-2.5",
        eventName: "truncate text-sm font-semibold text-violet-950",
        eventSub: "text-xs text-violet-700",
        timePill:
            "ml-3 shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200",
        gridBg: "relative rounded-xl border border-violet-100 bg-violet-50/40",
        gridEvent:
            "absolute left-0 right-0 mx-1 overflow-hidden rounded-xl bg-gradient-to-br from-violet-100 to-sky-100 px-2 py-1 shadow-xs cursor-pointer",
        gridName: "truncate text-xs font-semibold text-violet-950",
        gridDetails: "truncate text-xs text-violet-700",
    }),
    editorial: createTilePack({
        title: "mb-3 font-serif text-lg tracking-tight text-[var(--color-text-primary)]",
        muted: "text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]",
        eventCard:
            "flex items-center justify-between rounded-none border-l-2 border-l-[var(--color-primary)] border-y border-r border-[var(--color-border)] bg-[var(--color-surface-raised)] p-2.5",
        eventName: "truncate text-sm font-medium text-[var(--color-text-primary)]",
        eventSub: "text-xs text-[var(--color-text-secondary)]",
        timePill: "ml-3 shrink-0 font-mono text-xs font-semibold text-[var(--color-primary)]",
        gridBg: "relative border border-[var(--color-border)] bg-[var(--color-surface-raised)]",
        gridEvent:
            "absolute left-0 right-0 mx-1 overflow-hidden border-l-2 border-l-[var(--color-primary)] bg-[var(--color-muted)] px-2 py-1 cursor-pointer",
        gridName: "truncate text-xs font-medium text-[var(--color-text-primary)]",
        gridDetails: "truncate text-xs text-[var(--color-text-secondary)]",
    }),
};
