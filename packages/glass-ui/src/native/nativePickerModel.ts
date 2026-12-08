import {isHTMLTag} from '../lib/dom/guards';
import type {NavigationItem} from '@duckbug/glass-native';
import {nativePickerArtworkIsTemplate} from './nativePickerArtwork';

export type NativePicker = NonNullable<NavigationItem['picker']>;
const QUERY_INPUT = 'input:not([type="checkbox"]):not([type="radio"])';
const OPTIONS =
    'button, input[type="checkbox"], input[type="radio"], .dg-filter-menu__empty, .observability-select__empty';

const optionState = (option: HTMLElement) => {
    if (option.matches('.dg-filter-menu__empty, .observability-select__empty'))
        return {selectionMode: 'action' as const, selected: false, disabled: true};
    if (isHTMLTag(option, 'input')) {
        const choiceMode = option.type === 'radio' ? 'single' : 'multiple';
        return {
            selectionMode: option.getAttribute('role') === 'switch' ? 'toggle' : choiceMode,
            selected: option.checked,
            disabled: option.disabled,
        } as const;
    }
    return {
        selectionMode: option.classList.contains('dg-choice-item')
            ? ('single' as const)
            : ('action' as const),
        selected: option.classList.contains('dg-choice-item--selected'),
        disabled: isHTMLTag(option, 'button')
            ? option.disabled
            : option.getAttribute('aria-disabled') === 'true',
    };
};

const sectionName = (section: HTMLElement | null) =>
    section?.dataset.nativePickerSection ?? section?.getAttribute('aria-label');

const optionTitle = (label: HTMLElement) => {
    const clone = label.cloneNode(true) as HTMLElement;
    clone
        .querySelectorAll('[aria-hidden="true"], [data-ui-avatar], [data-native-picker-subtitle]')
        .forEach((node) => node.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
    return label.getAttribute('aria-label') ?? label.title;
};

/** A second line the option marks for the native menu, such as why it is unavailable. */
const optionSubtitle = (label: HTMLElement) => {
    const text = label.querySelector('[data-native-picker-subtitle]')?.textContent?.trim();
    return text === '' ? undefined : text;
};

const groupName = (group: string | null | undefined, subgroup: string | null, title: string) =>
    [group === title ? undefined : group, subgroup].filter(Boolean).join(' · ') || undefined;

const visibleOptions = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLElement>(`${OPTIONS}, [role="separator"]`)).filter(
        (option) => {
            const hidden = option.closest('[hidden]');
            return !hidden || hidden === root || !root.contains(hidden);
        },
    );

const optionID = (option: HTMLElement, identities: WeakMap<HTMLElement, string>) => {
    const known = identities.get(option);
    if (known) return known;
    const id = crypto.randomUUID();
    identities.set(option, id);
    return id;
};

/** Preserve the rendered names, groups and original React handlers of shared choice controls. */
export function readNativePicker(
    root: HTMLElement,
    title: string,
    multiple: boolean,
    identities: WeakMap<HTMLElement, string>,
    actions: Map<string, HTMLElement>,
    artwork?: (label: HTMLElement) => string | undefined,
) {
    actions.clear();
    const items: NativePicker['items'] = [];
    let previousSection: HTMLElement | null = null;
    let subgroup: string | null = null;
    let separator: HTMLElement | null = null;
    for (const option of visibleOptions(root)) {
        if (option.getAttribute('role') === 'separator') {
            separator = option;
            continue;
        }
        const label = isHTMLTag(option, 'input') ? option.closest('label') : option;
        if (!label) continue;
        const text = optionTitle(label);
        if (!text) continue;
        const id = optionID(option, identities);
        actions.set(id, option);
        const section = option.closest<HTMLElement>('[data-native-picker-section], [role="group"]');
        if (section !== previousSection) subgroup = null;
        previousSection = section;
        if (separator) subgroup = separator.getAttribute('aria-label');
        const group = sectionName(section);
        items.push({
            id,
            title: text,
            subtitle: optionSubtitle(label),
            group: groupName(group, subgroup, title),
            separatorBefore: separator && !separator.hasAttribute('aria-label') ? true : undefined,
            destructive: option.dataset.theme === 'danger' || undefined,
            image: artwork?.(label),
            imageTemplate: nativePickerArtworkIsTemplate(label),
            ...optionState(option),
        });
        separator = null;
    }
    const emptyText = root
        .querySelector('.dg-filter-menu__empty, .observability-select__empty')
        ?.textContent?.trim();
    return {
        title,
        multiple,
        searchable: Boolean(root.querySelector(QUERY_INPUT)) || items.length > 8,
        emptyText,
        items,
    };
}

export function changeNativePickerQuery(root: HTMLElement | null, query: string) {
    const input = root?.querySelector<HTMLInputElement>(QUERY_INPUT);
    if (!input || input.value === query) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, query);
    input.dispatchEvent(new Event('input', {bubbles: true}));
}
