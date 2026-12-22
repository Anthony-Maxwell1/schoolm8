"use client";
import React, { useCallback, useEffect, useRef } from "react";
import { Id, toast } from "react-toastify";
import { useAuth } from "@/context/authContext";

type StoredTask = {
    id: string;
    label: string;
    successlabel: string;
    faillabel: string;
    workinglabel: string;
    toastId: Id;
};

type TodoTask = {
    id: string;
    label: string;
    endpoint: string;
    method: "GET" | "POST";
    workinglabel: string;
    successlabel: string;
    faillabel: string;
};

const STORAGE_KEY = "active_tasks";

function getStoredTasks(): StoredTask[] {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
        return [];
    }
}

function setStoredTasks(tasks: StoredTask[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export const TaskManager: React.FC = () => {
    const { user, loading, token } = useAuth();
    const intervalRef = useRef<NodeJS.Timeout | null>(null);
    const todoIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const statusBusyRef = useRef(false);
    const stagingBusyRef = useRef(false);

    const pollStatuses = useCallback(async (authToken: string) => {
        if (statusBusyRef.current || document.visibilityState !== "visible") return;
        const tasks = getStoredTasks();
        if (!tasks.length) return;
        statusBusyRef.current = true;

        try {
            const res = await fetch("/api/tasks/status", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${authToken}`,
                },
                body: JSON.stringify({ tasks }),
            });
            if (!res.ok) throw new Error("Unable to check task status");

            const statuses: { id: string; status: string }[] = await res.json();
            let updatedTasks = [...tasks];

            for (const taskStatus of statuses) {
                const task = tasks.find((item) => item.id === taskStatus.id);
                if (!task) continue;

                if (taskStatus.status === "complete") {
                    if (toast.isActive(task.toastId)) {
                        toast.update(task.toastId, {
                            render: task.successlabel,
                            type: "success",
                            isLoading: false,
                            autoClose: 3000,
                        });
                    }
                    updatedTasks = updatedTasks.filter((item) => item.id !== task.id);
                }

                if (taskStatus.status === "failed") {
                    if (toast.isActive(task.toastId)) {
                        toast.update(task.toastId, {
                            render: task.faillabel,
                            type: "error",
                            isLoading: false,
                            autoClose: 5000,
                        });
                    } else {
                        toast.error(task.faillabel);
                    }
                    updatedTasks = updatedTasks.filter((item) => item.id !== task.id);
                }
            }

            setStoredTasks(updatedTasks);
        } catch (err) {
            console.error("Polling error:", err);
        } finally {
            statusBusyRef.current = false;
        }
    }, []);

    const stageTasks = useCallback(async (authToken: string) => {
        if (stagingBusyRef.current || document.visibilityState !== "visible") return;
        stagingBusyRef.current = true;
        try {
            const res = await fetch("/api/tasks/todo", {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${authToken}`,
                },
            });
            if (!res.ok) throw new Error("Unable to load due tasks");

            const tasks: TodoTask[] = await res.json();

            if (!Array.isArray(tasks) || !tasks.length) return;

            const staged = await Promise.all(
                tasks.map(async (task) => {
                    const stageRes = await fetch("/api/tasks/stage", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${authToken}`,
                        },
                        body: JSON.stringify(task),
                    });
                    if (!stageRes.ok) throw new Error(`Unable to stage ${task.id}`);

                    const { id } = await stageRes.json();
                    const searchParams = new URL(task.endpoint, window.location.origin)
                        .searchParams;
                    searchParams.set("taskId", id);
                    const endpoint = `${new URL(task.endpoint, window.location.origin).pathname}?${searchParams.toString()}`;
                    const toastId = toast.loading(task.workinglabel, {
                        closeOnClick: true,
                        closeButton: true,
                        draggable: true,
                    });

                    return {
                        storedTask: {
                            id,
                            label: task.label,
                            successlabel: task.successlabel,
                            faillabel: task.faillabel,
                            workinglabel: task.workinglabel,
                            toastId,
                        } satisfies StoredTask,
                        endpoint,
                        method: task.method,
                        taskId: task.id,
                    };
                }),
            );
            setStoredTasks([...getStoredTasks(), ...staged.map((item) => item.storedTask)]);
            for (const task of staged) {
                void fetch(task.endpoint, {
                    method: task.method,
                    headers: { Authorization: `Bearer ${authToken}` },
                })
                    .then((response) => {
                        if (!response.ok) {
                            console.error(
                                `Task request failed: ${task.taskId} (${response.status})`,
                            );
                        }
                    })
                    .catch((error) => console.error(`Task request failed: ${task.taskId}`, error));
            }
        } catch (err) {
            console.error("Todo fetch error:", err);
        } finally {
            stagingBusyRef.current = false;
        }
    }, []);

    const startPolling = useCallback(
        (authToken: string) => {
            if (!intervalRef.current) {
                intervalRef.current = setInterval(() => void pollStatuses(authToken), 5000);
            }
            if (!todoIntervalRef.current) {
                void stageTasks(authToken);
                todoIntervalRef.current = setInterval(() => void stageTasks(authToken), 60_000);
            }
        },
        [pollStatuses, stageTasks],
    );

    useEffect(() => {
        if (loading || !user || !token) return;

        const existing = getStoredTasks();

        if (existing.length) {
            existing.forEach((v, i) => {
                existing[i].toastId = toast.loading(v.workinglabel, {
                    closeOnClick: true,
                    closeButton: true,
                    draggable: true,
                });
            });
            setStoredTasks(existing);
        }

        startPolling(token);

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (todoIntervalRef.current) clearInterval(todoIntervalRef.current);
            intervalRef.current = null;
            todoIntervalRef.current = null;
        };
    }, [loading, user, token, startPolling]);

    return null; // background component, no UI
};
