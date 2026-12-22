import { z } from "zod";
import { evaluateExpression } from "../calculator/calculator";
export const graphingCalculatorInput = z.object({
    expressions: z.array(z.string().min(1)),
    xMin: z.number().default(-10),
    xMax: z.number().default(10),
    samples: z.number().int().min(2).max(5000).default(200),
});
export const graphingCalculatorOutput = z.object({
    series: z.array(
        z.object({
            expression: z.string(),
            points: z.array(z.object({ x: z.number(), y: z.number().nullable() })),
        }),
    ),
});
export function graphingCalculator(input: z.input<typeof graphingCalculatorInput>) {
    const parsed = graphingCalculatorInput.parse(input);
    const series = parsed.expressions.map((expression) => ({
        expression,
        points: /^\(\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\)$/.test(expression)
            ? (() => {
                  const [x, y] = expression.replace(/[()]/g, "").split(",").map(Number);
                  return [{ x, y }];
              })()
            : /^\s*x\s*=/.test(expression)
              ? Array.from({ length: parsed.samples }, (_, index) => {
                    const y =
                        parsed.xMin + ((parsed.xMax - parsed.xMin) * index) / (parsed.samples - 1);
                    try {
                        const x = evaluateExpression(
                            expression.replace(/^\s*x\s*=\s*/i, ""),
                            "radians",
                            { y },
                        );
                        return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(x) ? y : null };
                    } catch {
                        return { x: 0, y: null };
                    }
                })
              : Array.from({ length: parsed.samples }, (_, index) => {
                    const x =
                        parsed.xMin + ((parsed.xMax - parsed.xMin) * index) / (parsed.samples - 1);
                    try {
                        const normalized = expression.replace(/^\s*y\s*=\s*/i, "");
                        const y = evaluateExpression(normalized, "radians", { x });
                        return { x, y: Number.isFinite(y) ? y : null };
                    } catch {
                        return { x, y: null };
                    }
                }),
    }));
    return graphingCalculatorOutput.parse({ series });
}
export default {
    id: "builtin-graphing-calculator",
    title: "Graphing calculator",
    description: "Plot functions, points, lines, and equations interactively.",
    category: "mathematics",
    tags: ["graphing", "desmos", "functions", "points", "equations"],
    type: "component" as const,
    frontend: { id: "graphing-calculator-frontend", renderer: "graphing-calculator" },
    operation: "graphingCalculator",
    input: graphingCalculatorInput,
    output: graphingCalculatorOutput,
    graphingCalculator,
};
