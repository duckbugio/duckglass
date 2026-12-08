import {useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {useMediaQuery} from '../../lib/useMediaQuery';
import './DialogPrompt.scss';

export type DialogPromptProps = {
    text: string;
    description?: string;
    typing?: boolean;
    active?: boolean;
    onTypingComplete?: () => void;
};

const PROMPT_COMPLETION_PAUSE_MS = 320;
const DESCRIPTION_START_DELAY_MS = 90;
const PARAGRAPH_TRANSITION_PAUSE_MS = 280;
const LINE_BREAK_PAUSE_MS = 220;
const CHARACTER_RHYTHM_MS = [12, 15, 13, 16] as const;

const splitText = (text: string) => Array.from(text);

const getCharacterDelay = (character: string, index: number): number => {
    if (/\r|\n/u.test(character)) return LINE_BREAK_PAUSE_MS;
    if (/[.!?…]/u.test(character)) return 72;
    if (/[,;:—]/u.test(character)) return 34;
    if (/\s/u.test(character)) return 6;
    return CHARACTER_RHYTHM_MS[index % CHARACTER_RHYTHM_MS.length];
};

const useTypedText = ({
    text,
    active,
    startDelay,
    reducedMotion,
}: {
    text: string;
    active: boolean;
    startDelay: number;
    reducedMotion: boolean;
}) => {
    const characters = useMemo(() => splitText(text), [text]);
    const [visibleCount, setVisibleCount] = useState(0);

    useLayoutEffect(() => {
        setVisibleCount(active && reducedMotion ? characters.length : 0);
    }, [active, characters.length, reducedMotion, text]);

    useEffect(() => {
        if (!active || reducedMotion || visibleCount >= characters.length) return undefined;

        const previousCharacter = visibleCount > 0 ? characters[visibleCount - 1] : '';
        const delay =
            visibleCount === 0
                ? startDelay
                : getCharacterDelay(previousCharacter, visibleCount - 1);
        const timeout = window.setTimeout(() => {
            setVisibleCount((current) => Math.min(current + 1, characters.length));
        }, delay);

        return () => window.clearTimeout(timeout);
    }, [active, characters, reducedMotion, startDelay, visibleCount]);

    return {
        value: characters.slice(0, visibleCount).join(''),
        complete: visibleCount >= characters.length,
    };
};

const TypedLine = ({
    text,
    value,
    typing,
    className,
}: {
    text: string;
    value: string;
    typing: boolean;
    className: string;
}) => (
    <span className={className} aria-hidden="true">
        <span className="dg-dialog-prompt__measure">{text}</span>
        <span className="dg-dialog-prompt__typed">
            {value}
            {typing ? <span className="dg-dialog-prompt__caret" /> : null}
        </span>
    </span>
);

const TypingPrompt = ({
    text,
    description,
    active,
    onTypingComplete,
}: Required<Pick<DialogPromptProps, 'text' | 'active'>> &
    Pick<DialogPromptProps, 'description' | 'onTypingComplete'>) => {
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const descriptionValue = description ?? '';
    const descriptionText = useTypedText({
        text: descriptionValue,
        active,
        startDelay: DESCRIPTION_START_DELAY_MS,
        reducedMotion,
    });
    const promptActive = active && (reducedMotion || descriptionText.complete);
    const prompt = useTypedText({
        text,
        active: promptActive,
        startDelay: PARAGRAPH_TRANSITION_PAUSE_MS,
        reducedMotion,
    });

    useEffect(() => {
        if (!active || !prompt.complete) return undefined;

        const timeout = window.setTimeout(() => {
            onTypingComplete?.();
        }, PROMPT_COMPLETION_PAUSE_MS);

        return () => window.clearTimeout(timeout);
    }, [active, onTypingComplete, prompt.complete]);

    return (
        <div className="dg-dialog-prompt dg-dialog-prompt--typing">
            <span className="dg-dialog-prompt__sr-only">
                {[description, text].filter(Boolean).join(' ')}
            </span>
            {description ? (
                <TypedLine
                    text={description}
                    value={descriptionText.value}
                    typing={active && !reducedMotion && !descriptionText.complete}
                    className="dg-dialog-prompt__description"
                />
            ) : null}
            <TypedLine
                text={text}
                value={prompt.value}
                typing={promptActive && !reducedMotion && !prompt.complete}
                className="dg-dialog-prompt__question"
            />
        </div>
    );
};

export const DialogPrompt = ({
    text,
    description,
    typing = false,
    active = true,
    onTypingComplete,
}: DialogPromptProps) => {
    if (typing) {
        return (
            <TypingPrompt
                text={text}
                description={description}
                active={active}
                onTypingComplete={onTypingComplete}
            />
        );
    }

    return (
        <p className="dg-dialog-prompt">
            <span>{text}</span>
            <span className="dg-dialog-prompt__highlight" aria-hidden="true">
                {text}
            </span>
        </p>
    );
};
