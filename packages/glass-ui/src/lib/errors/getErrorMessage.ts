export const getErrorMessage = (error: unknown): string | undefined => {
    if (error === null || error === undefined) return undefined;
    if (typeof error === 'string') return error || undefined;
    if (error instanceof Error) return error.message || undefined;

    if (typeof error === 'object' && 'message' in error) {
        const maybeMessage = (error as {message?: unknown}).message;
        if (typeof maybeMessage === 'string') return maybeMessage || undefined;
    }

    return undefined;
};
