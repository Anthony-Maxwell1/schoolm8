import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/firebaseAdmin";
import { parseICalData } from "@/lib/ical";
import { FetchTimetableDay, ObtainAuthCredentials } from "@/lib/edumateClient";

import {
    getWeekDates,
    isValidISODate,
    isoDateInTimezone,
    standardiseDay,
} from "@/lib/timetableNormaliser";
import {
    getTimetableConfig,
    saveTimetableConfig,
    saveTimetableDay,
    getTimetableDay,
} from "@/lib/firebaseSchema";

import { getUid } from "@/lib/access/auth";

const CACHE_DURATION_MS = 1000 * 60 * 60 * 1; // 1 hour

function resolveMode(params: URLSearchParams) {
    const dayParam = params.get("day");
    const weekParam = params.get("week");

    if (!dayParam && !weekParam) {
        return { mode: "today" as const, value: "today" };
    }

    if (dayParam) {
        if (dayParam !== "today" && !isValidISODate(dayParam)) {
            throw new Error("Invalid day format. Use YYYY-MM-DD or 'today'");
        }
        return { mode: "day" as const, value: dayParam };
    }

    if (weekParam) {
        if (!isValidISODate(weekParam)) {
            throw new Error("Invalid week format. Use YYYY-MM-DD");
        }
        return { mode: "week" as const, value: weekParam };
    }

    return { mode: "today" as const, value: "today" };
}

function isCacheValid(entry?: { expiry?: unknown } | null) {
    return typeof entry?.expiry === "number" && Date.now() < entry.expiry;
}

function resolveDate(value: string) {
    const resolved = value === "today" ? isoDateInTimezone() : value;
    return resolved;
}

