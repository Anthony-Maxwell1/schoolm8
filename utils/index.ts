import { z } from "zod";
import calculator from "./calculator/calculator";
import algebra from "./algebra/algebra";
import statistics from "./statistics/statistics";
import graphing from "./graphing/graphing";
import graphingCalculator from "./graphing-calculator/graphing-calculator";
import dictionary from "./dictionary/dictionary";
import equationSearch from "./equation-search/equation-search";

/**
 * A schema-based operation exposed by a utility library.
 */
export interface ApiOperation {
    input: z.ZodTypeAny;
    output: z.ZodTypeAny;
    description?: string;
}

/**
 * API definitions map operation names to input/output schemas.
 */
export type ApiDefinition = Record<string, ApiOperation>;

/**
 * Implementations corresponding to an ApiDefinition.
 */
export type LibraryImplementation<TApi extends ApiDefinition = ApiDefinition> = {
    [TName in keyof TApi]: (
        input: z.input<TApi[TName]["input"]>,
    ) => z.output<TApi[TName]["output"]> | Promise<z.output<TApi[TName]["output"]>>;
};

/**
 * A frontend can be referenced by ID or defined inline.
 */
export interface FrontendDefinition {
    id: string;
    renderer: string;
    props?: Record<string, unknown>;
}

export type Frontend = string | FrontendDefinition;

const schema = z.custom<z.ZodTypeAny>(
    (value) => value instanceof z.ZodType,
    "Expected a Zod schema.",
);

const apiOperation = z.object({
    input: schema,
    output: schema,
    description: z.string().optional(),
});

export const utilityBase = z.object({
    id: z.string().min(1).describe("Unique ID for utility."),
    title: z.string().min(1).optional().describe("Display name for utility."),
    description: z.string().optional().describe("Short display description."),
    category: z.string().min(1).optional().describe("Utility category."),
    tags: z.array(z.string()).default([]).describe("Utility tags."),
});

export const library = utilityBase.extend({
    type: z.literal("lib"),
    api: z.record(z.string(), apiOperation).describe("Operations exposed by the library."),
    lib: z.record(z.string(), z.function()).describe("Implementations of the declared operations."),
});

export const applet = utilityBase.extend({
    type: z.literal("applet"),
    frontend: z
        .union([
            z.string().min(1),
            z.object({
                id: z.string().min(1),
                renderer: z.string().min(1),
                props: z.record(z.string(), z.unknown()).optional(),
            }),
        ])
        .describe("ID of the frontend used by the applet."),
    operation: z.string().min(1).optional().describe("Library operation used by the frontend."),
    input: schema.optional().describe("Applet input schema."),
    output: schema.optional().describe("Applet output schema."),
    externalLibrary: z.string().min(1).optional().describe("ID of an external library."),
    library: library.optional().describe("Optional library exposed by the applet."),
});

export const embed = utilityBase.extend({
    type: z.literal("embed"),
    url: z.string().url().describe("URL of the embedded resource."),
    title: z.string().optional().describe("Embed title."),
    sandbox: z.array(z.string()).default([]).describe("Allowed sandbox features."),
});

export const component = utilityBase.extend({
    type: z.literal("component"),
    frontend: z
        .union([
            z.string().min(1),
            z.object({
                id: z.string().min(1),
                renderer: z.string().min(1),
                props: z.record(z.string(), z.unknown()).optional(),
            }),
        ])
        .describe("Component frontend definition."),
    applet: z.string().min(1).describe("ID of the applet used by the component."),
    operation: z.string().min(1).optional().describe("Library operation used by the frontend."),
});

export const utility = z.discriminatedUnion("type", [library, applet, embed, component]);

export const utilities = z.array(utility);

export type UtilityBase = z.infer<typeof utilityBase>;
export type Library = z.infer<typeof library>;
export type Applet = z.infer<typeof applet>;
export type Embed = z.infer<typeof embed>;
export type Component = z.infer<typeof component>;
export type Utility = z.infer<typeof utility>;
export type Utilities = z.infer<typeof utilities>;

export type UtilityOperation = (input: unknown) => unknown | Promise<unknown>;

export function resolveUtilityOperation(manifest: UtilityModule): UtilityOperation | undefined {
    if (!("operation" in manifest) || !manifest.operation) return undefined;

    const implementation = manifest as UtilityModule & Record<string, unknown>;
    const operation = implementation[manifest.operation];
    if (typeof operation === "function") return operation as UtilityOperation;

    if (manifest.type === "applet") {
        const library = (manifest as { library?: { lib?: Record<string, unknown> } }).library;
        const libraryOperation = library?.lib?.[manifest.operation];
        if (typeof libraryOperation === "function") return libraryOperation as UtilityOperation;
    }

    return undefined;
}

/** Built-in utility modules discovered by the application at runtime. */
export const utilityCatalog = [
    calculator,
    algebra,
    statistics,
    graphing,
    graphingCalculator,
    dictionary,
    equationSearch,
] as const;

export type UtilityModule = (typeof utilityCatalog)[number];

export function parseUtility(value: unknown): Utility {
    return utility.parse(value);
}

export function isUtility(value: unknown): value is Utility {
    return utility.safeParse(value).success;
}

export default {
    calculator,
    algebra,
    statistics,
    graphing,
    graphingCalculator,
    dictionary,
    equationSearch,
    utilityCatalog,
    schemas: {
        utilityBase,
        library,
        applet,
        embed,
        component,
        utility,
        utilities,
    },
    parseUtility,
    isUtility,
};
