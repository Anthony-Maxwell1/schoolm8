"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator as CalculatorIcon, Search, Send, Sigma, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button, Card, TextInput } from "@/components/ui/components";
import { resolveUtilityOperation, UtilityModule } from "@/utils";
import graphingCalculator from "@/utils/graphing-calculator/graphing-calculator";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { useDataBus } from "@/context/dataBusContext";
import dynamic from "next/dynamic";
import "mathlive";
import {
    ResponsiveContainer,
    LineChart,
    Line,
    BarChart,
    Bar,
    CartesianGrid,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

type FrontendManifest = Extract<UtilityModule, { type: "applet" | "component" }>;
type FrontendProps = {
    manifest: FrontendManifest;
    onUse?: (label: string, detail: string) => void;
};

type Point = { x: number; y: number | null };
type MathfieldElement = HTMLElement & {
    value: string;
    getValue: (format?: string) => string;
};

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

const fieldClass =
    "w-full rounded-lg border border-(--color-border) bg-(--color-surface) px-3 py-2 text-sm outline-none focus:border-(--color-primary)";

function resolveOperation(manifest: FrontendManifest) {
    const operation = resolveUtilityOperation(manifest);
    if (!operation) throw new Error("This utility does not expose a frontend operation.");
    return operation;
}

function Chart({ points, bars = false }: { points: Point[]; bars?: boolean }) {
    const valid = points.filter((point): point is { x: number; y: number } => point.y !== null);
    if (!valid.length)
        return (
            <p className="text-sm text-(--color-text-secondary)">Run the utility to see a chart.</p>
        );
    return (
        <div className="h-72 w-full rounded-xl bg-(--color-surface) p-3">
            <ResponsiveContainer width="100%" height="100%">
                {bars ? (
                    <BarChart data={valid}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                        <XAxis dataKey="x" stroke="var(--color-text-secondary)" />
                        <YAxis stroke="var(--color-text-secondary)" />
                        <Tooltip />
                        <Bar dataKey="y" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                ) : (
                    <LineChart data={valid}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                        <XAxis dataKey="x" stroke="var(--color-text-secondary)" />
                        <YAxis stroke="var(--color-text-secondary)" />
                        <Tooltip />
                        <Line
                            type="monotone"
                            dataKey="y"
                            stroke="var(--color-primary)"
                            strokeWidth={3}
                            dot={false}
                        />
                    </LineChart>
                )}
            </ResponsiveContainer>
        </div>
    );
}

function CalculatorFrontend({ manifest, onUse }: FrontendProps) {
    const { search, publish, transfer } = useDataBus();
    const [expression, setExpression] = useState("2 + 2");
    const [result, setResult] = useState("");
    const [error, setError] = useState("");
    const [evaluation, setEvaluation] = useState<"order-of-operations" | "sequential">(
        "order-of-operations",
    );
    const [angleUnit, setAngleUnit] = useState<"degrees" | "radians">("degrees");
    const [live, setLive] = useState(false);
    const [mode, setMode] = useState<"regular" | "scientific">("regular");
    const [searchQuery, setSearchQuery] = useState("");
    const matches = search(searchQuery, ["formula", "number"]);
    const keypad =
        mode === "scientific"
            ? [
                  "sin(",
                  "cos(",
                  "tan(",
                  "log(",
                  "ln(",
                  "sqrt(",
                  "pi",
                  "e",
                  "^",
                  "(",
                  ")",
                  "7",
                  "8",
                  "9",
                  "/",
                  "4",
                  "5",
                  "6",
                  "*",
                  "1",
                  "2",
                  "3",
                  "-",
                  "0",
                  ".",
                  "=",
                  "+",
              ]
            : [
                  "(",
                  ")",
                  "%",
                  "AC",
                  "7",
                  "8",
                  "9",
                  "/",
                  "4",
                  "5",
                  "6",
                  "*",
                  "1",
                  "2",
                  "3",
                  "-",
                  "0",
                  ".",
                  "=",
                  "+",
              ];

    const run = async () => {
        try {
            const field = document.querySelector("math-field") as MathfieldElement | null;
            const equation = field?.getValue("ascii-math") ?? expression;
            const output = (await resolveOperation(manifest)({
                equation,
                angleUnit,
                mode,
                evaluation,
                live,
            })) as { value?: number; expression?: string; solution?: number };
            const value = output.value ?? output.solution ?? output.expression ?? "";
            setResult(String(value));
            setError("");
            const formula = publish({
                title: expression,
                source: "calculator",
                searchableText: `${expression} ${value}`,
                value: {
                    type: "formula",
                    value: expression,
                    result: typeof value === "number" ? value : Number(value),
                },
            });
            publish({
                title: `${expression} result`,
                source: "calculator",
                searchableText: expression,
                value: { type: "number", value: Number(value) },
            });
            void formula;
            onUse?.(equation, `= ${value}`);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Unable to evaluate expression.");
        }
    };
    useEffect(() => {
        if (!live || !expression.trim()) return;
        const timer = window.setTimeout(() => void run(), 250);
        return () => window.clearTimeout(timer);
    }, [expression, evaluation, angleUnit, live]);

    return (
        <div className="min-h-[calc(100vh-8rem)] bg-slate-50 p-4 sm:p-6">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="mx-auto w-full max-w-3xl space-y-4">
                    <div className="flex items-center gap-2 text-sm font-medium">
                        <CalculatorIcon size={16} /> Calculator
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-slate-100 p-4 shadow-sm">
                        <div className="rounded-xl bg-white px-4 py-3 shadow-inner">
                            {result && (
                                <p className="text-right text-sm text-slate-400">{result}</p>
                            )}
                            <math-field
                                ref={(element: MathfieldElement | null) => {
                                    const field = element as MathfieldElement | null;
                                    if (field && field.value !== expression)
                                        field.value = expression;
                                }}
                                onInput={(event: FormEvent<HTMLElement>) => {
                                    const field = event.target as MathfieldElement;
                                    setExpression(field.getValue("ascii-math"));
                                }}
                                onKeyDown={(event: KeyboardEvent<HTMLElement>) =>
                                    event.key === "Enter" && run()
                                }
                                virtual-keyboard-mode="onfocus"
                                smart-fence="true"
                                aria-label="Calculator expression"
                                style={{ display: "block", fontSize: "2rem", minHeight: "3.25rem" }}
                            >
                                {expression}
                            </math-field>
                        </div>
                        <div className="mt-4 grid grid-cols-4 gap-2">
                            {keypad.map((key) => (
                                <button
                                    type="button"
                                    key={key}
                                    className={`min-h-11 rounded-xl border border-slate-200 text-sm font-medium shadow-sm transition hover:bg-slate-200 ${["=", "+", "-", "*", "/"].includes(key) ? "bg-blue-50 text-blue-700" : "bg-white"}`}
                                    onClick={() => {
                                        if (key === "=") return void run();
                                        if (key === "AC") return setExpression("");
                                        setExpression((current) => `${current}${key}`);
                                    }}
                                >
                                    {key}
                                </button>
                            ))}
                        </div>
                        <div className="mt-4 flex justify-between gap-2">
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    variant={mode === "regular" ? "primary" : "outline"}
                                    onClick={() => setMode("regular")}
                                >
                                    Regular
                                </Button>
                                <Button
                                    size="sm"
                                    variant={mode === "scientific" ? "primary" : "outline"}
                                    onClick={() => setMode("scientific")}
                                >
                                    Scientific
                                </Button>
                            </div>
                            <Button onClick={run}>{live ? "Update result" : "Calculate"}</Button>
                        </div>
                    </div>
                    {result && (
                        <Card className="p-5">
                            <p className="text-xs text-(--color-text-secondary)">Result</p>
                            <p className="mt-1 text-3xl font-semibold">{result}</p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    leftIcon={<Send size={14} />}
                                    onClick={() => {
                                        const record = search(expression, ["formula", "number"])[0];
                                        if (record) transfer("statistics", record);
                                    }}
                                >
                                    Send to statistics
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const record = search(expression, ["formula", "number"])[0];
                                        if (record) transfer("notes", record);
                                    }}
                                >
                                    Send to notes
                                </Button>
                            </div>
                        </Card>
                    )}
                    {error && <p className="text-sm text-(--color-danger)">{error}</p>}
                </div>
                <aside className="space-y-3 rounded-xl border border-(--color-border) p-3">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                        <Search size={16} /> Formula history
                    </div>
                    <input
                        className={fieldClass}
                        placeholder="Search formulas, titles..."
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                    />
                    <div className="space-y-1">
                        {matches.slice(0, 8).map((record) => (
                            <button
                                key={record.id}
                                className="w-full rounded-lg p-2 text-left hover:bg-(--color-surface)"
                                onClick={() =>
                                    setExpression(
                                        record.value.type === "formula"
                                            ? record.value.value
                                            : String(record.value.value),
                                    )
                                }
                            >
                                <p className="truncate text-sm font-medium">{record.title}</p>
                                <p className="truncate text-xs text-(--color-text-secondary)">
                                    {record.source}
                                </p>
                            </button>
                        ))}
                        {!matches.length && (
                            <p className="p-2 text-xs text-(--color-text-secondary)">
                                No saved formulas yet.
                            </p>
                        )}
                    </div>
                    <div className="border-t border-(--color-border) pt-3">
                        <p className="mb-2 text-sm font-semibold">Calculator options</p>
                        <div className="space-y-2">
                            <label className="block text-xs">
                                Evaluation
                                <select
                                    className={fieldClass}
                                    value={evaluation}
                                    onChange={(event) =>
                                        setEvaluation(event.target.value as typeof evaluation)
                                    }
                                >
                                    <option value="order-of-operations">Order of operations</option>
                                    <option value="sequential">Sequential</option>
                                </select>
                            </label>
                            <label className="block text-xs">
                                Angles
                                <select
                                    className={fieldClass}
                                    value={angleUnit}
                                    onChange={(event) =>
                                        setAngleUnit(event.target.value as typeof angleUnit)
                                    }
                                >
                                    <option value="degrees">Degrees</option>
                                    <option value="radians">Radians</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-2 text-xs">
                                <input
                                    type="checkbox"
                                    checked={live}
                                    onChange={(event) => setLive(event.target.checked)}
                                />{" "}
                                Compute while typing
                            </label>
                        </div>
                    </div>
                    <div className="border-t border-(--color-border) pt-3">
                        <p className="mb-2 text-sm font-semibold">More tools</p>
                        <div className="grid gap-2">
                            <Link
                                className="rounded-lg border border-(--color-border) px-3 py-2 text-sm hover:bg-(--color-surface)"
                                href="/utilities/builtin-statistics"
                            >
                                Statistics
                            </Link>
                            <Link
                                className="rounded-lg border border-(--color-border) px-3 py-2 text-sm hover:bg-(--color-surface)"
                                href="/utilities/builtin-graphing-calculator"
                            >
                                Graphing calculator
                            </Link>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}

