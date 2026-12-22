import { z } from "zod";
export const graphTheme = z.enum(["classic", "midnight", "high-contrast", "pastel"]);
export const graphingInput = z.object({
    points: z
        .array(z.object({ x: z.number(), y: z.number(), label: z.string().optional() }))
        .default([]),
    lines: z
        .array(
            z.object({
                points: z.array(z.object({ x: z.number(), y: z.number() })),
                label: z.string().optional(),
                color: z.string().optional(),
            }),
        )
        .default([]),
    theme: graphTheme.default("classic"),
    title: z.string().optional(),
});
export const graphingOutput = z.object({
    svg: z.string(),
    bounds: z.object({ minX: z.number(), maxX: z.number(), minY: z.number(), maxY: z.number() }),
});
export type GraphingInput = z.input<typeof graphingInput>;
export function graph(input: GraphingInput) {
    const parsed = graphingInput.parse(input);
    const all = [...parsed.points, ...parsed.lines.flatMap((line) => line.points)];
    const xs = all.map((point) => point.x),
        ys = all.map((point) => point.y);
    const bounds = {
        minX: Math.min(0, ...(xs.length ? xs : [0])),
        maxX: Math.max(1, ...(xs.length ? xs : [1])),
        minY: Math.min(0, ...(ys.length ? ys : [0])),
        maxY: Math.max(1, ...(ys.length ? ys : [1])),
    };
    const svg = `<svg role="img" aria-label="${parsed.title ?? "Graph"}" data-theme="${parsed.theme}" viewBox="${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}"></svg>`;
    return graphingOutput.parse({ svg, bounds });
}
export default {
    id: "builtin-graphing",
    title: "Graphing",
    description: "Turn points and datasets into themed, shareable graphs.",
    category: "mathematics",
    tags: ["graphing", "charts", "data", "themes"],
    type: "component" as const,
    frontend: { id: "graphing-frontend", renderer: "graphing" },
    operation: "graph",
    input: graphingInput,
    output: graphingOutput,
    graph,
};
