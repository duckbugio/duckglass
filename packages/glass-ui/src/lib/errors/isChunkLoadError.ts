import {getErrorMessage} from './getErrorMessage';

const getErrorName = (error: unknown): string | undefined => {
    if (!error || typeof error !== 'object') return undefined;
    if (!('name' in error)) return undefined;
    const maybeName = (error as {name?: unknown}).name;
    return typeof maybeName === 'string' ? maybeName : undefined;
};

const CHUNK_ERROR_MESSAGE_PATTERNS: RegExp[] = [
    // Chrome/Firefox-like: "Loading chunk 123 failed."
    /\bloading chunk\b.*\bfailed\b/,
    // Safari/WebKit-like dynamic import failures
    /\bfailed to fetch dynamically imported module\b/,
    /\berror loading dynamically imported module\b/,
    /\bimporting a module script failed\b/,
    /\bunable to preload css\b/,
];

export const isChunkLoadError = (error: unknown): boolean => {
    const name = getErrorName(error);
    if (name?.toLowerCase() === 'chunkloaderror') return true;

    const message = getErrorMessage(error);
    if (!message) return false;

    const normalized = message.toLowerCase();
    return CHUNK_ERROR_MESSAGE_PATTERNS.some((re) => re.test(normalized));
};
