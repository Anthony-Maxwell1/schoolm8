"use client";

import { twMerge } from "tailwind-merge";

/**
 * Patch specification for a single component style slot.
 * - A string appends/merges classes onto the code-defined default via tailwind-merge.
 * - An object allows removing specific base classes, replacing entirely, or adding/merging classes.
 */
export type StylePatch =
    | string
    | {
          replace?: string;
          add?: string;
          remove?: string[];
      };

export type ComponentStylePatches = Record<string, Record<string, StylePatch>>;

type RegisteredComponent = {
    id: string;
    slots: Record<string, string>;
};

const styleRegistry = new Map<string, RegisteredComponent>();

/**
 * Register a component's code-defined Tailwind/CSS slot classes into the central registry.
 * Developers author styles right in their React component file; themes patch them afterwards.
 */
export function defineComponentStyles<TSlots extends Record<string, string>>(
    componentId: string,
    slots: TSlots,
): TSlots {
    styleRegistry.set(componentId, { id: componentId, slots });
    return slots;
}

/**
 * Return all component style definitions currently registered by application code.
 */
export function getRegisteredComponentStyles(): Record<string, Record<string, string>> {
    const out: Record<string, Record<string, string>> = {};
    for (const [id, entry] of styleRegistry.entries()) {
        out[id] = { ...entry.slots };
    }
    return out;
}

/**
 * Apply a theme or user StylePatch onto a code-defined Tailwind class string.
 */
export function applyStylePatch(baseClasses: string, patch?: StylePatch): string {
    if (!patch) return baseClasses;

    if (typeof patch === "string") {
        return twMerge(baseClasses, patch);
    }

    if (patch.replace !== undefined) {
        return patch.add ? twMerge(patch.replace, patch.add) : patch.replace;
    }

    let next = baseClasses;
    if (patch.remove && patch.remove.length > 0) {
        const toRemove = new Set(patch.remove);
        next = next
            .split(/\s+/)
            .filter((token) => token && !toRemove.has(token))
            .join(" ");
    }

    return patch.add ? twMerge(next, patch.add) : next;
}

/**
 * Resolve all slots for a component by merging its code-defined defaults with any theme patches.
 */
export function resolveComponentStyles<TSlots extends Record<string, string>>(
    componentId: string,
    defaultSlots: TSlots,
    patches?: ComponentStylePatches,
): TSlots {
    if (!styleRegistry.has(componentId)) {
        styleRegistry.set(componentId, { id: componentId, slots: defaultSlots });
    }

    const componentPatch = patches?.[componentId];
    if (!componentPatch) return defaultSlots;

    const resolved = { ...defaultSlots } as Record<string, string>;
    for (const [slot, base] of Object.entries(defaultSlots)) {
        resolved[slot] = applyStylePatch(base, componentPatch[slot]);
    }
    return resolved as TSlots;
}

/**
 * Generate a CSS stylesheet snapshot from the active theme tokens and registered component metadata.
 */
export function generateThemeStylesheet(
    tokens: Record<string, string>,
    colorScheme: "light" | "dark",
): string {
    const tokenLines = Object.entries(tokens)
        .map(([key, value]) => `    ${key}: ${value};`)
        .join("\n");

    return `:root {\n    color-scheme: ${colorScheme};\n${tokenLines}\n}`;
}