function AlgebraFrontend({ manifest, onUse }: FrontendProps) {
    const [expression, setExpression] = useState("2x + 4 = 10");
    const [action, setAction] = useState<"simplify" | "solve" | "evaluate">("solve");
    const [variable, setVariable] = useState("x");
    const [variables, setVariables] = useState("x=3");
    const [output, setOutput] = useState<{
        value?: number;
        solution?: number;
        simplified?: string;
        steps: string[];
    } | null>(null);
    const [error, setError] = useState("");
    const [expandedSteps, setExpandedSteps] = useState<number[]>([]);

    const run = async () => {
        try {
            const scope = Object.fromEntries(
                variables
                    .split(",")
                    .map((item) => item.split("="))
                    .filter(([name, value]) => name && Number.isFinite(Number(value)))
                    .map(([name, value]) => [name.trim(), Number(value)]),
            );
            const next = (await resolveOperation(manifest)({
                expression,
                action,
                variable,
                variables: scope,
            })) as typeof output;
            if (!next) throw new Error("The algebra utility returned no result.");
            setOutput(next);
            setExpandedSteps([]);
            setError("");
            onUse?.(
                expression,
                next.solution !== undefined
                    ? `${variable} = ${next.solution}`
                    : (next.simplified ?? String(next.value)),
            );
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Unable to solve this expression.");
            setOutput(null);
        }
    };
    useEffect(() => {
        if (!expression.trim()) return;
        const timer = window.setTimeout(() => void run(), 350);
        return () => window.clearTimeout(timer);
    }, [expression, action, variable, variables]);

    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
            <div className="space-y-5">
                <div className="flex items-center gap-2 text-sm font-medium">
                    <Sigma size={16} /> Step-by-step algebra
                </div>
                <TextInput
                    label="Expression or equation"
                    value={expression}
                    onChange={(event) => setExpression(event.target.value)}
                />
                <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-sm">
                        Action
                        <select
                            className={fieldClass}
                            value={action}
                            onChange={(event) => setAction(event.target.value as typeof action)}
                        >
                            <option value="solve">Solve</option>
                            <option value="simplify">Simplify</option>
                            <option value="evaluate">Evaluate</option>
                        </select>
                    </label>
                    <TextInput
                        label="Variable"
                        value={variable}
                        onChange={(event) => setVariable(event.target.value)}
                    />
                    <TextInput
                        label="Values (for evaluate)"
                        placeholder="x=3,y=2"
                        value={variables}
                        onChange={(event) => setVariables(event.target.value)}
                    />
                </div>
                <Button onClick={run}>Show steps</Button>
            </div>
            {output && (
                <Card className="space-y-3 p-5 lg:sticky lg:top-4 lg:self-start">
                    <p className="text-sm font-semibold">Solution steps</p>
                    <div className="space-y-2">
                        {[
                            `Start with: ${expression}`,
                            ...output.steps,
                            output.solution !== undefined
                                ? `${variable} = ${output.solution}`
                                : (output.simplified ?? ""),
                        ]
                            .filter(Boolean)
                            .map((step, index) => (
                                <button
                                    key={`${step}-${index}`}
                                    className="w-full rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
                                    onClick={() =>
                                        setExpandedSteps((current) =>
                                            current.includes(index)
                                                ? current.filter((item) => item !== index)
                                                : [...current, index],
                                        )
                                    }
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">
                                            {index + 1}
                                        </span>
                                        <span className="font-mono text-sm">{step}</span>
                                    </div>
                                    {expandedSteps.includes(index) && (
                                        <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-500">
                                            Click to collapse this transformation. This is the exact
                                            step returned by mathsteps.
                                        </p>
                                    )}
                                </button>
                            ))}
                    </div>
                </Card>
            )}
            {error && <p className="text-sm text-(--color-danger)">{error}</p>}
        </div>
    );
}

