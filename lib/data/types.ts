import { z } from "zod";

export const dataType = z.enum([
    "number",
    "formula",
    "dataset",
    "text",
    "date",
    "assignment",
    "note",
    "knowledge",
]);

export const dataValue = z.discriminatedUnion("type", [
    z.object({ type: z.literal("number"), value: z.number(), unit: z.string().optional() }),
    z.object({ type: z.literal("formula"), value: z.string(), result: z.number().optional() }),
    z.object({
        type: z.literal("dataset"),
        value: z.array(z.object({ x: z.number(), y: z.number().nullable().optional() })),
        columns: z.array(z.string()).default(["x", "y"]),
    }),
    z.object({ type: z.literal("text"), value: z.string() }),
    z.object({ type: z.literal("date"), value: z.string() }),
    z.object({
        type: z.literal("assignment"),
        value: z.string(),
        metadata: z.record(z.string(), z.unknown()).optional(),
    }),
    z.object({
        type: z.literal("note"),
        value: z.string(),
        metadata: z.record(z.string(), z.unknown()).optional(),
    }),
    z.object({
        type: z.literal("knowledge"),
        value: z.string(),
        metadata: z.record(z.string(), z.unknown()).optional(),
    }),
]);

export const dataRecord = z.object({
    id: z.string(),
    title: z.string(),
    source: z.string(),
    createdAt: z.number(),
    value: dataValue,
    searchableText: z.string().optional(),
});

export type DataType = z.infer<typeof dataType>;
export type DataValue = z.infer<typeof dataValue>;
export type DataRecord = z.infer<typeof dataRecord>;

export type DataDestination =
    "calculator" | "statistics" | "graphing" | "notes" | "knowledge" | "assignments" | "workspaces";

export type DataTransfer = {
    destination: DataDestination;
    record: DataRecord;
    transferredAt: number;
};
