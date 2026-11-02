type ErrorPayload = {
    error?: unknown;
    code?: unknown;
    details?: unknown;
    message?: unknown;
};

const readableErrors: Array<[RegExp, string]> = [
    [
        /quota|rate.?limit|too many requests/i,
        "The AI service is busy or over its current quota. Please wait a moment and try again.",
    ],
    [
        /invalid.?credential|wrong-password|user-not-found|auth\/invalid-credential/i,
        "The email or password is incorrect.",
    ],
    [
        /email.?already.?in.?use|auth\/email-already-in-use/i,
        "That email address is already in use.",
    ],
    [
        /popup-closed-by-user|cancelled-popup-request/i,
        "The sign-in window was closed before sign-in completed.",
    ],
    [
        /network|failed to fetch|offline/i,
        "A network error occurred. Check your connection and try again.",
    ],
];

function text(value: unknown): string {
    return typeof value === "string" ? value : "";
}

export function getClientErrorMessage(
    error: unknown,
    fallback = "Something went wrong. Please try again.",
): string {
    const source: ErrorPayload =
        error && typeof error === "object" ? (error as Error & ErrorPayload) : { message: error };
    const code = text(source.code);
    const message = text(source.message) || text(source.error) || text(source.details);
    const combined = `${code} ${message}`.trim();
    if (!combined) return fallback;
    return readableErrors.find(([pattern]) => pattern.test(combined))?.[1] ?? message;
}

export async function getResponseError(
    response: Response,
    fallback = "The request could not be completed.",
): Promise<string> {
    let payload: ErrorPayload = {};
    let raw = "";
    try {
        const body = await response.text();
        raw = body;
        payload = JSON.parse(body) as ErrorPayload;
    } catch {
        // Non-JSON responses are still parsed below for known provider messages.
    }
    return getClientErrorMessage(
        {
            code: payload.code ?? response.status,
            error: payload.error,
            details: payload.details,
            message: payload.message ?? raw,
        },
        fallback,
    );
}
