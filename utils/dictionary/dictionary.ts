import { z } from "zod";
import sanitizeHtml from "sanitize-html";
export const dictionaryProvider = z.enum(["wiktionary", "dictionaryapi", "merriam-webster"]);
export const dictionaryInput = z.object({
    word: z.string().min(1),
    providers: z.array(dictionaryProvider).min(1).default(["wiktionary"]),
    language: z.string().default("en"),
    apiKeys: z.record(z.string(), z.string()).default({}),
});
export const dictionaryEntry = z.object({
    word: z.string(),
    provider: dictionaryProvider,
    phonetic: z.string().optional(),
    meanings: z.array(
        z.object({
            partOfSpeech: z.string().optional(),
            definitions: z.array(z.string()),
            examples: z.array(z.string()).default([]),
        }),
    ),
});
export const dictionaryOutput = z.object({
    entries: z.array(dictionaryEntry),
    errors: z.array(z.object({ provider: dictionaryProvider, message: z.string() })),
});
export type DictionaryInput = z.input<typeof dictionaryInput>;
async function query(
    provider: z.infer<typeof dictionaryProvider>,
    word: string,
    language: string,
    apiKey?: string,
) {
    if (provider === "wiktionary") {
        const response = await fetch(
            `https://${language}.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`,
        );
        if (!response.ok) throw new Error(`Wiktionary returned ${response.status}.`);
        const data = (await response.json()) as Record<
            string,
            Array<{
                partOfSpeech?: string;
                definitions?: Array<{ definition: string; examples?: Array<{ text: string }> }>;
            }>
        >;
        return Object.entries(data).flatMap(([partOfSpeech, meanings]) =>
            meanings.map((meaning) => ({
                partOfSpeech,
                definitions: (meaning.definitions ?? []).map((item) =>
                    sanitizeHtml(item.definition, { allowedTags: [], allowedAttributes: {} }),
                ),
                examples: (meaning.definitions ?? []).flatMap((item) =>
                    (item.examples ?? [])
                        .map((example) =>
                            sanitizeHtml(example.text, { allowedTags: [], allowedAttributes: {} }),
                        )
                        .filter((example): example is string => Boolean(example)),
                ),
            })),
        );
    }
    if (provider === "dictionaryapi") {
        const response = await fetch(
            `https://api.dictionaryapi.dev/api/v2/entries/${language}/${encodeURIComponent(word)}`,
        );
        if (!response.ok) throw new Error(`Dictionary API returned ${response.status}.`);
        const data = (await response.json()) as Array<{
            phonetic?: string;
            meanings: Array<{
                partOfSpeech?: string;
                definitions: Array<{ definition: string; example?: string }>;
            }>;
        }>;
        return data.flatMap((entry) =>
            entry.meanings.map((meaning) => ({
                partOfSpeech: meaning.partOfSpeech,
                definitions: meaning.definitions.map((item) => item.definition),
                examples: meaning.definitions.flatMap((item) =>
                    item.example?.trim() ? [item.example.trim()] : [],
                ),
            })),
        );
    }
    if (!apiKey) throw new Error("Merriam-Webster requires an API key.");
    throw new Error(
        "Merriam-Webster support requires an application-specific endpoint configuration.",
    );
}
export async function lookupDictionary(input: DictionaryInput) {
    const parsed = dictionaryInput.parse(input);
    const settled = await Promise.allSettled(
        parsed.providers.map(async (provider) => ({
            word: parsed.word,
            provider,
            meanings: await query(provider, parsed.word, parsed.language, parsed.apiKeys[provider]),
        })),
    );
    return dictionaryOutput.parse({
        entries: settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
        errors: settled.flatMap((result, index) =>
            result.status === "rejected"
                ? [
                      {
                          provider: parsed.providers[index],
                          message: String(
                              result.reason instanceof Error
                                  ? result.reason.message
                                  : result.reason,
                          ),
                      },
                  ]
                : [],
        ),
    });
}
export default {
    id: "builtin-dictionary",
    title: "Dictionary",
    description: "Look up definitions from online dictionary sources.",
    category: "language",
    tags: ["dictionary", "definitions", "online", "wiktionary"],
    type: "applet" as const,
    frontend: { id: "dictionary-frontend", renderer: "dictionary" },
    operation: "lookup",
    input: dictionaryInput,
    output: dictionaryOutput,
    lookup: lookupDictionary,
};
