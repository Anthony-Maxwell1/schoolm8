/**
 * app/api/calendar/disconnect/route.ts — POST to remove the stored Google Calendar token.
 */

import { NextResponse } from "next/server";
import { getUid } from "@/lib/access/auth";
import { disconnectCalendar } from "@/lib/googleCalendar";

export const runtime = "nodejs";

export async function POST(req: Request) {
    const userId = getUid(req);
    try {
        await disconnectCalendar(userId);
        return NextResponse.json({ connected: false, message: "Google Calendar disconnected." });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Failed to disconnect" },
            { status: 500 },
        );
    }
}
