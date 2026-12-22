import { all, create, type MathJsInstance } from "mathjs";
import { z } from "zod";

export const calculatorInput = z.object({
    equation: z.string().min(1),
    angleUnit: z.enum(["degrees", "radians"]).default("degrees"),
    mode: z.enum(["regular", "scientific"]).default("regular"),
    evaluation: z.enum(["order-of-operations", "sequential"]).default("order-of-operations"),
    live: z.boolean().default(false),
});

export const calculatorOutput = z.object({
    value: z.number().finite(),
    expression: z.string(),
});

export type CalculatorInput = z.input<typeof calculatorInput>;
export type CalculatorOutput = z.infer<typeof calculatorOutput>;
export type AngleUnit = "degrees" | "radians";

const math: MathJsInstance = create(all);

function normalizeMathInput(expression: string): string {
    return expression
        .replace(/\\cdot/g, "*")
        .replace(/\\times/g, "*")
        .replace(/\\div/g, "/")
        .replace(/[∗×⋅]/g, "*")
        .replace(/÷/g, "/")
        .replace(/\\pi/g, "pi")
        .replace(/\\sqrt\{([^{}]+)\}/g, "sqrt($1)")
        .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
        .replace(/[{}]/g, "")
        .replace(/\\left|\\right/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function toRadians(value: number, angleUnit: AngleUnit) {
    return angleUnit === "degrees" ? (value * Math.PI) / 180 : value;
}

function fromRadians(value: number, angleUnit: AngleUnit) {
    return angleUnit === "degrees" ? (value * 180) / Math.PI : value;
}

function scopeFor(angleUnit: AngleUnit, variables: Record<string, number>) {
    return {
        ...variables,
        sin: (value: number) => Math.sin(toRadians(value, angleUnit)),
        cos: (value: number) => Math.cos(toRadians(value, angleUnit)),
        tan: (value: number) => Math.tan(toRadians(value, angleUnit)),
        asin: (value: number) => fromRadians(Math.asin(value), angleUnit),
        acos: (value: number) => fromRadians(Math.acos(value), angleUnit),
        atan: (value: number) => fromRadians(Math.atan(value), angleUnit),
    };
}

function numericResult(value: unknown): number {
    const number = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(number)) throw new Error("The result is not finite.");
    return number;
}

export function evaluateExpression(
    expression: string,
    angleUnit: AngleUnit = "degrees",
    variables: Record<string, number> = {},
): number {
    try {
        return numericResult(
            math.evaluate(normalizeMathInput(expression), scopeFor(angleUnit, variables)),
        );
    } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Unable to evaluate expression.");
    }
}

export function evaluateSequential(expression: string, angleUnit: AngleUnit = "degrees"): number {
    const parts = expression.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 3 || parts.length % 2 === 0)
        return evaluateExpression(expression, angleUnit);

    let value = evaluateExpression(parts[0], angleUnit);
    for (let index = 1; index < parts.length; index += 2) {
        value = evaluateExpression(`${value} ${parts[index]} ${parts[index + 1]}`, angleUnit);
    }
    return value;
}

export function calculate(input: CalculatorInput): CalculatorOutput {
    const parsed = calculatorInput.parse(input);
    const value =
        parsed.evaluation === "sequential"
            ? evaluateSequential(parsed.equation, parsed.angleUnit)
            : evaluateExpression(parsed.equation, parsed.angleUnit);
    return calculatorOutput.parse({ value, expression: parsed.equation });
}

export default {
    id: "builtin-calculator",
    title: "Calculator",
    description: "Library-powered regular and scientific calculations.",
    category: "mathematics",
    tags: ["math", "calculator", "scientific", "equations"],
    type: "applet" as const,
    frontend: { id: "calculator-frontend", renderer: "calculator" },
    operation: "calculate",
    input: calculatorInput,
    output: calculatorOutput,
    calculate,
    evaluateExpression,
};
