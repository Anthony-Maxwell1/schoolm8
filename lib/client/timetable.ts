import { LRUCache } from "lru-cache";
import { getWeekDates, isoDateInTimezone, type StandardTimetable } from "@/lib/timetableNormaliser";

const CACHE_TTL_MS = 60_000 * 5; // 5 minutes
const dayCache = new LRUCache<string, { timetable: StandardTimetable | null }>({
    max: 180,
    ttl: CACHE_TTL_MS,
});
const pendingDays = new Map<string, Promise<StandardTimetable | null>>();
const pendingWeeks = new Map<string, Promise<StandardTimetable[]>>();
let cacheToken: string | null = null;

function activateToken(token: string): void {
    if (cacheToken === token) return;
    dayCache.clear();
    pendingDays.clear();
    pendingWeeks.clear();
    cacheToken = token;
}

export function getCachedTimetableDay(
    date: string,
    token: string,
): StandardTimetable | null | undefined {
    activateToken(token);
    return dayCache.get(date)?.timetable;
}

export function getCachedTimetableWeek(
    anchorDate: string,
    token: string,
): StandardTimetable[] | null {
    activateToken(token);
    const dates = getWeekDates(anchorDate);
    const days: StandardTimetable[] = [];
    for (const date of dates) {
        const cached = dayCache.get(date);
        if (!cached) return null;
        if (cached.timetable) days.push(cached.timetable);
    }
    return days;
}

export async function fetchTimetableDay(
    date: string,
    token: string,
): Promise<StandardTimetable | null> {
    activateToken(token);

    const cached = dayCache.get(date);
    if (cached) return cached.timetable;

    const pending = pendingDays.get(date);
    if (pending) return pending;

    const request = fetch(`/api/timetable/fetch?day=${date}`, {
        headers: { Authorization: `Bearer ${token}` },
    })
        .then(async (response) => {
            const body = await response.json();
            if (!response.ok && response.status !== 404) {
                throw new Error(body.error ?? "Failed to load timetable");
            }
            const timetable = (body.timetable ?? null) as StandardTimetable | null;
            dayCache.set(date, { timetable });
            return timetable;
        })
        .finally(() => {
            if (pendingDays.get(date) === request) pendingDays.delete(date);
        });

    pendingDays.set(date, request);
    return request;
}

async function fetchTimetableWeek(startDate: string, token: string): Promise<StandardTimetable[]> {
    activateToken(token);
    const pending = pendingWeeks.get(startDate);
    if (pending) return pending;

    const request = fetch(`/api/timetable/fetch?week=${startDate}`, {
        headers: { Authorization: `Bearer ${token}` },
    })
        .then(async (response) => {
            const body = await response.json();
            if (!response.ok) throw new Error(body.error ?? "Failed to preload timetable");
            const entries = Object.entries(body.timetable ?? {}) as [
                string,
                StandardTimetable | null,
            ][];
            const days: StandardTimetable[] = [];
            for (const [date, timetable] of entries) {
                dayCache.set(timetable?.date ?? date, { timetable });
                if (timetable) days.push(timetable);
            }
            return days;
        })
        .finally(() => {
            if (pendingWeeks.get(startDate) === request) pendingWeeks.delete(startDate);
        });

    pendingWeeks.set(startDate, request);
    return request;
}

function addDaysToIso(date: string, delta: number): string {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
}

export async function preloadTimetableDates(
    dates: string[],
    token: string,
): Promise<StandardTimetable[]> {
    activateToken(token);
    const requestedDates = [...new Set(dates)].sort();
    const uncachedDates = requestedDates.filter((date) => !dayCache.has(date));
    const groups: string[][] = [];

    for (const date of uncachedDates) {
        const group = groups.at(-1);
        if (group && group.length < 7 && addDaysToIso(group.at(-1)!, 1) === date) {
            group.push(date);
        } else {
            groups.push([date]);
        }
    }

    if (groups.length > 0) {
        await Promise.allSettled(
            groups.map((group) =>
                group.length > 1
                    ? fetchTimetableWeek(group[0], token)
                    : fetchTimetableDay(group[0], token),
            ),
        );
    }

    return requestedDates.flatMap((date) => {
        const cached = dayCache.get(date);
        return cached?.timetable ? [cached.timetable] : [];
    });
}

/**
 * Preload current day, rest of the week, and ±1 week buffers concurrently in the background.
 */
export function preloadImportantTimetableData(
    token: string,
    anchorDate: string = isoDateInTimezone(),
): Promise<StandardTimetable[]> {
    const currentWeek = getWeekDates(anchorDate);
    const nextWeek = getWeekDates(addDaysToIso(anchorDate, 7));
    const prevWeek = getWeekDates(addDaysToIso(anchorDate, -7));
    return preloadTimetableDates([...currentWeek, ...nextWeek, ...prevWeek], token);
}
