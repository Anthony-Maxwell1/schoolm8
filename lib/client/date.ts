const DEFAULT_LOCALE = "en-AU";

export function formatDate(
    value: Date | string | number,
    options: Intl.DateTimeFormatOptions = {},
): string {
    return new Intl.DateTimeFormat(DEFAULT_LOCALE, options).format(new Date(value));
}

export function formatDateTime(value: Date | string | number): string {
    return formatDate(value, {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export function formatTime(value: Date | string | number): string {
    return formatDate(value, {
        hour: "numeric",
        minute: "2-digit",
    });
}

export function isoDate(value = new Date()): string {
    return value.toISOString().slice(0, 10);
}
