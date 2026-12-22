import { z } from "zod";
export const equationSource = z.enum(["lms", "files", "chat", "notes", "recent"]);
export const equationSearchInput = z.object({
    query: z.string().default(""),
    sources: z.array(equationSource).default(["lms", "files", "chat", "notes", "recent"]),
    limit: z.number().int().min(1).max(100).default(20),
});
export const equationResult = z.object({
    id: z.string(),
    equation: z.string(),
    source: equationSource,
    title: z.string().optional(),
    updatedAt: z.string().optional(),
});
export const equationSearchOutput = z.object({ results: z.array(equationResult) });
export type EquationResult = z.infer<typeof equationResult>;
export type EquationSearchProvider = (
    input: z.infer<typeof equationSearchInput>,
) => Promise<EquationResult[]> | EquationResult[];
export function createEquationSearch(
    providers: Partial<Record<z.infer<typeof equationSource>, EquationSearchProvider>> = {},
) {
    return async (input: z.input<typeof equationSearchInput>) => {
        const parsed = equationSearchInput.parse(input);
        const results = (
            await Promise.all(parsed.sources.map((source) => providers[source]?.(parsed) ?? []))
        ).flat();
        const query = parsed.query.toLowerCase();
        const unique = [
            ...new Map(
                results
                    .filter(
                        (result) =>
                            !query ||
                            result.equation.toLowerCase().includes(query) ||
                            result.title?.toLowerCase().includes(query),
                    )
                    .map((result) => [result.id, result]),
            ).values(),
        ];
        return equationSearchOutput.parse({ results: unique.slice(0, parsed.limit) });
    };
}
export function createRecentEquationStore(
    storage?: Pick<Storage, "getItem" | "setItem">,
    key = "schoolm8:recent-equations",
) {
    let memory: EquationResult[] = [];
    const read = () => {
        if (!storage) return memory;
        try {
            return JSON.parse(storage.getItem(key) ?? "[]") as EquationResult[];
        } catch {
            return [];
        }
    };
    return {
        list: () => read(),
        add: (equation: EquationResult) => {
            const next = [equation, ...read().filter((item) => item.id !== equation.id)].slice(
                0,
                50,
            );
            memory = next;
            storage?.setItem(key, JSON.stringify(next));
            return next;
        },
    };
}
export default {
    id: "builtin-equation-search",
    category: "productivity",
    tags: ["search", "equations", "recent", "lms", "files", "chat"],
    type: "lib" as const,
    api: {
        search: { input: equationSearchInput, output: equationSearchOutput },
        recent: { input: equationSearchInput, output: equationSearchOutput },
    },
};
