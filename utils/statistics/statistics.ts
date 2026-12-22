import { z } from "zod";
import { all, create, type MathJsInstance } from "mathjs";
export const statisticsInput = z.object({
    values: z.array(z.number().finite()).min(1),
    sample: z.boolean().default(false),
});
export const statisticsOutput = z.object({
    count: z.number(),
    sum: z.number(),
    mean: z.number(),
    median: z.number(),
    mode: z.array(z.number()),
    minimum: z.number(),
    maximum: z.number(),
    range: z.number(),
    variance: z.number(),
    standardDeviation: z.number(),
});
export type StatisticsInput = z.input<typeof statisticsInput>;
const math: MathJsInstance = create(all);

export function statistics(input: StatisticsInput) {
    const { values, sample } = statisticsInput.parse(input);
    const sorted = math.sort(values, (left, right) => left - right) as number[];
    const sum = math.sum(values, 0);
    const mean = math.mean(values, 0);
    const variance = math.variance(values, sample ? "unbiased" : "uncorrected");
    const modeCandidates = (
        math.mode as unknown as (input: number[], dimension: number[]) => number[]
    )(values, [0]);
    const modeFrequency = Math.max(
        ...modeCandidates.map((candidate) => values.filter((value) => value === candidate).length),
    );
    return statisticsOutput.parse({
        count: values.length,
        sum,
        mean,
        median: math.median(sorted),
        mode:
            modeFrequency > 1
                ? modeCandidates.filter(
                      (candidate) =>
                          values.filter((value) => value === candidate).length === modeFrequency,
                  )
                : [],
        minimum: sorted[0],
        maximum: sorted[sorted.length - 1],
        range: sorted[sorted.length - 1] - sorted[0],
        variance,
        standardDeviation: math.std(values, sample ? "unbiased" : "uncorrected"),
    });
}
export default {
    id: "builtin-statistics",
    title: "Statistics",
    description: "Explore distributions, averages, spread, and data summaries.",
    category: "mathematics",
    tags: ["statistics", "mean", "median", "standard-deviation"],
    type: "applet" as const,
    frontend: { id: "statistics-frontend", renderer: "statistics" },
    operation: "statistics",
    input: statisticsInput,
    output: statisticsOutput,
    statistics,
};
