"use client";

import type { UIMessage } from "ai";
import { Markdown } from "@/components/ai/Markdown";
import { Button } from "@/components/ui/components";
import { Brain, ChevronDown, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type MessagePart = UIMessage["parts"][number];
type ToolPart = Extract<MessagePart, { type: "dynamic-tool" }> | MessagePart;

export type AIQuestion = {
    question: string;
    options: string[];
};

export type AIMessagePartsProps = {
    parts: UIMessage["parts"];
    showActivity?: boolean;
    isStreaming?: boolean;
    onQuestionAnswer?: (question: string, answer: string) => void;
    onToolApproval?: (approvalId: string, approved: boolean) => void;
};

function isQuestionPart(part: MessagePart): part is MessagePart & {
    type: "data-question";
    data: AIQuestion;
} {
    if (part.type !== "data-question" || !("data" in part)) return false;
    const data = part.data;
    return (
        typeof data === "object" &&
        data !== null &&
        "question" in data &&
        typeof data.question === "string" &&
        "options" in data &&
        Array.isArray(data.options) &&
        data.options.every((option) => typeof option === "string")
    );
}

function toolName(part: ToolPart) {
    return "toolName" in part && typeof part.toolName === "string"
        ? part.toolName
        : part.type.replace(/^tool-/, "");
}

function readableToolName(name: string) {
    return name
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/^fetch /, "Viewed ")
        .replace(/^create /, "Created ")
        .replace(/^update /, "Updated ")
        .replace(/^delete /, "Deleted ");
}

function isActivityPart(part: MessagePart) {
    return (
        part.type === "reasoning" || part.type === "dynamic-tool" || part.type.startsWith("tool-")
    );
}

export function AIMessageParts({
    parts,
    showActivity = false,
    isStreaming = false,
    onQuestionAnswer,
    onToolApproval,
}: AIMessagePartsProps) {
    const activity = parts.filter(isActivityPart);
    const activityStart = parts.findIndex(isActivityPart);
    const activityIsActive =
        activity.some((part) => part.type === "reasoning" && part.state === "streaming") ||
        activity.some(
            (part) =>
                (part.type === "dynamic-tool" || part.type.startsWith("tool-")) &&
                "state" in part &&
                ["input-streaming", "input-available"].includes(String(part.state)),
        );
    const isActive = isStreaming || activityIsActive;
    const startedAt = useRef<number | undefined>(undefined);
    const [elapsedMs, setElapsedMs] = useState(0);

    useEffect(() => {
        if (!showActivity && activity.length === 0) return;
        if (startedAt.current === undefined) startedAt.current = Date.now();
        if (!isActive) {
            setElapsedMs(Date.now() - startedAt.current);
            return;
        }
        const timer = window.setInterval(
            () => setElapsedMs(Date.now() - (startedAt.current ?? Date.now())),
            100,
        );
        return () => window.clearInterval(timer);
    }, [activity.length, isActive, showActivity]);

    const activityLabel = isActive ? "Thinking…" : `Thought for ${(elapsedMs / 1000).toFixed(1)} s`;

    const renderActivity = () => (
        <details className="group mb-3 text-xs">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-[var(--color-text-tertiary)] [&::-webkit-details-marker]:hidden">
                <Brain className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                <span>{activityLabel}</span>
                <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 border-l border-[var(--color-border-subtle)] pl-3 pt-2">
                {activity.length === 0 && (
                    <p className="text-[var(--color-text-tertiary)]">
                        No additional reasoning details were returned for this response.
                    </p>
                )}
                {activity.map((part, index) => {
                    if (part.type === "reasoning") {
                        return (
                            <div
                                key={index}
                                className="border-l-2 border-[var(--color-primary)]/30 pl-3"
                            >
                                <p className="mb-1 flex items-center gap-1.5 font-medium text-[var(--color-text-secondary)]">
                                    <Brain className="h-3 w-3" /> AI thinking
                                </p>
                                <Markdown className="text-[var(--color-text-secondary)]">
                                    {part.text}
                                </Markdown>
                            </div>
                        );
                    }

                    if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
                        const name = toolName(part);
                        const approval =
                            "approval" in part &&
                            part.state === "approval-requested" &&
                            part.approval;
                        if (approval) {
                            return (
                                <div
                                    key={index}
                                    className="rounded-md border border-[var(--color-warning)]/40 bg-[var(--color-warning-light)] p-2"
                                >
                                    <p className="font-medium">Approval required for {name}</p>
                                    <p className="mt-1 text-[var(--color-text-secondary)]">
                                        This action changes or removes your data.
                                    </p>
                                    {onToolApproval && (
                                        <div className="mt-2 flex gap-2">
                                            <Button
                                                size="sm"
                                                onClick={() => onToolApproval(approval.id, true)}
                                            >
                                                Approve
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => onToolApproval(approval.id, false)}
                                            >
                                                Deny
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        }
                        return (
                            <details key={index} className="group/tool rounded-md">
                                <summary className="flex cursor-pointer list-none items-center gap-2 text-[var(--color-text-secondary)] [&::-webkit-details-marker]:hidden">
                                    <Wrench className="h-3 w-3" />
                                    <span>{readableToolName(name)}</span>
                                    <span className="text-[10px] opacity-70">
                                        {"state" in part
                                            ? String(part.state).replaceAll("-", " ")
                                            : "running"}
                                    </span>
                                    <ChevronDown className="ml-auto h-3 w-3 transition-transform group-open/tool:rotate-180" />
                                </summary>
                                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-[var(--color-muted)] p-2 text-[10px]">
                                    {JSON.stringify(part, null, 2)}
                                </pre>
                            </details>
                        );
                    }
                    return null;
                })}
            </div>
        </details>
    );

    return (
        <>
            {showActivity && activityStart === -1 && renderActivity()}
            {parts.map((part, index) => {
                if (index === activityStart) return <div key="activity">{renderActivity()}</div>;
                if (isActivityPart(part)) return null;
                if (part.type === "text") {
                    return <Markdown key={index}>{part.text}</Markdown>;
                }

                if (isQuestionPart(part)) {
                    return (
                        <div
                            key={index}
                            className="my-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3"
                        >
                            <p className="mb-3 font-medium">{part.data.question}</p>
                            <div className="flex flex-wrap gap-2">
                                {part.data.options.map((option) => (
                                    <Button
                                        key={option}
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            onQuestionAnswer?.(part.data.question, option)
                                        }
                                    >
                                        {option}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    );
                }

                return null;
            })}
        </>
    );
}
