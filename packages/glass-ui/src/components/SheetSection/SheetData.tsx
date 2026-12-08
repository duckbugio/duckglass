import {t} from '../../intl';
import {CopyTextButton} from '../CopyTextButton/CopyTextButton';
import {SheetSection} from './SheetSection';

import './SheetSection.scss';

/** Deeper than this a value is shown as its JSON text, so a cyclic shape cannot run away. */
const MAX_DEPTH = 4;
/** A value longer than this is read as code: monospace, wrapping, with its own copy button. */
const LONG_VALUE = 32;

type Group = {path: string[]; rows: [string, string][]};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const text = (value: unknown): string => {
    if (value === null) return 'null';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint')
        return String(value);
    return JSON.stringify(value) ?? '';
};

/** The record's values grouped by where they sit: plain values in their object's group. */
function collect(value: Record<string, unknown>, path: string[], groups: Group[]) {
    const group: Group = {path, rows: []};
    groups.push(group);
    for (const [key, entry] of Object.entries(value)) {
        if (isRecord(entry) && path.length < MAX_DEPTH) {
            if (Object.keys(entry).length) collect(entry, [...path, key], groups);
            else group.rows.push([key, Array.isArray(entry) ? '[]' : '{}']);
        } else group.rows.push([key, text(entry)]);
    }
}

/** Parses a JSON text into a record, or returns null when it is not one. */
export function parseSheetData(raw: string | null | undefined): Record<string, unknown> | null {
    if (!raw?.trim()) return null;
    try {
        const value: unknown = JSON.parse(raw);
        return isRecord(value) && Object.keys(value).length ? value : null;
    } catch {
        return null;
    }
}

function DataValue({label, value}: {label: string; value: string}) {
    const long = value.length > LONG_VALUE || value.includes('\n');
    return (
        <div
            className={`dg-sheet-fact dg-sheet-data__row${long ? ' dg-sheet-fact--stacked' : ''}`}
            data-long={long || undefined}
        >
            <span className="dg-sheet-fact__label dg-sheet-data__key">{label}</span>
            <span className="dg-sheet-fact__value dg-sheet-data__value">{value}</span>
            {long ? (
                <CopyTextButton
                    className="dg-sheet-data__copy"
                    size="s"
                    getText={() => value}
                    label={t('common.copy')}
                />
            ) : null}
        </div>
    );
}

/**
 * Raw data of a record as rows of key and value, one group per object it holds (D-SIG-01):
 * nested objects are their own groups named by their path, long values wrap in monospace
 * with a copy button. Not a JSON block.
 */
export function SheetData({title, value}: {title: string; value: Record<string, unknown>}) {
    const groups: Group[] = [];
    collect(value, [], groups);
    return (
        <>
            {groups
                .filter((group) => group.rows.length)
                .map((group) => (
                    <SheetSection
                        key={group.path.join('.')}
                        title={[title, ...group.path].join(' · ')}
                    >
                        {group.rows.map(([key, entry]) => (
                            <DataValue key={key} label={key} value={entry} />
                        ))}
                    </SheetSection>
                ))}
        </>
    );
}
