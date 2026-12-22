import { z } from "zod";
import { all, create, type MathJsInstance } from "mathjs";
import { simplifyExpression, solveEquation } from "mathsteps";

export const algebraInput = z.object({
    expression: z.string().min(1),
    variables: z.record(z.string(), z.number()).default({}),
    action: z.enum(["evaluate", "simplify", "solve"]).default("evaluate"),
    variable: z
        .string()
        .regex(/^[a-zA-Z]$/)
        .default("x"),
});
export const algebraOutput = z.object({
    expression: z.string(),
    value: z.number().optional(),
    solution: z.number().optional(),
    simplified: z.string().optional(),
    steps: z.array(z.string()),
});
export type AlgebraInput = z.input<typeof algebraInput>;

const math: MathJsInstance = create(all);

function solveLinear(expression: string, variable: string): number {
    const [left, right] = expression.split("=");
    if (!left || right === undefined) throw new Error("Solve expressions must contain '='.");
    const difference = math.simplify(`${left}-(${right})`);
    const derivative = math.derivative(difference, variable);
    const coefficient = Number(derivative.evaluate({ [variable]: 0 }));
    const constant = Number(difference.evaluate({ [variable]: 0 }));
    const solution = math.lsolve([[coefficient]], [-constant]) as number[][];
    const value = Number(solution[0]?.[0]);
    if (!Number.isFinite(value))
        throw new Error("This equation does not have one linear solution.");
    return value;
}
export function algebra(input: AlgebraInput) {
    const parsed = algebraInput.parse(input);
    if (parsed.action === "simplify") {
        const mathSteps = simplifyExpression(parsed.expression);
        const simplified =
            mathSteps.at(-1)?.newEquation.ascii() ?? math.simplify(parsed.expression).toString();
        return algebraOutput.parse({
            expression: parsed.expression,
            simplified,
            steps: [
                `Original: ${parsed.expression}`,
                ...mathSteps.map((step) => `${step.changeType}: ${step.newEquation.ascii()}`),
            ],
        });
    }
    if (parsed.action === "solve") {
        const mathSteps = solveEquation(parsed.expression);
        const solution = solveLinear(parsed.expression, parsed.variable);
        return algebraOutput.parse({
            expression: parsed.expression,
            solution,
            steps: mathSteps.map((step) => `${step.changeType}: ${step.newEquation.ascii()}`),
        });
    }
    const node = math.parse(parsed.expression);
    return algebraOutput.parse({
        expression: parsed.expression,
        value: Number(node.evaluate(parsed.variables)),
        steps: [
            `Substitute values: ${JSON.stringify(parsed.variables)}`,
            `Evaluate: ${node.evaluate(parsed.variables)}`,
        ],
    });
}
export default {
    id: "builtin-algebra",
    title: "Algebra calculator",
    description: "Evaluate variables, simplify expressions, and solve equations.",
    category: "mathematics",
    tags: ["algebra", "variables", "linear-equations", "surds"],
    type: "applet" as const,
    frontend: { id: "algebra-frontend", renderer: "algebra" },
    operation: "algebra",
    input: algebraInput,
    output: algebraOutput,
    algebra,
};
