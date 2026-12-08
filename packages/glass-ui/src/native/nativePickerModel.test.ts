import {describe, expect, it} from 'vitest';
import {readNativePicker} from './nativePickerModel';

describe('native picker presentation', () => {
    it('distinguishes switches, checkboxes and single choices', () => {
        const root = document.createElement('div');
        root.innerHTML = `
            <label><input type="checkbox">Author</label>
            <label><input type="radio">All dates</label>
            <div role="separator"></div>
            <label><input type="checkbox" role="switch" checked>My tasks</label>
        `;
        const {items} = readNativePicker(root, 'Filters', true, new WeakMap(), new Map());
        expect(items.map(({selectionMode}) => selectionMode)).toEqual([
            'multiple',
            'single',
            'toggle',
        ]);
        expect(items[2]).toMatchObject({title: 'My tasks', selected: true, separatorBefore: true});
    });

    it('preserves destructive action semantics alongside disabled state and dividers', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<button>Rename</button><div role="separator"></div><button data-theme="danger" disabled>Delete</button>';
        const model = readNativePicker(root, 'Actions', false, new WeakMap(), new Map());
        expect(model.items[0].destructive).toBeUndefined();
        expect(model.items[1]).toMatchObject({
            title: 'Delete',
            selectionMode: 'action',
            destructive: true,
            disabled: true,
            separatorBefore: true,
        });
    });

    it('omits search for short static lists and preserves explicit query fields', () => {
        const root = document.createElement('div');
        root.innerHTML = '<label><input type="checkbox">David</label>';
        expect(readNativePicker(root, 'Assignee', true, new WeakMap(), new Map()).searchable).toBe(
            false,
        );
        const query = document.createElement('input');
        root.prepend(query);
        expect(readNativePicker(root, 'Assignee', true, new WeakMap(), new Map()).searchable).toBe(
            true,
        );
        query.remove();
        for (let i = 0; i < 8; i++) {
            const option = document.createElement('button');
            option.textContent = `Option ${i}`;
            root.append(option);
        }
        expect(readNativePicker(root, 'Assignee', true, new WeakMap(), new Map()).searchable).toBe(
            true,
        );
    });

    it('keeps artwork separate from names and preserves icon-only actions', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<label><input type="checkbox"><span data-ui-avatar>D</span><span>David</span></label><button aria-label="Clear"><svg></svg></button>';
        const actions = new Map<string, HTMLElement>();
        const model = readNativePicker(
            root,
            'Assignee',
            true,
            new WeakMap(),
            actions,
            () => 'data:image/png;base64,artwork',
        );
        expect(model.items.map((item) => item.title)).toEqual(['David', 'Clear']);
        expect(model.items[0]?.image).toBe('data:image/png;base64,artwork');
        expect(actions.size).toBe(2);
    });

    it('does not repeat a picker title in subgroup headings', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<section data-native-picker-section="Assignee"><label><input type="checkbox">David</label><div role="separator" aria-label="AI employees"></div><label><input type="checkbox">Robin</label></section>';
        const model = readNativePicker(root, 'Assignee', true, new WeakMap(), new Map());
        expect(model.items.map((item) => item.group)).toEqual([undefined, 'AI employees']);
    });

    it('preserves separator-only filter choices without adding subgroup headings', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<section data-native-picker-section="Status"><label><input type="checkbox">Open</label><div role="separator"></div><label><input type="checkbox">Not synchronized</label></section>';
        const model = readNativePicker(root, 'Status', true, new WeakMap(), new Map());
        expect(model.items[1]).toMatchObject({
            title: 'Not synchronized',
            separatorBefore: true,
            group: undefined,
        });
    });

    it('does not restore the root heading after a subgroup and an unnamed separator', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<section data-native-picker-section="Assignee"><label><input type="checkbox">David</label><div role="separator" aria-label="AI employees"></div><label><input type="checkbox">Robin</label><div role="separator"></div><label><input type="checkbox">Unassigned</label></section>';
        const model = readNativePicker(root, 'Assignee', true, new WeakMap(), new Map());
        expect(model.items.map((item) => item.group)).toEqual([
            undefined,
            'AI employees',
            undefined,
        ]);
        expect(model.items[2]?.separatorBefore).toBe(true);
    });

    it('keeps the all-projects boundary before the first visible nested project', () => {
        const root = document.createElement('div');
        root.hidden = true;
        root.innerHTML =
            '<button class="dg-choice-item">All projects</button><div role="separator"></div><section><button hidden>Hidden</button><button class="dg-choice-item">Project</button></section>';
        const model = readNativePicker(root, 'Projects', false, new WeakMap(), new Map());
        expect(model.items.map(({title, separatorBefore}) => [title, separatorBefore])).toEqual([
            ['All projects', undefined],
            ['Project', true],
        ]);
    });

    it('preserves unnamed action menu dividers without inventing headings', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<button>Copy</button><div role="separator"></div><button>Resolve</button><button>Ignore</button>';
        const model = readNativePicker(root, 'Actions', false, new WeakMap(), new Map());
        expect(model.items.map((item) => item.separatorBefore)).toEqual([
            undefined,
            true,
            undefined,
        ]);
        expect(model.items.every((item) => item.group === undefined)).toBe(true);
    });
    it('keeps project menu radio choices single and excludes their visual check from the title', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<button class="dg-choice-item dg-choice-item--selected" role="menuitemradio" aria-checked="true">Project<span data-native-picker-decoration aria-hidden="true">✓</span></button>';
        const picker = readNativePicker(root, 'Projects', false, new WeakMap(), new Map());
        expect(picker.multiple).toBe(false);
        expect(picker.items[0]).toMatchObject({
            selectionMode: 'single',
            selected: true,
            title: 'Project',
        });
    });
});

it('carries monochrome intent separately from original avatar pixels', () => {
    const root = document.createElement('div');
    root.innerHTML =
        '<button><span class="lazy-lottie-icon__poster"></span>List</button><button><span data-ui-avatar>A</span>Alice</button>';
    const model = readNativePicker(
        root,
        'View',
        false,
        new WeakMap(),
        new Map(),
        () => 'data:image/png;base64,artwork',
    );
    expect(model.items.map((item) => item.imageTemplate)).toEqual([true, false]);
});
