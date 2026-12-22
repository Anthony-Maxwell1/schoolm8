// app/api/tasks/todo/route.ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/firebaseAdmin";
import { getUid } from "@/lib/access/auth";
import { getTimetableConfig } from "@/lib/firebaseSchema";

type ScheduledTask = {
    enabled?: boolean;
    endpoint?: string;
    lastRun?: unknown;
    wait?: number;
    [key: string]: unknown;
};

function timestampMilliseconds(value: unknown): number {
    if (typeof value === "number") return value;
    if (value instanceof Date) return value.getTime();
    if (typeof value === "string") return Date.parse(value) || 0;
    if (value && typeof value === "object" && "toMillis" in value) {
        const toMillis = value.toMillis;
        if (typeof toMillis === "function") return toMillis.call(value);
    }
    return 0;
}

export async function GET(req: NextRequest) {
    try {
        const uid = getUid(req);

        const userRef = db.collection("users").doc(uid);
        const doc = await userRef.get();

        if (!doc.exists) {
            return NextResponse.json([]);
        }

        const data = doc.data();
        const tasksMap = data?.data?.tasks || {};

        const now = Date.now();

        const dueTasks = Object.entries(tasksMap)
            .map(([id, rawTask]) => ({
                id,
                ...(rawTask as ScheduledTask),
            }))
            .filter((task) => {
                if (!task.enabled) return false;
                const waitSeconds = typeof task.wait === "number" ? task.wait : 0;
                return now - timestampMilliseconds(task.lastRun) >= waitSeconds * 1000;
            });

        const needsTimetable = dueTasks.some((task) =>
            task.endpoint?.startsWith("/api/timetable/"),
        );
        const timetableConfig = needsTimetable ? await getTimetableConfig(uid) : null;
        const configuredTasks = dueTasks.filter((task) => {
            if (task.endpoint?.startsWith("/api/lms/") && !data?.lms) return false;
            if (task.endpoint?.startsWith("/api/timetable/") && !timetableConfig) return false;
            return true;
        });

        return NextResponse.json(configuredTasks);
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
