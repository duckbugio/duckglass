import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {ConfirmDialog} from './ConfirmDialog';

describe('ConfirmDialog', () => {
    it('answers with its two buttons and draws no close control', () => {
        render(
            <ConfirmDialog
                open
                title="Discard changes?"
                confirmLabel="Discard"
                cancelLabel="Keep editing"
                onConfirm={() => undefined}
                onOpenChange={() => undefined}
            />,
        );
        expect(screen.getByRole('button', {name: 'Discard'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Keep editing'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Close'})).toBeNull();
        expect(document.querySelector('.dg-dialog__close')).toBeNull();
    });
});