export async function GET(req: NextRequest) {
    try {
        const userId = getUid(req);

        const timetableFetchData = await getTimetableConfig(userId);
        if (!timetableFetchData) {
            const executionId = req.nextUrl.searchParams.get("taskId");
            if (executionId) {
                try {
                    const userRef = db.collection("users").doc(userId);
                    await userRef.update({
                        [`executions.${executionId}.status`]: "failed",
                    });
                } catch (updateErr) {
                    console.error("Failed to update task status:", updateErr);
                }
            }
            return NextResponse.json({ timetable: null }, { status: 404 });
        }

        const url = new URL(req.url);
        const { mode, value } = resolveMode(url.searchParams);

        if (timetableFetchData.type === "ical") {
            const { url: icalUrl, username, password } = timetableFetchData;
            const weekCache = new Map<string, Awaited<ReturnType<typeof getTimetableDay>>>();

            if (mode === "week") {
                const cachedEntries = await Promise.all(
                    getWeekDates(value).map(
                        async (date) => [date, await getTimetableDay(userId, date)] as const,
                    ),
                );
                for (const [date, cached] of cachedEntries) weekCache.set(date, cached);
                if (cachedEntries.every(([, cached]) => isCacheValid(cached))) {
                    return NextResponse.json({
                        timetable: Object.fromEntries(cachedEntries),
                        cached: true,
                    });
                }
            }

            if (mode === "day") {
                const date = resolveDate(value);
                const cached = await getTimetableDay(userId, date);
                if (isCacheValid(cached)) {
                    return NextResponse.json({ timetable: cached, cached: true });
                }
            }

            const result = await fetch(icalUrl, {
                method: "GET",
                headers: {
                    Authorization: `Basic ${btoa(`${username}:${password}`)}`,
                },
            });

            if (!result.ok) {
                throw new Error("Failed to fetch iCal timetable");
            }

            const icalText = await result.text();
            const parsedEvents = parseICalData(icalText);

            if (mode === "today" || mode === "day") {
                const date = resolveDate(value);

                const cached = await getTimetableDay(userId, date);
                if (isCacheValid(cached)) {
                    return NextResponse.json({ timetable: cached, cached: true });
                }

                const timetable = await standardiseDay({
                    provider: "ical",
                    parsedICalEvents: parsedEvents,
                    date,
                });

                await saveTimetableDay(userId, date, timetable, CACHE_DURATION_MS);

                const executionId = req.nextUrl.searchParams.get("taskId");
                if (executionId) {
                    try {
                        const userRef = db.collection("users").doc(userId);
                        await userRef.update({
                            [`executions.${executionId}.status`]: "complete",
                        });
                    } catch (updateErr) {
                        console.error("Failed to update task status:", updateErr);
                    }
                }

                return NextResponse.json({ timetable, cached: false });
            }

            if (mode === "week") {
                const days = getWeekDates(value);
                const results = Object.fromEntries(
                    await Promise.all(
                        days.map(async (date) => {
                            const cached = weekCache.get(date);
                            if (isCacheValid(cached)) return [date, cached];

                            const timetable = await standardiseDay({
                                provider: "ical",
                                parsedICalEvents: parsedEvents,
                                date,
                            });
                            await saveTimetableDay(userId, date, timetable, CACHE_DURATION_MS);
                            return [date, timetable];
                        }),
                    ),
                );

                const executionId = req.nextUrl.searchParams.get("taskId");
                if (executionId) {
                    try {
                        const userRef = db.collection("users").doc(userId);
                        await userRef.update({
                            [`executions.${executionId}.status`]: "complete",
                        });
                    } catch (updateErr) {
                        console.error("Failed to update task status:", updateErr);
                    }
                }

                return NextResponse.json({ timetable: results });
            }
        }

        if (timetableFetchData.type === "edumate") {
            const { baseUrl, username, password, currentCookies } = timetableFetchData;

            if (!baseUrl || !username || !password) {
                const executionId = req.nextUrl.searchParams.get("taskId");
                if (executionId) {
                    try {
                        const userRef = db.collection("users").doc(userId);
                        await userRef.update({
                            [`executions.${executionId}.status`]: "failed",
                        });
                    } catch (updateErr) {
                        console.error("Failed to update task status:", updateErr);
                    }
                }
                return NextResponse.json(
                    { error: "Missing baseUrl, username or password" },
                    { status: 400 },
                );
            }

            let cookies = currentCookies;
            if (!cookies) {
                cookies = await ObtainAuthCredentials(baseUrl, username, password);
                if (!cookies) throw new Error("Failed to authenticate with Edumate");
                await saveTimetableConfig(userId, {
                    ...timetableFetchData,
                    currentCookies: cookies,
                });
            }

            if (mode === "today" || mode === "day") {
                const date = resolveDate(value);

                const cached = await getTimetableDay(userId, date);
                if (isCacheValid(cached)) {
                    const executionId = req.nextUrl.searchParams.get("taskId");
                    if (executionId) {
                        try {
                            const userRef = db.collection("users").doc(userId);
                            await userRef.update({
                                [`executions.${executionId}.status`]: "complete",
                            });
                        } catch (updateErr) {
                            console.error("Failed to update task status:", updateErr);
                        }
                    }
                    return NextResponse.json({ timetable: cached, cached: true });
                }

                let rawDay = await FetchTimetableDay(
                    cookies,
                    baseUrl,
                    mode === "today" ? "today" : date,
                );

                if (rawDay.error) {
                    if (rawDay.error == 401) {
                        cookies = await ObtainAuthCredentials(baseUrl, username, password);
                        if (!cookies) throw new Error("Failed to authenticate with Edumate");
                        await saveTimetableConfig(userId, {
                            ...timetableFetchData,
                            currentCookies: cookies,
                        });
                        rawDay = await FetchTimetableDay(
                            cookies,
                            baseUrl,
                            mode === "today" ? "today" : date,
                        );
                        if (rawDay.error) {
                            throw new Error(`Failed to fetch Edumate timetable (${rawDay.error})`);
                        }
                    } else {
                        throw new Error(`Failed to fetch Edumate timetable (${rawDay.error})`);
                    }
                }

                const timetable = await standardiseDay({
                    provider: "edumate",
                    rawDay,
                    date,
                });

                await saveTimetableConfig(userId, {
                    ...timetableFetchData,
                    currentCookies: cookies,
                });

                await saveTimetableDay(userId, date, timetable, CACHE_DURATION_MS);

                const executionId = req.nextUrl.searchParams.get("taskId");
                if (executionId) {
                    try {
                        const userRef = db.collection("users").doc(userId);
                        await userRef.update({
                            [`executions.${executionId}.status`]: "complete",
                        });
                    } catch (updateErr) {
                        console.error("Failed to update task status:", updateErr);
                    }
                }

                return NextResponse.json({ timetable, cached: false });
            }

            if (mode === "week") {
                const weekDates = getWeekDates(value);
                let activeCookies = cookies;
                let refreshed = false;

                const fetchDayWithRetry = async (date: string) => {
                    let rawDay = await FetchTimetableDay(activeCookies, baseUrl, date);
                    if (rawDay.error == 401 && !refreshed) {
                        refreshed = true;
                        activeCookies = await ObtainAuthCredentials(baseUrl, username, password);
                        if (!activeCookies) throw new Error("Failed to authenticate with Edumate");
                        rawDay = await FetchTimetableDay(activeCookies, baseUrl, date);
                    }
                    if (rawDay.error) {
                        throw new Error(`Failed to fetch Edumate timetable for ${date}`);
                    }
                    return rawDay;
                };

                const results = Object.fromEntries(
                    await Promise.all(
                        weekDates.map(async (date) => {
                            const cached = await getTimetableDay(userId, date);
                            if (isCacheValid(cached)) return [date, cached];

                            const rawDay = await fetchDayWithRetry(date);
                            const timetable = await standardiseDay({
                                provider: "edumate",
                                rawDay,
                                date,
                            });
                            await saveTimetableDay(userId, date, timetable, CACHE_DURATION_MS);
                            return [date, timetable];
                        }),
                    ),
                );
                cookies = activeCookies;

                await saveTimetableConfig(userId, {
                    ...timetableFetchData,
                    currentCookies: cookies,
                });

                const executionId = req.nextUrl.searchParams.get("taskId");
                if (executionId) {
                    try {
                        const userRef = db.collection("users").doc(userId);
                        await userRef.update({
                            [`executions.${executionId}.status`]: "complete",
                        });
                    } catch (updateErr) {
                        console.error("Failed to update task status:", updateErr);
                    }
                }

                return NextResponse.json({ timetable: results });
            }
        }

        const executionId = req.nextUrl.searchParams.get("taskId");
        if (executionId) {
            try {
                const userRef = db.collection("users").doc(userId);
                await userRef.update({
                    [`executions.${executionId}.status`]: "failed",
                });
            } catch (updateErr) {
                console.error("Failed to update task status:", updateErr);
            }
        }
        return NextResponse.json({ timetable: null });
    } catch (err) {
        const executionId = req.nextUrl.searchParams.get("taskId");
        if (executionId) {
            try {
                const userId = getUid(req);
                const userRef = db.collection("users").doc(userId);
                await userRef.update({
                    [`executions.${executionId}.status`]: "failed",
                });
            } catch (updateErr) {
                console.error("Failed to update task status:", updateErr);
            }
        }
        return new Response(
            JSON.stringify({
                error: err instanceof Error ? err.message : "Internal Server Error",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
        );
    }
}
