import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {
    MobileHeaderPageTitleProvider,
    useActiveMobileHeaderPageTitle,
    useMobileHeaderPageTitle,
} from './mobileHeaderPageTitleContext';

function Header() {
    const title = useActiveMobileHeaderPageTitle();
    return (
        <header>
            <h1>{title?.label ?? 'Chat'}</h1>
            {title?.subtitle ? <p>{title.subtitle}</p> : null}
        </header>
    );
}

function Thread({label, subtitle}: {label: string; subtitle?: string | null}) {
    useMobileHeaderPageTitle(label, subtitle);
    return null;
}

function Screen() {
    const [open, setOpen] = useState(true);
    return (
        <MobileHeaderPageTitleProvider>
            <Header />
            {open ? <Thread label=" Release plan " subtitle="Next run: 14 Nov, 09:00" /> : null}
            <button type="button" onClick={() => setOpen(false)}>
                Back
            </button>
        </MobileHeaderPageTitleProvider>
    );
}

describe('mobile header page title', () => {
    it('heads the screen with the open entity and its status line', () => {
        render(<Screen />);
        expect(screen.getByRole('heading', {name: 'Release plan'})).toBeTruthy();
        expect(screen.getByText('Next run: 14 Nov, 09:00')).toBeTruthy();
    });

    it('returns the route title once the entity closes', () => {
        render(<Screen />);
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        expect(screen.getByRole('heading', {name: 'Chat'})).toBeTruthy();
        expect(screen.queryByText('Next run: 14 Nov, 09:00')).toBeNull();
    });

    it('keeps the route title for a blank name', () => {
        render(
            <MobileHeaderPageTitleProvider>
                <Header />
                <Thread label="   " subtitle="Paused" />
            </MobileHeaderPageTitleProvider>,
        );
        expect(screen.getByRole('heading', {name: 'Chat'})).toBeTruthy();
        expect(screen.queryByText('Paused')).toBeNull();
    });
});
