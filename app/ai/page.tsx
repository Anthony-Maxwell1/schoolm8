"use client";

import { AIMessageParts } from "@/components/ai/MessageParts";
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/react";
import { useAuth } from "@/context/authContext";
import {
    Sparkles,
    Brain,
    SlidersHorizontal,
    PanelRightClose,
    PanelRightOpen,
    Settings2,
    Ghost,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Select, Textarea } from "@/components/ui/components";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getClientErrorMessage, getResponseError } from "@/lib/client/errors";

type Item = { id: string; name: string; context?: string; instructions?: string; system?: boolean };
type ChatSummary = { id: string; title?: string };

function asItems(value: unknown): Item[] {
    if (Array.isArray(value)) return value as Item[];
    if (!value || typeof value !== "object") return [];
    return Object.entries(value).map(([id, item]) => ({ id, ...(item as Omit<Item, "id">) }));
}

export default function AiPage() {
    const { token, loading } = useAuth();
    const router = useRouter();
    const [temporary, setTemporary] = useState(false);
    const [draftReady, setDraftReady] = useState(false);
    const [commandIndex, setCommandIndex] = useState(0);
    const [commandsHidden, setCommandsHidden] = useState(false);
    const headers = useMemo(() => ({ Authorization: `****** ?? ""}` }), [token]);
    const [chats, setChats] = useState<ChatSummary[]>([]);
    const [profiles, setProfiles] = useState<Item[]>([]);
    const [skills, setSkills] = useState<Item[]>([]);
    const [agents, setAgents] = useState<Item[]>([]);
    const [chatId, setChatId] = useState<string>();
    const [profileId, setProfileId] = useState("ai-choice");
    const [input, setInput] = useState("");
    const [responseMode, setResponseMode] = useState<"details" | "summary" | "count">("details");
    const [dateRange, setDateRange] = useState<"all" | "next-7-days" | "next-30-days">("all");
    const [railOpen, setRailOpen] = useState(true);
    const [loadingChat, setLoadingChat] = useState(false);
    const [workspaceError, setWorkspaceError] = useState<string>();
    const loadVersion = useRef(0);
    const bottom = useRef<HTMLDivElement>(null);
    const activeChat = useRef<string | undefined>(undefined);
    const {
        messages,
        sendMessage,
        setMessages,
        status,
        error,
        stop,
        regenerate,
        clearError,
        addToolApprovalResponse,
    } = useChat({
        transport: new DefaultChatTransport({ api: "/api/ai/chat", headers }),
        onFinish: () => {
            void loadWorkspace().catch((error: unknown) =>
                setWorkspaceError(
                    getClientErrorMessage(error, "Workspace data could not be loaded."),
                ),
            );
        },
    });

    const loadWorkspace = useCallback(async () => {
        const responses = await Promise.all([
            fetch("/api/ai/chats", { headers }),
            fetch("/api/ai/profiles", { headers }),
            fetch("/api/ai/skills", { headers }),
            fetch("/api/ai/agents", { headers }),
        ]);
        for (const response of responses) {
            if (!response.ok)
                throw new Error(
                    await getResponseError(response, "Workspace data could not be loaded."),
                );
        }
        setWorkspaceError(undefined);
        if (responses[0].ok) setChats((await responses[0].json()).chats ?? []);
        if (responses[1].ok) setProfiles(asItems((await responses[1].json()).profiles));
        if (responses[2].ok) setSkills(asItems((await responses[2].json()).skills));
        if (responses[3].ok) setAgents(asItems((await responses[3].json()).agents));
    }, [headers]);

    useEffect(() => {
        if (!token) return;
        const timer = window.setTimeout(
            () =>
                void loadWorkspace().catch((error: unknown) =>
                    setWorkspaceError(
                        getClientErrorMessage(error, "Workspace data could not be loaded."),
                    ),
                ),
            0,
        );
        return () => window.clearTimeout(timer);
    }, [loadWorkspace, token]);

    const openChat = async (id: string) => {
        const version = ++loadVersion.current;
        setLoadingChat(true);
        setWorkspaceError(undefined);
        try {
            const response = await fetch(`/api/ai/chats?id=${encodeURIComponent(id)}`, { headers });
            if (!response.ok)
                throw new Error(await getResponseError(response, "Could not load conversation."));
            const data = await response.json();
            if (version !== loadVersion.current) return;
            setTemporary(false);
            activeChat.current = id;
            setChatId(id);
            setMessages(data.chat?.messages ?? []);
            setProfileId(data.chat?.profileId ?? "ai-choice");
            clearError();
        } catch (error) {
            if (version === loadVersion.current)
                setWorkspaceError(getClientErrorMessage(error, "Could not load conversation."));
        } finally {
            if (version === loadVersion.current) setLoadingChat(false);
        }
    };

    const newChat = (isTemporary = false) => {
        setTemporary(isTemporary);
        ++loadVersion.current;
        setLoadingChat(false);
        activeChat.current = undefined;
        setChatId(undefined);
        setMessages([]);
        clearError();
    };

    useEffect(() => {
        bottom.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, status]);

    const requestBody = (id: string) => ({
        chatId: id,
        temporary,
        profileId: profileId === "ai-choice" ? undefined : profileId,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        aiContext: {
            page: window.location.pathname,
            responseMode,
            dateRange,
        },
    });

    const send = () => {
        if (!input.trim() || loadingChat || (status !== "ready" && status !== "error")) return;
        const id = chatId ?? crypto.randomUUID();
        activeChat.current = id;
        setChatId(id);
        clearError();
        const skillMatch = input.trim().match(/^\/([^\s]+)\s*(.*)$/);
        const requestedSkill = skillMatch
            ? skills.find(
                  (skill) =>
                      skill.name.toLowerCase().replace(/\s+/g, "-") === skillMatch[1].toLowerCase(),
              )
            : undefined;
        const text = requestedSkill
            ? skillMatch?.[2] || `Use the ${requestedSkill.name} skill.`
            : input.trim();
        void sendMessage(
            { text },
            {
                body: {
                    ...requestBody(id),
                    skillId: requestedSkill?.id,
                },
            },
        );
        setInput("");
    };

    const insertAgentPrompt = () => {
        const prompt =
            "Create a system agent for me. Use the available tools, a suitable profile, and relevant skills. Define what it should do and how it should trigger actions. My requirements: ";
        if (
            input.trim() &&
            !window.confirm("Replace the current message with the system-agent prompt?")
        )
            return;
        setInput(prompt);
    };

    const answerQuestion = (_question: string, answer: string) => {
        setInput(answer);
    };

    useEffect(() => {
        if (new URLSearchParams(window.location.search).get("agentPrompt") === "1") {
            const timer = window.setTimeout(
                () =>
                    setInput(
                        "Create a system agent for me. Use available tools, an appropriate profile and relevant skills. Clarify its triggers and permissions. My requirements:\n",
                    ),
                0,
            );
            return () => window.clearTimeout(timer);
        }
    }, []);

    const draftKey = "schoolm8.ai.draft";
    useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                const draft = localStorage.getItem(draftKey);
                if (draft && !new URLSearchParams(window.location.search).has("agentPrompt"))
                    setInput(draft);
            } catch {}
            setDraftReady(true);
        }, 0);
        return () => window.clearTimeout(timer);
    }, []);
    useEffect(() => {
        if (!draftReady || temporary) return;
        try {
            localStorage.setItem(draftKey, input);
        } catch {}
    }, [draftReady, input, temporary]);
    const commandQuery = input.match(/(?:^|\s)\/([^\s]*)$/)?.[1];
    const commands = [
        ...skills.map((item) => ({
            name: item.name,
            kind: "Skill",
            value: "/" + item.name.toLowerCase().replace(/\s+/g, "-") + " ",
        })),
        ...profiles.map((item) => ({ name: item.name, kind: "Profile", value: item.id })),
        { name: "Manage skills", kind: "Page", value: "/ai/skills" },
        { name: "Manage profiles", kind: "Page", value: "/ai/profiles" },
    ]
        .filter(
            (item) =>
                commandQuery !== undefined &&
                item.name.toLowerCase().replace(/\s+/g, "-").includes(commandQuery.toLowerCase()),
        )
        .slice(0, 7);
    const showCommands = !commandsHidden && commandQuery !== undefined && commands.length > 0;
    const selectCommand = (command: (typeof commands)[number]) => {
        if (command.kind === "Page") router.push(command.value);
        else if (command.kind === "Profile") {
            setProfileId(command.value);
            setInput(input.replace(/\/[^\s]*$/, ""));
        } else setInput(input.replace(/\/[^\s]*$/, command.value));
        setCommandsHidden(true);
    };

    if (loading) return <main className="p-6 text-sm">Loading...</main>;
    if (!token) return <main className="p-6 text-sm">Sign in to use the AI assistant.</main>;

    return (
        <main className="flex h-[calc(100dvh-2rem)] min-h-[540px] overflow-hidden bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)]">
            <section className="flex min-w-0 flex-1 flex-col">
                <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
                    <div className="mx-auto max-w-3xl space-y-6">
                        {messages.length === 0 && (
                            <div className="mx-auto flex max-w-lg flex-col items-center pb-5 pt-12 text-center">
                                <div className="mb-3 rounded-xl bg-[var(--color-primary)]/10 p-2.5">
                                    <Sparkles className="h-6 w-6 text-[var(--color-primary)]" />
                                </div>
                                <h2 className="text-xl font-medium">What are we working on?</h2>
                                <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                                    Plan your week, untangle a topic, or turn your notes into
                                    something useful.
                                </p>
                                <div className="mt-5 grid w-full gap-2 sm:grid-cols-2">
                                    {[
                                        "Help me plan my study week",
                                        "Quiz me on a topic",
                                        "Break an assignment into steps",
                                        "Would you like me to help you study?",
                                        "Would you like me to create your schedule?",
                                    ].map((suggestion) => (
                                        <Button
                                            key={suggestion}
                                            variant="outline"
                                            size="sm"
                                            className="justify-start text-left"
                                            onClick={() => setInput(suggestion)}
                                        >
                                            {suggestion}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        )}
                        {messages.map((message) => (
                            <article
                                key={message.id}
                                className={
                                    message.role === "user"
                                        ? "ml-auto max-w-[min(85%,42rem)] rounded-2xl bg-[var(--color-primary)]/10 px-4 py-3"
                                        : "max-w-full py-1"
                                }
                            >
                                <p className="mb-1.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                                    {message.role === "user" ? "You" : "Assistant"}
                                </p>
                                <AIMessageParts
                                    parts={message.parts}
                                    showActivity={
                                        message.role === "assistant" &&
                                        message.id ===
                                            [...messages]
                                                .reverse()
                                                .find((item) => item.role === "assistant")?.id
                                    }
                                    isStreaming={
                                        message.role === "assistant" &&
                                        (status === "streaming" || status === "submitted")
                                    }
                                    onQuestionAnswer={answerQuestion}
                                    onToolApproval={(approvalId, approved) =>
                                        addToolApprovalResponse({ id: approvalId, approved })
                                    }
                                />
                            </article>
                        ))}
                        {status === "submitted" && (
                            <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                                <Brain className="h-3.5 w-3.5 animate-pulse text-[var(--color-primary)]" />
                                Thinking…
                            </div>
                        )}
                        {loadingChat && <p role="status">Loading conversation…</p>}
                        {workspaceError && (
                            <div role="alert" className="text-red-600">
                                {workspaceError}
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        void loadWorkspace().catch((error: Error) =>
                                            setWorkspaceError(
                                                getClientErrorMessage(
                                                    error,
                                                    "Workspace data could not be loaded.",
                                                ),
                                            ),
                                        )
                                    }
                                >
                                    Retry workspace
                                </Button>
                            </div>
                        )}
                        {error && (
                            <p role="alert" className="text-sm text-red-600">
                                {getClientErrorMessage(error, "The AI request failed.")}
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={loadingChat}
                                    onClick={() => {
                                        if (chatId) void regenerate({ body: requestBody(chatId) });
                                    }}
                                >
                                    Retry response
                                </Button>
                            </p>
                        )}
                        <div ref={bottom} />
                    </div>
                </div>
                <div className="w-full border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 pb-4 pt-3 sm:px-8">
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            send();
                        }}
                        className="relative mx-auto max-w-3xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 shadow-[var(--shadow-sm)] focus-within:border-[var(--color-focus)] focus-within:shadow-[var(--shadow-focus)]"
                    >
                        {showCommands && (
                            <div
                                role="listbox"
                                aria-label="Slash commands"
                                className="absolute bottom-full left-0 z-30 mb-3 w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1.5 shadow-lg"
                            >
                                {commands.map((command, index) => (
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={index === commandIndex % commands.length}
                                        key={command.kind + command.value}
                                        onClick={() => selectCommand(command)}
                                        className={
                                            "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm " +
                                            (index === commandIndex % commands.length
                                                ? "bg-[var(--color-primary)]/10"
                                                : "hover:bg-[var(--color-primary)]/5")
                                        }
                                    >
                                        <span>{command.name}</span>
                                        <span className="text-xs text-[var(--color-text-secondary)]">
                                            {command.kind}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                        <Textarea
                            aria-label="Message assistant"
                            placeholder="Ask anything about your schoolwork…"
                            rows={2}
                            disabled={loadingChat}
                            onKeyDown={(event) => {
                                if (
                                    showCommands &&
                                    ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(
                                        event.key,
                                    )
                                ) {
                                    event.preventDefault();
                                    if (event.key === "Escape") setCommandsHidden(true);
                                    else if (event.key === "ArrowDown")
                                        setCommandIndex((index) => (index + 1) % commands.length);
                                    else if (event.key === "ArrowUp")
                                        setCommandIndex(
                                            (index) =>
                                                (index + commands.length - 1) % commands.length,
                                        );
                                    else selectCommand(commands[commandIndex % commands.length]);
                                    return;
                                }
                                if (
                                    event.key === "Enter" &&
                                    !event.shiftKey &&
                                    !event.nativeEvent.isComposing
                                ) {
                                    event.preventDefault();
                                    send();
                                }
                            }}
                            value={input}
                            onChange={(event) => {
                                setInput(event.target.value);
                                setCommandsHidden(false);
                                setCommandIndex(0);
                            }}
                            className="!min-h-[42px] !h-[42px] max-h-48 resize-y !rounded-none !border-0 !bg-transparent !px-2 !py-2 text-sm !shadow-none focus:!ring-0"
                        />
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                            <Select
                                aria-label="Conversation profile"
                                value={profileId}
                                className="!border-0 !bg-transparent !py-1 text-xs !shadow-none"
                                onChange={(event) =>
                                    event.target.value === "manage"
                                        ? router.push("/ai/profiles")
                                        : setProfileId(event.target.value)
                                }
                                options={[
                                    { value: "ai-choice", label: "AI Choice" },
                                    ...profiles.map((profile) => ({
                                        value: profile.id,
                                        label: profile.name,
                                    })),
                                    { value: "manage", label: "Manage profiles…" },
                                ]}
                            />
                            <Select
                                aria-label="Response detail"
                                value={responseMode}
                                className="!border-0 !bg-transparent !py-1 text-xs !shadow-none"
                                onChange={(event) =>
                                    setResponseMode(
                                        event.target.value as "details" | "summary" | "count",
                                    )
                                }
                                options={[
                                    { value: "details", label: "Details" },
                                    { value: "summary", label: "Summary" },
                                    { value: "count", label: "Count only" },
                                ]}
                            />
                            <Select
                                aria-label="Date scope"
                                value={dateRange}
                                className="!border-0 !bg-transparent !py-1 text-xs !shadow-none"
                                onChange={(event) =>
                                    setDateRange(
                                        event.target.value as
                                            | "all"
                                            | "next-7-days"
                                            | "next-30-days",
                                    )
                                }
                                options={[
                                    { value: "all", label: "Any date" },
                                    { value: "next-7-days", label: "Next 7 days" },
                                    { value: "next-30-days", label: "Next 30 days" },
                                ]}
                            />
                            {temporary && (
                                <span className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                                    <Ghost className="h-3 w-3" />
                                    Temporary
                                </span>
                            )}
                            <Link
                                href="/ai/skills"
                                className="mr-auto flex items-center gap-1 text-xs text-[var(--color-text-secondary)]"
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                Skills
                            </Link>
                            <Link
                                href="/settings/ai"
                                aria-label="AI settings"
                                title="AI settings"
                                className="rounded-md p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-primary)]/10"
                            >
                                <Settings2 className="h-4 w-4" />
                            </Link>
                            {status === "streaming" || status === "submitted" ? (
                                <Button size="sm" type="button" onClick={() => void stop()}>
                                    Stop
                                </Button>
                            ) : (
                                <Button
                                    size="sm"
                                    disabled={loadingChat || !input.trim()}
                                    type="submit"
                                >
                                    Send
                                </Button>
                            )}
                        </div>
                    </form>
                </div>
            </section>
            <aside
                className={
                    (railOpen ? "w-64" : "w-12") +
                    " flex shrink-0 flex-col border-l border-[var(--color-border-subtle)] transition-[width]"
                }
            >
                <div className="flex items-center justify-between p-3">
                    {railOpen && (
                        <span className="text-xs text-[var(--color-text-secondary)]">
                            Conversations
                        </span>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        aria-label={railOpen ? "Collapse sidebar" : "Expand sidebar"}
                        leftIcon={
                            railOpen ? (
                                <PanelRightClose className="h-4 w-4" />
                            ) : (
                                <PanelRightOpen className="h-4 w-4" />
                            )
                        }
                        onClick={() => setRailOpen(!railOpen)}
                    />
                </div>
                {railOpen && (
                    <>
                        <div className="flex items-center gap-1 px-3 pb-3">
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                disabled={status === "streaming" || status === "submitted"}
                                onClick={() => newChat()}
                            >
                                + Create chat
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                iconOnly
                                aria-label="Start temporary chat"
                                title="Temporary chat — not saved to history"
                                leftIcon={<Ghost className="h-4 w-4" />}
                                onClick={() => newChat(true)}
                            />
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto px-3">
                            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                                Recent conversations
                            </p>
                            {chats.length === 0 && (
                                <p className="text-xs text-[var(--color-text-secondary)]">
                                    Your conversations will appear here.
                                </p>
                            )}
                            {chats.map((chat) => (
                                <Button
                                    key={chat.id}
                                    variant="ghost"
                                    size="sm"
                                    className="mb-1 w-full justify-start truncate"
                                    disabled={
                                        loadingChat ||
                                        status === "streaming" ||
                                        status === "submitted"
                                    }
                                    aria-current={chatId === chat.id ? "page" : undefined}
                                    onClick={() => void openChat(chat.id)}
                                >
                                    {chat.title || "New chat"}
                                </Button>
                            ))}
                        </div>
                        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-[var(--color-border-subtle)] p-3">
                            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                                System agents
                            </p>
                            {agents.map((agent) => (
                                <Link
                                    key={agent.id}
                                    href={"/ai/agents/" + agent.id}
                                    className="mb-1 block rounded-md px-2 py-2 text-xs hover:bg-[var(--color-primary)]/5"
                                >
                                    {agent.name}
                                </Link>
                            ))}
                            <div className="mt-2 flex items-center gap-2">
                                <Link
                                    href="/ai/agents/new"
                                    className="flex-1 rounded-md border border-[var(--color-border-subtle)] px-3 py-2 text-xs"
                                >
                                    + Create system agent
                                </Link>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    iconOnly
                                    aria-label="Draft a system agent with AI"
                                    title="Describe an agent in chat"
                                    leftIcon={<Sparkles className="h-4 w-4" />}
                                    onClick={insertAgentPrompt}
                                />
                            </div>
                            <p className="mt-2 text-[10px] text-[var(--color-text-secondary)]">
                                Automations run while this app is open.
                            </p>
                        </div>
                    </>
                )}
            </aside>
        </main>
    );
}
