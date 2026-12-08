import {useEffect, useRef, useState} from 'react';

/**
 * Object URLs for the loaded blobs, made again when one more loads (`version`) and revoked
 * with the set they belong to.
 */
export function useObjectUrls(blobs: (Blob | undefined)[], version: string) {
    const [urls, setUrls] = useState(() => new Map<Blob, string>());
    const latest = useRef(blobs);
    latest.current = blobs;
    useEffect(() => {
        const next = new Map<Blob, string>();
        for (const blob of latest.current) if (blob) next.set(blob, URL.createObjectURL(blob));
        setUrls(next);
        return () => {
            for (const url of next.values()) URL.revokeObjectURL(url);
        };
    }, [version]);
    return urls;
}
