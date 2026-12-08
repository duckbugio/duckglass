import {createRef} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
const material = vi.hoisted(() => ({enabled: false}));
vi.mock('../../lib/useLiquidGlassMaterial', () => ({
    useLiquidGlassMaterial: () => material.enabled,
}));

import {OutlineGlowFieldFrame, OutlineGlowInput} from './OutlineGlowField';
import {isHTMLTag} from '../../lib/dom/guards';

describe('OutlineGlowField', () => {
    it('keeps native input behavior and exposes interaction state', () => {
        const onChange = vi.fn();
        const ref = createRef<HTMLInputElement>();
        const {container} = render(
            <OutlineGlowInput
                ref={ref}
                aria-label="Project name"
                state="typing"
                busy
                action={<button type="button">Send</button>}
                onChange={onChange}
            />,
        );

        const input = screen.getByRole('textbox', {name: 'Project name'});
        fireEvent.change(input, {target: {value: 'DuckBug'}});

        expect(onChange).toHaveBeenCalledOnce();
        expect(ref.current).toBe(input);
        expect(container.querySelector('.dg-outline-glow-field--input')).toHaveAttribute(
            'data-state',
            'typing',
        );
        expect(container.querySelector('.dg-outline-glow-field--input')).toHaveAttribute(
            'aria-busy',
            'true',
        );
    });

    it('supports compound composer content', () => {
        render(
            <OutlineGlowFieldFrame variant="textarea" state="idle">
                <textarea aria-label="Composer" />
                <footer>Context</footer>
            </OutlineGlowFieldFrame>,
        );
        expect(screen.getByRole('textbox', {name: 'Composer'})).toBeInTheDocument();
        expect(screen.getByText('Context')).toBeInTheDocument();
    });

    const Draft = () => (
        <OutlineGlowFieldFrame variant="textarea">
            <textarea aria-label="Draft" defaultValue="Keep this draft" />
        </OutlineGlowFieldFrame>
    );

    it('toggles the shared glass frame without replacing the focused editor', () => {
        const {container, rerender} = render(<Draft />);
        const field = screen.getByRole('textbox', {name: 'Draft'});
        if (!isHTMLTag(field, 'textarea')) throw new Error('Expected a textarea');
        field.focus();
        field.setSelectionRange(5, 9);
        const frame = container.querySelector('.dg-outline-glow-field');
        expect(frame).not.toHaveAttribute('data-glass-material');
        material.enabled = true;
        rerender(<Draft />);
        expect(frame).toHaveAttribute('data-glass-material', 'true');
        expect(field).toHaveFocus();
        expect(field).toHaveValue('Keep this draft');
        expect(field.selectionStart).toBe(5);
        expect(field.selectionEnd).toBe(9);
        material.enabled = false;
        rerender(<Draft />);
        expect(frame).not.toHaveAttribute('data-glass-material');
        expect(screen.getByRole('textbox', {name: 'Draft'})).toBe(field);
    });
});
