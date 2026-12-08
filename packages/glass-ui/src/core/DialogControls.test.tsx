import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {DialogControls} from './dialogParts';

describe('DialogControls', () => {
    it('puts Back beside the close control in a nested step', () => {
        const onBack = vi.fn();
        const onClose = vi.fn();
        render(<DialogControls sheet backButton onBack={onBack} onClose={onClose} />);
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        expect(onBack).toHaveBeenCalledOnce();
        expect(screen.getByRole('button', {name: 'Back'})).toHaveClass('dg-dialog__back');
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(onClose).toHaveBeenCalledOnce();
        expect(screen.getByRole('button', {name: 'Close'})).toHaveClass('dg-dialog__close');
    });

    it('turns the one control into Back for a flow without a separate step', () => {
        const onClose = vi.fn();
        render(<DialogControls sheet={false} backButton onClose={onClose} />);
        expect(screen.getAllByRole('button')).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        expect(onClose).toHaveBeenCalledOnce();
    });

    it('closes with the close control when no step is shown', () => {
        render(<DialogControls sheet onBack={() => undefined} onClose={() => undefined} />);
        expect(screen.getAllByRole('button')).toHaveLength(1);
        expect(screen.getByRole('button', {name: 'Close'})).toBeInTheDocument();
    });
});
