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
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}
