/**
 * app/api/calendar/status/route.ts — GET whether Google Calendar is connected.
 */

import { NextResponse } from "next/server";
import { getUid } from "@/lib/access/auth";
import { getCalendarStatus } from "@/lib/googleCalendar";

export const runtime = "nodejs";

export async function GET(req: Request) {
    const userId = getUid(req);
    try {
        return NextResponse.json(await getCalendarStatus(userId));
    } catch (err) {
        return NextResponse.json(
            { connected: false, error: err instanceof Error ? err.message : "error" },
            { status: 500 },
        );
    }
}
