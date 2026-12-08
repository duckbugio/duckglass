import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {HeaderActionButton} from './HeaderActionButton';

describe('mobile header action menu', () => {
    it('opens choices beside the header action and invokes the selected item', () => {
        const scan = vi.fn();
        render(
            <HeaderActionButton
                action={{
                    label: 'New connection',
                    onClick: vi.fn(),
                    menuItems: [{id: 'scan', text: 'Scan QR', action: scan}],
                }}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'New connection'}));
        expect(screen.getByText('Scan QR')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Scan QR'));
        expect(scan).toHaveBeenCalledOnce();
    });
});
