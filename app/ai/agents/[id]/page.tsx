"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useAuth } from "@/context/authContext";
import { Button, PageSkeleton } from "@/components/ui/components";
import { getClientErrorMessage, getResponseError } from "@/lib/client/errors";
import { formatDateTime } from "@/lib/client/date";

type Agent = {
    id: string;
    name: string;
    instructions: string;
    lastRunAt?: number;
    lastOutput?: string;
    lastError?: string;
    profileIds?: string[];
    trigger?: { type?: string; intervalMinutes?: number };
    system?: boolean;
};

export default function AgentWorkspacePage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const { token, loading } = useAuth();
    const headers = useMemo(() => ({ Authorization: `Bearer ${token ?? ""}` }), [token]);
    const [agent, setAgent] = useState<Agent>();
    const [loadError, setLoadError] = useState("");
    const [input, setInput] = useState("");
    const [name, setName] = useState("");
    const [instructions, setInstructions] = useState("");
    const [profileIds, setProfileIds] = useState<string[]>([]);
    const [trigger, setTrigger] = useState("manual");
    const [intervalMinutes, setIntervalMinutes] = useState(60);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [editError, setEditError] = useState("");
    const { messages, sendMessage, status, error } = useChat({
        transport: new DefaultChatTransport({
            api: "/api/ai/chat",
            headers,
            body: { agentId: id },
        }),
    });
    useEffect(() => {
        if (!token) return;
        let active = true;
        void fetch("/api/ai/agents", { headers })
            .then(async (response) => {
                if (!response.ok)
                    throw new Error(await getResponseError(response, "Unable to load agent."));
                const found = (await response.json()).agents.find((item: Agent) => item.id === id);
                if (!found) throw new Error("Agent not found");
                if (active) {
                    setAgent(found);
                    setName(found.name);
                    setInstructions(found.instructions);
                    setProfileIds(found.profileIds ?? []);
                    setTrigger(found.trigger?.type ?? "manual");
                    setIntervalMinutes(found.trigger?.intervalMinutes ?? 60);
                }
            })
            .catch((error) => {
                if (active) setLoadError(getClientErrorMessage(error, "Unable to load agent."));
            });
        return () => {
            active = false;
        };
    }, [headers, id, token]);
    const save = async () => {
        setSaving(true);
        setEditError("");
        try {
            const response = await fetch("/api/ai/agents", {
                method: "POST",
                headers: { ...headers, "Content-Type": "application/json" },
                body: JSON.stringify({
                    id,
                    name,
                    instructions,
                    profileIds,
                    trigger: { type: trigger, intervalMinutes },
                }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Unable to update agent");
            setAgent((current) =>
                current
                    ? {
                          ...current,
                          name: name.trim(),
                          instructions: instructions.trim(),
                          profileIds,
                          trigger: { type: trigger, intervalMinutes },
                      }
                    : current,
            );
        } catch (error) {
            setEditError(getClientErrorMessage(error, "Unable to update agent."));
        } finally {
            setSaving(false);
        }
    };
    const remove = async () => {
        if (!window.confirm(`Delete "${agent?.name}"? This cannot be undone.`)) return;
        setDeleting(true);
        setEditError("");
        try {
            const response = await fetch(`/api/ai/agents?id=${encodeURIComponent(id)}`, {
                method: "DELETE",
                headers,
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Unable to delete agent");
            router.push("/ai");
        } catch (error) {
            setEditError(getClientErrorMessage(error, "Unable to delete agent."));
            setDeleting(false);
        }
    };
    if (loading) return <PageSkeleton variant="editor" />;
    if (!token) return <main className="p-6">Sign in to open this agent.</main>;
    return (
        <main className="mx-auto max-w-3xl px-6 py-8 text-sm">
            <Link href="/ai" className="text-indigo-600">
                ← Back to AI
            </Link>
            <div className="mt-4 flex items-center justify-between gap-3">
                <h2 className="text-2xl font-semibold">{agent?.name ?? "Agent workspace"}</h2>
                {!agent?.system && (
                    <button
                        type="button"
                        onClick={() => void remove()}
                        disabled={deleting}
                        className="rounded border border-red-300 px-3 py-2 text-xs text-red-600"
                    >
                        {deleting ? "Deleting…" : "Delete agent"}
                    </button>
                )}
            </div>
            <p className="mt-2 text-slate-500">{agent?.instructions}</p>
            {loadError && <p role="alert">{loadError}</p>}
            {!agent?.system && agent && (
                <section className="mt-5 rounded-lg border p-4">
                    <h3 className="font-semibold">Agent settings</h3>
                    <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="mt-3 w-full rounded border p-2"
                        aria-label="Agent name"
                    />
                    <textarea
                        value={instructions}
                        onChange={(event) => setInstructions(event.target.value)}
                        className="mt-2 w-full rounded border p-2"
                        rows={5}
                        aria-label="Agent instructions"
                    />
                    <label className="mt-3 block text-xs">
                        Trigger
                        <select
                            value={trigger}
                            onChange={(event) => setTrigger(event.target.value)}
                            className="ml-2 rounded border p-2"
                        >
                            <option value="manual">Manual only</option>
                            <option value="interval">Time interval</option>
                            <option value="assignment">New assignment</option>
                        </select>
                    </label>
                    {trigger === "interval" && (
                        <label className="mt-3 block text-xs">
                            Interval (minutes)
                            <input
                                type="number"
                                min={5}
                                max={10080}
                                value={intervalMinutes}
                                onChange={(event) => setIntervalMinutes(Number(event.target.value))}
                                className="ml-2 w-24 rounded border p-2"
                            />
                        </label>
                    )}
                    <button
                        type="button"
                        onClick={() => void save()}
                        disabled={saving || !name.trim() || !instructions.trim()}
                        className="mt-4 rounded bg-indigo-600 px-4 py-2 text-xs font-medium text-white"
                    >
                        {saving ? "Saving…" : "Save changes"}
                    </button>
                    {editError && (
                        <p role="alert" className="mt-2 text-red-600">
                            {editError}
                        </p>
                    )}
                </section>
            )}
            {agent?.lastRunAt && (
                <p className="mt-3">Last automatic run: {formatDateTime(agent.lastRunAt)}</p>
            )}
            {agent?.lastError && (
                <p role="alert" className="text-red-600">
                    {agent.lastError}
                </p>
            )}
            {agent?.lastOutput && (
                <section className="mt-4 whitespace-pre-wrap rounded border p-4">
                    <h3 className="font-semibold">Latest automatic result</h3>
                    {agent.lastOutput}
                </section>
            )}
            <div className="my-5 space-y-3" aria-live="polite">
                {messages.map((message) => (
                    <div key={message.id} className="whitespace-pre-wrap rounded border p-3">
                        <strong>{message.role === "user" ? "You" : agent?.name}</strong>
                        {message.parts.map((part, index) =>
                            part.type === "text" ? <p key={index}>{part.text}</p> : null,
                        )}
                    </div>
                ))}
            </div>
            {error && (
                <p role="alert" className="text-red-600">
                    {getClientErrorMessage(error, "The agent request failed.")}
                </p>
            )}
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!input.trim() || !agent) return;
                    void sendMessage({ text: input });
                    setInput("");
                }}
            >
                <label htmlFor="agent-message">Message this agent</label>
                <textarea
                    id="agent-message"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    className="my-2 w-full rounded border p-3"
                    rows={3}
                />
                <Button
                    type="submit"
                    disabled={
                        !agent || !input.trim() || status === "streaming" || status === "submitted"
                    }
                >
                    Send
                </Button>
            </form>
            <p className="mt-3 text-xs text-slate-500">
                Manual conversation lasts for this visit. Automatic runs persist their latest
                result. Triggers run only while the app is open.
            </p>
        </main>
    );
}
