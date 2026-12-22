import { useAuth } from "@/context/authContext";
import { useEffect, useState } from "react";
import { StandardTimetable } from "@/lib/timetableNormaliser";
import { isoDateInTimezone } from "@/lib/timetableNormaliser";
import { fetchTimetableDay } from "@/lib/client/timetable";
import { Skeleton } from "@/components/ui/components";

const formatTime = (date: Date) =>
    date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false, // set true if you want AM/PM
    });

export function A() {
    const [fetching, setFetching] = useState(true);
    const [currentClass, setCurrentClass] = useState({
        name: "",
        room: "",
        time: "",
        teacher: "",
    });
    const [day, setDay] = useState<StandardTimetable | undefined>(undefined);
    const [currIdx, setCurrIdx] = useState(0);
    const { loading, token } = useAuth();
    useEffect(() => {
        if (loading || !token) return;
        let active = true;
        fetchTimetableDay(isoDateInTimezone(), token)
            .then((data) => {
                if (!active) return;
                setDay(data ?? undefined);
                const events = data?.events ?? [];
                const now = Date.now();
                const currentIndex = events.findIndex(
                    (event) => Date.parse(event.start) <= now && Date.parse(event.end) >= now,
                );
                if (!events.length) {
                    setCurrentClass({
                        name: "No classes today!",
                        room: "Enjoy your day off",
                        time: "",
                        teacher: "",
                    });
                    setCurrIdx(0);
                    return;
                }
                const index = currentIndex >= 0 ? currentIndex : 0;
                const event = events[index];
                setCurrIdx(index);
                setCurrentClass({
                    name:
                        currentIndex >= 0
                            ? event.title
                            : `First class today ${formatTime(new Date(event.start))}`,
                    room: event.extra?.room ?? "TBA",
                    time:
                        currentIndex >= 0
                            ? `${formatTime(new Date(event.start))} - ${formatTime(new Date(event.end))}`
                            : "No class right now!",
                    teacher: currentIndex >= 0 ? (event.extra?.teacher ?? "Unknown") : event.title,
                });
            })
            .catch(() => {
                if (active) {
                    setCurrentClass({
                        name: "Timetable unavailable",
                        room: "",
                        time: "",
                        teacher: "",
                    });
                }
            })
            .finally(() => {
                if (active) setFetching(false);
            });
        return () => {
            active = false;
        };
    }, [loading, token]);

    const showEvent = (index: number) => {
        const event = day?.events[index];
        if (!event) return;
        setCurrentClass({
            name: event.title,
            room: event.extra?.room ?? "TBA",
            time: `${formatTime(new Date(event.start))} - ${formatTime(new Date(event.end))}`,
            teacher: event.extra?.teacher ?? "Unknown",
        });
        setCurrIdx(index);
    };

    const next = () => {
        if (!day || currIdx >= day.events.length - 1) return;
        showEvent(currIdx + 1);
    };

    const prev = () => {
        if (!day || currIdx <= 0) return;
        showEvent(currIdx - 1);
    };

    return (
        <div className="relative grid grid-rows-[auto_1fr_auto] bg-blue-100 rounded-xl w-full h-full p-3 shadow-sm">
            {/* TOP ROW */}
            <div className="flex justify-between items-start text-xs text-blue-600">
                <button className="opacity-70" onClick={prev}>
                    ← Prev
                </button>
                <button className="opacity-70" onClick={next}>
                    Next →
                </button>
            </div>

            {/* CENTER (main focus) */}
            <div className="flex flex-col items-center justify-center text-center">
                {fetching ? (
                    <div className="flex w-full flex-col items-center gap-2">
                        <Skeleton variant="text" width="55%" height={28} />
                        <Skeleton variant="text" width="40%" height={14} />
                        <Skeleton variant="text" width="35%" height={14} />
                    </div>
                ) : (
                    <>
                        <div className="text-3xl font-bold text-blue-800 leading-none">
                            {currentClass.room}
                        </div>
                        <div className="text-sm text-blue-600 mt-1">{currentClass.name}</div>
                        <div className="text-sm text-blue-700 mt-2 font-medium">{currentClass.time}</div>
                    </>
                )}
            </div>

            {/* BOTTOM ROW */}
            <div className="flex justify-between items-end text-xs text-blue-600">
                <span>{currentClass.teacher}</span>
            </div>
        </div>
    );
}

export function B() {
    return (
        <div className="flex w-full h-full items-center justify-between gap-3 px-3">
            {/* LEFT */}
            <div className="flex min-w-0 items-baseline gap-2 flex-1">
                <span className="truncate text-[11px] text-blue-500">Mr Smith</span>
                <span className="truncate text-sm font-semibold text-blue-900">Maths</span>
            </div>

            {/* CENTER */}
            <div className="flex justify-center ">
                <span className="text-xl font-bold text-blue-900 tracking-tight">S134</span>
            </div>

            {/* RIGHT */}
            <div className="flex justify-end items-baseline flex-1">
                <span className="text-[11px] text-blue-600 whitespace-nowrap font-medium">
                    12:00–13:00
                </span>
            </div>
        </div>
    );
}
