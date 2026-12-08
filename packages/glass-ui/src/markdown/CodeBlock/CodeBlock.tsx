import type React from 'react';
import {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Prism} from '../../lib/prism';
import {Button, Icon, Tooltip} from '../../core';
import {CircleCheck, Copy} from '../../lib/icons';

import {t} from '../../intl';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

import styles from './CodeBlock.module.scss';

type CodeBlockProps = {
    children?: unknown;
    language?: string;
};

// Payloads above this size run their JSON.stringify on a fresh task so the
// keyboard / scroll don't stall while the main thread serializes a huge
// stack-trace context blob. Below it we stay synchronous to avoid a flash
// of empty content for the common case.
const ASYNC_STRINGIFY_THRESHOLD_BYTES = 32 * 1024;

function approximateSize(value: unknown): number {
    if (typeof value === 'string') return value.length;
    if (value === null || value === undefined) return 0;
    // For objects/arrays we don't know the size up-front; assume "big enough" so
    // JSON.stringify runs off the critical path. Cheap and avoids a second pass.
    return ASYNC_STRINGIFY_THRESHOLD_BYTES + 1;
}

function stringifyToJson(value: unknown): string {
    try {
        return JSON.stringify(value, null, 2) ?? '';
    } catch {
        return '';
    }
}

const CodeBlock: React.FC<CodeBlockProps> = ({children, language = 'javascript'}) => {
    const ref = useRef<HTMLElement>(null);
    const [copied, setCopied] = useState(false);

    // Synchronous initial value for small payloads keeps the UX snappy and
    // prevents a flash of empty content. For large values we only render the
    // serialized text once an async task has produced it (see effect below).
    const initialText = useMemo(() => {
        return approximateSize(children) > ASYNC_STRINGIFY_THRESHOLD_BYTES
            ? ''
            : stringifyToJson(children);
    }, [children]);

    const [text, setText] = useState(initialText);

    useEffect(() => {
        if (approximateSize(children) <= ASYNC_STRINGIFY_THRESHOLD_BYTES) {
            setText(stringifyToJson(children));
            return undefined;
        }

        // Defer the heavy serialize off the click/render frame. We don't need a
        // worker — JSON.stringify is fast enough that a single macrotask hop
        // is sufficient to prevent the blocking visual stall users were seeing
        // on multi-MB stack-trace contexts.
        let cancelled = false;
        const handle = window.setTimeout(() => {
            if (cancelled) return;
            setText(stringifyToJson(children));
        }, 0);
        return () => {
            cancelled = true;
            window.clearTimeout(handle);
        };
    }, [children]);

    // useDeferredValue makes Prism's syntax highlighting low-priority so it
    // doesn't block scrolling/typing while highlighting a long code block.
    const deferredText = useDeferredValue(text);

    useEffect(() => {
        if (!ref.current || !deferredText) return;
        // Prism mutates the DOM in-place; this stays cheap because it runs on
        // the deferred (low-priority) text only.
        Prism.highlightElement(ref.current);
    }, [deferredText]);

    const handleCopy = useCallback(() => {
        if (!text) return;
        navigator.clipboard
            .writeText(text)
            .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
            })
            .catch(() => undefined);
    }, [text]);

    const langClass = `language-${language}`;

    return (
        <div className={styles.root}>
            <Tooltip content={t('common.copyCode')} openDelay={TOOLTIP_OPEN_DELAY}>
                <Button
                    className={styles.copy}
                    size="sm"
                    tone="ghost"
                    disabled={!text}
                    aria-label={t('common.copyCode')}
                    onClick={handleCopy}
                >
                    <Icon data={copied ? CircleCheck : Copy} size={16} />
                </Button>
            </Tooltip>
            <pre className={`${langClass} ${styles.pre}`}>
                <code ref={ref} className={langClass}>
                    {deferredText}
                </code>
            </pre>
        </div>
    );
};

export default CodeBlock;