function StatisticsFrontend({ manifest, onUse }: FrontendProps) {
    const { search, publish, transfer } = useDataBus();
    const [values, setValues] = useState("12, 18, 18, 24, 30");
    const [sample, setSample] = useState(false);
    const [delimiter, setDelimiter] = useState(",");
    const [datasetTitle, setDatasetTitle] = useState("Untitled dataset");
    const [chartType, setChartType] = useState<"bar" | "line" | "pie" | "box">("bar");
    const [savedDatasets, setSavedDatasets] = useState<
        Array<{ name: string; values: string; sample: boolean }>
    >(() => {
        if (typeof window === "undefined") return [];
        return JSON.parse(
            window.localStorage.getItem("schoolm8:statistics-datasets") ?? "[]",
        ) as Array<{ name: string; values: string; sample: boolean }>;
    });
    const [output, setOutput] = useState<{
        mean: number;
        median: number;
        variance: number;
        standardDeviation: number;
        minimum: number;
        maximum: number;
        mode: number[];
    } | null>(null);
    const [error, setError] = useState("");
    const datasets = search("", ["dataset"]);
    const rows = values
        .split(delimiter)
        .map((value, index) => ({ index: index + 1, value: value.trim() }))
        .filter((row) => row.value !== "");
    const updateRow = (index: number, value: string) =>
        setValues(rows.map((row) => (row.index === index ? value : row.value)).join(delimiter));
    const importCsv = (file: File) => {
        const reader = new FileReader();
        reader.onload = () =>
            setValues(
                String(reader.result ?? "")
                    .replace(/\r/g, "")
                    .replace(/\n/g, delimiter),
            );
        reader.readAsText(file);
    };
    const run = async () => {
        try {
            const numbers = values
                .split(delimiter)
                .map((value) => Number(value.trim()))
                .filter(Number.isFinite);
            const next = (await resolveOperation(manifest)({
                values: numbers,
                sample,
            })) as typeof output;
            setOutput(next);
            setError("");
            const record = publish({
                title: datasetTitle,
                source: "statistics",
                searchableText: values,
                value: {
                    type: "dataset",
                    value: numbers.map((value, index) => ({ x: index + 1, y: value })),
                    columns: ["index", "value"],
                },
            });
            transfer("workspaces", record);
            onUse?.(values, `Mean ${next?.mean}`);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Unable to analyse data.");
        }
    };
    const saveDataset = () => {
        const next = [
            { name: datasetTitle.trim() || "Untitled dataset", values, sample },
            ...savedDatasets.filter((item) => item.name !== datasetTitle.trim()),
        ].slice(0, 20);
        setSavedDatasets(next);
        window.localStorage.setItem("schoolm8:statistics-datasets", JSON.stringify(next));
    };
    const deleteDataset = (name: string) => {
        const next = savedDatasets.filter((item) => item.name !== name);
        setSavedDatasets(next);
        window.localStorage.setItem("schoolm8:statistics-datasets", JSON.stringify(next));
    };
    const renameDataset = (name: string) => {
        const nextName = window.prompt("Rename dataset", name)?.trim();
        if (!nextName || nextName === name) return;
        const next = savedDatasets.map((item) =>
            item.name === name ? { ...item, name: nextName } : item,
        );
        setSavedDatasets(next);
        window.localStorage.setItem("schoolm8:statistics-datasets", JSON.stringify(next));
    };
    const chart = useMemo(
        () =>
            values
                .split(delimiter)
                .map((value, index) => ({ x: index + 1, y: Number(value.trim()) }))
                .filter((point) => Number.isFinite(point.y)),
        [values],
    );
    return (
        <div className="grid min-h-[calc(100vh-9rem)] gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)]">
            <section className="border-b border-slate-200 bg-slate-50/70 p-4 lg:border-b-0 lg:border-r lg:p-5">
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Statistics calculator
                        </p>
                        <h2 className="text-xl font-semibold text-slate-950">Data</h2>
                    </div>
                    <Button size="sm" onClick={run}>
                        Analyse
                    </Button>
                </div>
                <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <TextInput
                            label="Dataset name"
                            value={datasetTitle}
                            onChange={(event) => setDatasetTitle(event.target.value)}
                        />
                        <label className="mt-5 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm">
                            Import CSV
                            <input
                                type="file"
                                accept=".csv,text/csv"
                                className="hidden"
                                onChange={(event) =>
                                    event.target.files?.[0] && importCsv(event.target.files[0])
                                }
                            />
                        </label>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-(--color-border)">
                        <table className="w-full text-sm">
                            <thead className="bg-(--color-surface)">
                                <tr>
                                    <th className="px-3 py-2 text-left">Row</th>
                                    <th className="px-3 py-2 text-left">Value</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr
                                        key={row.index}
                                        className="border-t border-(--color-border)"
                                    >
                                        <td className="px-3 py-2 text-(--color-text-secondary)">
                                            {row.index}
                                        </td>
                                        <td className="px-3 py-1">
                                            <input
                                                className="w-full bg-transparent py-1 outline-none"
                                                inputMode="decimal"
                                                value={row.value}
                                                onChange={(event) =>
                                                    updateRow(row.index, event.target.value)
                                                }
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <button
                            className="w-full border-t border-(--color-border) px-3 py-2 text-left text-sm hover:bg-(--color-surface)"
                            onClick={() => setValues(`${values}${delimiter}`)}
                        >
                            + Add value
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <label className="text-sm">
                            Delimiter
                            <select
                                className={fieldClass}
                                value={delimiter}
                                onChange={(event) => setDelimiter(event.target.value)}
                            >
                                <option value=",">Comma</option>
                                <option value={" "}>Space</option>
                                <option value={"\n"}>New line</option>
                            </select>
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={sample}
                                onChange={(event) => setSample(event.target.checked)}
                            />{" "}
                            Sample variance
                        </label>
                    </div>
                    <div className="flex gap-2">
                        <Button onClick={run}>Analyse</Button>
                        <Button variant="outline" onClick={saveDataset}>
                            Save dataset
                        </Button>
                    </div>
                    {(savedDatasets.length > 0 || datasets.length > 0) && (
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Saved datasets
                            </p>
                            <div className="space-y-1">
                                {savedDatasets.map((record) => (
                                    <div key={record.name} className="flex items-center gap-2">
                                        <button
                                            className="min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                                            onClick={() => {
                                                setDatasetTitle(record.name);
                                                setValues(record.values);
                                                setSample(record.sample);
                                            }}
                                        >
                                            {record.name}
                                        </button>
                                        <button
                                            className="text-xs text-red-600"
                                            onClick={() => deleteDataset(record.name)}
                                        >
                                            Delete
                                        </button>
                                        <button
                                            className="text-xs text-blue-600"
                                            onClick={() => renameDataset(record.name)}
                                        >
                                            Rename
                                        </button>
                                    </div>
                                ))}
                                {datasets.slice(0, 4).map((record) => (
                                    <button
                                        key={record.id}
                                        className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100"
                                        onClick={() => {
                                            if (record.value.type === "dataset") {
                                                setValues(
                                                    record.value.value
                                                        .map((point) => point.y ?? "")
                                                        .join(", "),
                                                );
                                            }
                                        }}
                                    >
                                        {record.title}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </section>
            <section className="min-w-0 bg-white p-4 lg:p-6">
                {!output ? (
                    <div className="flex h-full min-h-80 items-center justify-center text-center text-slate-500">
                        <div>
                            <Sigma className="mx-auto mb-3" size={32} />
                            <p>Enter data and choose Analyse to see the summary and chart.</p>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-xs uppercase tracking-wider text-slate-500">
                                    Analysis
                                </p>
                                <h2 className="text-2xl font-semibold text-slate-950">
                                    {datasetTitle}
                                </h2>
                            </div>
                            <label className="text-sm text-slate-600">
                                Chart
                                <select
                                    className={fieldClass}
                                    value={chartType}
                                    onChange={(event) =>
                                        setChartType(event.target.value as typeof chartType)
                                    }
                                >
                                    <option value="bar">Column chart</option>
                                    <option value="line">Line chart</option>
                                    <option value="pie">Pie chart</option>
                                    <option value="box">Box and whisker</option>
                                </select>
                            </label>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {[
                                ["Mean", "x̄ / mean()", output.mean],
                                ["Median", "med()", output.median],
                                [
                                    "Mode",
                                    "mode()",
                                    output.mode.length ? output.mode.join(", ") : "None",
                                ],
                                ["Std. deviation", "σ / std()", output.standardDeviation],
                                ["Variance", "σ² / variance()", output.variance],
                                ["Range", "range()", output.maximum - output.minimum],
                            ].map(([label, formula, value]) => (
                                <Card key={String(label)} className="p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-sm font-semibold text-slate-900">
                                            {label}
                                        </p>
                                        <code className="text-xs text-slate-500">{formula}</code>
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold text-slate-950">
                                        {String(value)}
                                    </p>
                                </Card>
                            ))}
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                            <Plot
                                data={
                                    chartType === "pie"
                                        ? [
                                              {
                                                  type: "pie",
                                                  labels: chart.map((point) => `Value ${point.x}`),
                                                  values: chart.map((point) => point.y),
                                                  hole: 0.35,
                                              },
                                          ]
                                        : chartType === "box"
                                          ? [
                                                {
                                                    type: "box",
                                                    x: chart.map((point) => point.y),
                                                    y: chart.map(() => datasetTitle),
                                                    orientation: "h",
                                                    name: datasetTitle,
                                                    boxpoints: "all",
                                                    jitter: 0.25,
                                                    marker: { color: "#2563eb" },
                                                },
                                            ]
                                          : [
                                                {
                                                    type: chartType === "bar" ? "bar" : "scatter",
                                                    x: chart.map((point) => point.x),
                                                    y: chart.map((point) => point.y),
                                                    mode: "lines+markers",
                                                    marker: { color: "#2563eb" },
                                                    line: { color: "#2563eb" },
                                                },
                                            ]
                                }
                                layout={{
                                    autosize: true,
                                    height: 420,
                                    margin: { l: 50, r: 20, t: 20, b: 45 },
                                    paper_bgcolor: "transparent",
                                    plot_bgcolor: "#f8fafc",
                                    xaxis: {
                                        title: chartType === "box" ? "Value" : "Observation",
                                    },
                                    yaxis: {
                                        title: chartType === "box" ? "" : "Value",
                                        showticklabels: chartType !== "box",
                                    },
                                    showlegend: chartType === "pie",
                                }}
                                config={{ responsive: true, displaylogo: false }}
                                style={{ width: "100%" }}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <p className="mb-2 text-sm font-semibold">Formula reference</p>
                            <p className="text-sm text-slate-600">
                                Use these technical names and symbols with this dataset:{" "}
                                <code>mean(data)</code>, <code>median(data)</code>,{" "}
                                <code>mode(data)</code>, <code>std(data)</code>,{" "}
                                <code>variance(data)</code>, <code>min(data)</code>,{" "}
                                <code>max(data)</code>, <code>sum(data)</code>,{" "}
                                <code>count(data)</code>.
                            </p>
                        </div>
                    </div>
                )}
                {error && <p className="text-sm text-(--color-danger)">{error}</p>}
            </section>
        </div>
    );
}

function GraphFrontend({ manifest, onUse }: FrontendProps) {
    return <GraphingCalculatorFrontend manifest={graphingCalculator} onUse={onUse} />;
}

function GraphingCalculatorFrontend({ manifest, onUse }: FrontendProps) {
    const [expressions, setExpressions] = useState(["sin(x)"]);
    const [series, setSeries] = useState<Array<{ expression: string; points: Point[] }>>([]);
    const [colors, setColors] = useState(["#2563eb", "#dc2626", "#16a34a", "#9333ea"]);
    const [hidden, setHidden] = useState<boolean[]>([]);
    const [warnings, setWarnings] = useState<string[]>([]);
    const [savedGraphs, setSavedGraphs] = useState<Array<{ name: string; expressions: string[] }>>(
        () =>
            typeof window === "undefined"
                ? []
                : (JSON.parse(
                      window.localStorage.getItem("schoolm8:graphing-calculator-saved") ?? "[]",
                  ) as Array<{ name: string; expressions: string[] }>),
    );
    const [graphName, setGraphName] = useState("Untitled graph");
    const [showSaved, setShowSaved] = useState(false);
    const run = async (nextExpressions = expressions) => {
        const output = (await resolveOperation(manifest)({
            expressions: nextExpressions.filter(Boolean),
            xMin: -10,
            xMax: 10,
            samples: 500,
        })) as { series: Array<{ expression: string; points: Point[] }> };
        setSeries(output.series);
        setWarnings(
            output.series.map((item) =>
                item.points.every((point) => point.y === null)
                    ? `Unable to graph ${item.expression}`
                    : "",
            ),
        );
        onUse?.(nextExpressions.join(", "), `${output.series.length} expressions`);
    };
    useEffect(() => {
        const timer = window.setTimeout(() => void run(), 300);
        return () => window.clearTimeout(timer);
    }, [expressions]);
    const saveGraph = () => {
        const next = [
            { name: graphName || "Untitled graph", expressions },
            ...savedGraphs.filter((item) => item.name !== graphName),
        ].slice(0, 12);
        setSavedGraphs(next);
        window.localStorage.setItem("schoolm8:graphing-calculator-saved", JSON.stringify(next));
    };
    return (
        <div className="min-h-[calc(100vh-7rem)] w-full overflow-hidden bg-white">
            <div className="grid min-h-[calc(100vh-7rem)] lg:grid-cols-[21rem_minmax(0,1fr)]">
                <aside className="border-b border-slate-200 bg-white p-3 lg:border-b-0 lg:border-r">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">Expressions</p>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setExpressions((current) => [...current, ""])}
                        >
                            Add
                        </Button>
                    </div>
                    <div className="mb-3 flex gap-2">
                        <input
                            className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
                            value={graphName}
                            onChange={(event) => setGraphName(event.target.value)}
                        />
                        <Button size="sm" onClick={saveGraph}>
                            Save
                        </Button>
                    </div>
                    <button
                        className="mb-3 text-xs text-blue-600"
                        onClick={() => setShowSaved((value) => !value)}
                    >
                        Recent graphs
                    </button>
                    {showSaved && (
                        <div className="mb-3 space-y-1">
                            {savedGraphs.map((graph) => (
                                <button
                                    key={graph.name}
                                    className="block w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
                                    onClick={() => {
                                        setGraphName(graph.name);
                                        setExpressions(graph.expressions);
                                    }}
                                >
                                    {graph.name}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="space-y-2">
                        {expressions.map((value, index) => (
                            <div key={index}>
                                <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
                                    <input
                                        type="color"
                                        className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
                                        value={colors[index % colors.length]}
                                        onChange={(event) =>
                                            setColors((current) =>
                                                current.map((color, colorIndex) =>
                                                    colorIndex === index
                                                        ? event.target.value
                                                        : color,
                                                ),
                                            )
                                        }
                                        aria-label={`Color for expression ${index + 1}`}
                                    />
                                    <button
                                        className="text-xs text-slate-500"
                                        onClick={() =>
                                            setHidden((current) => {
                                                const next = [...current];
                                                next[index] = !next[index];
                                                return next;
                                            })
                                        }
                                    >
                                        {hidden[index] ? "Show" : "Hide"}
                                    </button>
                                    <input
                                        className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
                                        value={value}
                                        onChange={(event) =>
                                            setExpressions((current) =>
                                                current.map((item, itemIndex) =>
                                                    itemIndex === index ? event.target.value : item,
                                                ),
                                            )
                                        }
                                        onKeyDown={(event) => event.key === "Enter" && void run()}
                                        placeholder="y = f(x)"
                                        aria-label={`Expression ${index + 1}`}
                                    />
                                    <button
                                        className="text-slate-400 hover:text-red-600"
                                        onClick={() =>
                                            setExpressions((current) =>
                                                current.filter(
                                                    (_, itemIndex) => itemIndex !== index,
                                                ),
                                            )
                                        }
                                        aria-label={`Delete expression ${index + 1}`}
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                                {warnings[index] && (
                                    <p className="px-2 text-xs text-red-600">{warnings[index]}</p>
                                )}
                            </div>
                        ))}
                    </div>
                    <label className="mt-3 flex items-center gap-2 text-xs">
                        <input type="checkbox" defaultChecked /> Live graph
                    </label>
                    <p className="mt-4 text-xs text-slate-500">
                        Use x as the variable. Pan and zoom the graph directly.
                    </p>
                </aside>
                <div className="h-[calc(100vh-7rem)] min-h-[32rem] min-w-0 bg-white p-0">
                    <Plot
                        data={series
                            .map((item, index) => ({
                                x: item.points.map((point) => point.x),
                                y: item.points.map((point) => point.y),
                                type: "scatter",
                                mode: "lines",
                                name: item.expression,
                                connectgaps: false,
                                line: { width: 2.5, color: colors[index % colors.length] },
                            }))
                            .filter((_, index) => !hidden[index])}
                        layout={{
                            autosize: true,
                            paper_bgcolor: "#ffffff",
                            plot_bgcolor: "#ffffff",
                            margin: { l: 55, r: 20, t: 20, b: 45 },
                            hovermode: "closest",
                            xaxis: {
                                zeroline: true,
                                showgrid: true,
                                gridcolor: "#e5e7eb",
                                automargin: true,
                                color: "#111827",
                            },
                            yaxis: {
                                zeroline: true,
                                showgrid: true,
                                gridcolor: "#e5e7eb",
                                automargin: true,
                                color: "#111827",
                            },
                            legend: { orientation: "h", y: 1.08 },
                        }}
                        useResizeHandler
                        style={{ width: "100%", height: "calc(100vh - 7rem)" }}
                        config={{
                            responsive: true,
                            displaylogo: false,
                            modeBarButtonsToRemove: ["lasso2d", "select2d"],
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

function DictionaryFrontend({ manifest, onUse }: FrontendProps) {
    const [word, setWord] = useState("");
    const [providers, setProviders] = useState<string[]>(["wiktionary", "dictionaryapi"]);
    const [entries, setEntries] = useState<
        Array<{
            provider: string;
            phonetic?: string;
            meanings: Array<{ partOfSpeech?: string; definitions: string[]; examples: string[] }>;
        }>
    >([]);
    const [error, setError] = useState("");
    const [apiKeys, setApiKeys] = useState<Record<string, string>>(() => {
        if (typeof window === "undefined") return {};
        const saved = window.localStorage.getItem("schoolm8:dictionary-api-keys");
        return saved ? (JSON.parse(saved) as Record<string, string>) : {};
    });
    const [expandedProvider, setExpandedProvider] = useState<string | null>(null);
    const run = async () => {
        try {
            const output = (await resolveOperation(manifest)({
                word,
                providers,
                language: "en",
                apiKeys,
            })) as {
                entries: typeof entries;
                errors: Array<{ message: string }>;
            };
            setEntries(output.entries);
            setError(output.errors.map((item) => item.message).join(" "));
            onUse?.(word, `${output.entries.length} sources`);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Lookup failed.");
        }
    };
    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-4">
                <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void run();
                    }}
                >
                    <TextInput
                        aria-label="Word"
                        placeholder="Enter a word"
                        value={word}
                        onChange={(event) => setWord(event.target.value)}
                    />
                    <Button onClick={run}>Look up</Button>
                </form>
                <fieldset className="rounded-xl border border-(--color-border) p-4">
                    <legend className="px-1 text-sm font-medium">Search sources</legend>
                    <div className="flex flex-wrap gap-3 text-sm">
                        {[
                            ["wiktionary", "Wiktionary"],
                            ["dictionaryapi", "Free Dictionary API"],
                            ["merriam-webster", "Merriam-Webster (API key required)"],
                        ].map(([value, label]) => (
                            <label key={value} className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={providers.includes(value)}
                                    onChange={(event) =>
                                        setProviders((current) =>
                                            event.target.checked
                                                ? [...current, value]
                                                : current.filter((item) => item !== value),
                                        )
                                    }
                                />
                                {label}
                            </label>
                        ))}
                    </div>
                </fieldset>
                {entries.length > 0 && (
                    <div className="space-y-3">
                        {entries.map((entry) => (
                            <Card
                                key={entry.provider}
                                className="relative cursor-pointer p-5"
                                onClick={() =>
                                    setExpandedProvider(
                                        expandedProvider === entry.provider ? null : entry.provider,
                                    )
                                }
                            >
                                <div className="flex items-baseline justify-between gap-3">
                                    <h3 className="font-semibold">{entry.provider}</h3>
                                    {entry.phonetic && (
                                        <span className="text-sm text-(--color-text-secondary)">
                                            {entry.phonetic}
                                        </span>
                                    )}
                                </div>
                                {expandedProvider !== entry.provider && (
                                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-xl bg-linear-to-t from-white to-transparent" />
                                )}
                                <div
                                    className={`mt-3 space-y-4 overflow-hidden text-sm transition-all ${expandedProvider === entry.provider ? "max-h-[1000rem]" : "max-h-16"}`}
                                >
                                    {entry.meanings.map((meaning, index) => (
                                        <div key={`${entry.provider}-${index}`}>
                                            <p className="font-medium italic">
                                                {meaning.partOfSpeech}
                                            </p>
                                            <ol className="mt-1 list-decimal space-y-1 pl-5">
                                                {meaning.definitions.map(
                                                    (definition, definitionIndex) => (
                                                        <li
                                                            key={`${definition}-${definitionIndex}`}
                                                        >
                                                            {definition}
                                                            {meaning.examples[definitionIndex] && (
                                                                <p className="mt-1 text-xs text-(--color-text-secondary)">
                                                                    “
                                                                    {
                                                                        meaning.examples[
                                                                            definitionIndex
                                                                        ]
                                                                    }
                                                                    ”
                                                                </p>
                                                            )}
                                                        </li>
                                                    ),
                                                )}
                                            </ol>
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
                {!entries.length && (
                    <p className="text-sm text-(--color-text-secondary)">
                        Choose sources, then look up a word.
                    </p>
                )}
                {error && <p className="text-sm text-(--color-danger)">{error}</p>}
            </div>
            <aside className="h-fit space-y-4 rounded-xl border border-(--color-border) p-4">
                <div>
                    <p className="font-semibold">Dictionary options</p>
                    <p className="mt-1 text-xs text-(--color-text-secondary)">
                        API keys are saved only in this browser.
                    </p>
                </div>
                {["merriam-webster"].map((provider) => (
                    <label key={provider} className="block text-sm">
                        Merriam-Webster API key
                        <input
                            className={fieldClass}
                            type="password"
                            value={apiKeys[provider] ?? ""}
                            onChange={(event) => {
                                const next = { ...apiKeys, [provider]: event.target.value };
                                setApiKeys(next);
                                window.localStorage.setItem(
                                    "schoolm8:dictionary-api-keys",
                                    JSON.stringify(next),
                                );
                            }}
                        />
                    </label>
                ))}
                <p className="text-xs text-(--color-text-secondary)">
                    Select sources above, then look up a word. Click a provider result to expand it;
                    expanding one collapses the others.
                </p>
            </aside>
        </div>
    );
}

const frontendRegistry: Record<string, (props: FrontendProps) => ReactNode> = {
    calculator: (props) => <CalculatorFrontend {...props} />,
    algebra: (props) => <AlgebraFrontend {...props} />,
    statistics: (props) => <StatisticsFrontend {...props} />,
    graphing: (props) => <GraphFrontend {...props} />,
    "graphing-calculator": (props) => <GraphingCalculatorFrontend {...props} />,
    dictionary: (props) => <DictionaryFrontend {...props} />,
};

export function UtilityFrontend({ manifest, onUse }: FrontendProps) {
    const renderer =
        typeof manifest.frontend === "string" ? manifest.frontend : manifest.frontend.renderer;
    const Renderer = frontendRegistry[renderer];
    if (!Renderer)
        return (
            <Card className="p-6">
                <p className="font-medium">Frontend unavailable</p>
                <p className="mt-1 text-sm text-(--color-text-secondary)">
                    No plugin registered a renderer for <code>{renderer}</code>.
                </p>
            </Card>
        );
    return <Renderer manifest={manifest} onUse={onUse} />;
}
