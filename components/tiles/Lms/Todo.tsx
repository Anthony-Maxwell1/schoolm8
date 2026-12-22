import { format } from "date-fns";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/authContext";
import { useCss } from "@/lib/css";
import { Filter, SortAsc } from "lucide-react";
import { Skeleton } from "@/components/ui/components";
type task = {
    id: string;
    title: string;
    description: string;
    dueDate: Date;
};
type tasks = task[];

const PREVIEW_TASKS: tasks = [
    {
        id: "p1",
        title: "History Essay Draft",
        description: "Modern History",
        dueDate: new Date(Date.now() + 86400000),
    },
    {
        id: "p2",
        title: "Kinematics Problem Set",
        description: "Physics",
        dueDate: new Date(Date.now() + 86400000 * 3),
    },
];

export function A({ previewMode = false }: { previewMode?: boolean } = {}) {
    const { token, loading } = useAuth();
    const { css } = useCss();
    const tileEventStyle = css.components.tiles.Timetable.TimetableList.main.inner.day.inner.event;
    const [tasks, setTasks] = useState<tasks>(previewMode ? PREVIEW_TASKS : []);
    const [fetching, setFetching] = useState(!previewMode);
    const [filter, setFilter] = useState("all");
    const [sort, setSort] = useState("due-date");
    const processedTasks = [...tasks]
        // FILTERING
        .filter((task) => {
            const now = Date.now();
            const diff = task.dueDate.getTime() - now;

            switch (filter) {
                case "due-today":
                    return diff <= 86400000;

                case "due-week":
                    return diff <= 86400000 * 7;

                case "due-month":
                    return diff <= 86400000 * 30;

                default:
                    return true;
            }
        })

        // SORTING
        .sort((a, b) => {
            switch (sort) {
                case "course":
                    return a.description.localeCompare(b.description);

                case "title":
                    return a.title.localeCompare(b.title);

                case "due-date":
                default:
                    return a.dueDate.getTime() - b.dueDate.getTime();
            }
        });

    async function getTasks() {
        if (previewMode) {
            setTasks(PREVIEW_TASKS);
            setFetching(false);
            return;
        }
        if (loading || !token) return;
        setFetching(true);
        try {
            const res = await fetch("/api/lms/assignments/todo", {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json();
            if (data.status === "ok") {
                setTasks(
                    data.assignments.map((a: any) => ({
                        id: a.id,
                        title: a.title,
                        description: a.courseName,
                        dueDate: new Date(a.dueAt),
                    })),
                );
            }
        } catch {
            // Keep existing tasks if background refresh fails
        } finally {
            setFetching(false);
        }
    }
    function formatDistanceToNow(
        dueDate: any,
        arg1: { addSuffix: boolean },
    ): import("react").ReactNode {
        const date = dueDate instanceof Date ? dueDate : new Date(dueDate);
        const diffMs = date.getTime() - Date.now();
        const diffDays = Math.round(diffMs / 86400000);
        const absDays = Math.abs(diffDays);

        let text: string;
        if (absDays < 1) {
            text = "today";
        } else if (absDays === 1) {
            text = diffDays > 0 ? "in 1 day" : "1 day ago";
        } else {
            text = diffDays > 0 ? `in ${absDays} days` : `${absDays} days ago`;
        }

        return arg1?.addSuffix ? text : text.replace(/^in\s/, "").replace(/\sago$/, "");
    }
    useEffect(() => {
        getTasks();
    }, [loading, token, previewMode]);
    return (
        <div className="flex h-full flex-col gap-2 overflow-y-auto overflow-x-clip">
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">To-Do</span>
                <div className="flex items-center gap-1 rounded-md bg-[var(--color-muted)] px-2 py-1 border border-[var(--color-border)]">
                    <Filter className="h-3.5 w-3.5 text-[var(--color-primary)] shrink-0" />

                    <select
                        className="
            appearance-none
            bg-transparent
            text-xs
            font-medium
            text-[var(--color-text-secondary)]
            outline-none
            cursor-pointer
            pr-3
        "
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    >
                        <option value="all">∞</option>
                        <option value="due-today">1d</option>
                        <option value="due-week">7d</option>
                        <option value="due-month">30d</option>
                    </select>
                </div>
                <div className="flex items-center gap-1 rounded-md bg-[var(--color-muted)] px-2 py-1 border border-[var(--color-border)]">
                    <SortAsc className="h-3.5 w-3.5 text-[var(--color-primary)] shrink-0" />
                    <select
                        className="
            appearance-none
            bg-transparent
            text-xs
            font-medium
            text-[var(--color-text-secondary)]
            outline-none
            cursor-pointer
            pr-3
        "
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                    >
                        <option value="due-date">Due Date</option>
                        <option value="course">Course</option>
                        <option value="title">Title</option>
                    </select>
                </div>
            </div>

            {fetching ? (
                <div className="space-y-2">
                    <Skeleton variant="block" height={48} className="rounded-lg" />
                    <Skeleton variant="block" height={48} className="rounded-lg" />
                </div>
            ) : processedTasks.length === 0 ? (
                <p className="text-xs text-[var(--color-text-tertiary)]">No pending tasks.</p>
            ) : (
                processedTasks.map((task) => (
                    <div key={task.id} className={tileEventStyle["ROOT-STYLE"]}>
                        <div className={tileEventStyle.main["ROOT-STYLE"]}>
                            <p className={tileEventStyle.main.name["ROOT-STYLE"]}>{task.title}</p>
                            <p className={tileEventStyle.main.room["ROOT-STYLE"]}>
                                {task.description}
                            </p>
                        </div>
                        <div className={tileEventStyle.time["ROOT-STYLE"]}>
                            {formatDistanceToNow(task.dueDate, { addSuffix: true })}
                        </div>
                    </div>
                ))
            )}
        </div>
    );
}

export function B() {
    return <div></div>;
}
