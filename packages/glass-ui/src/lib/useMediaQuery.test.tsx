import {act, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {useMediaQuery} from './useMediaQuery';

const Probe = ({query}: {query: string}) => <span>{String(useMediaQuery(query))}</span>;

afterEach(() => vi.restoreAllMocks());

describe('shared media queries', () => {
    it('uses one native listener for all consumers and keeps updates/remounts live', () => {
        const target = new EventTarget();
        const add = vi.spyOn(target, 'addEventListener');
        const remove = vi.spyOn(target, 'removeEventListener');
        const media = Object.assign(target, {matches: false});
        const matchMedia = vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList);
        const query = '(min-width: 1111px)';
        const tree = (
            <>
                {Array.from({length: 100}, (_, i) => (
                    <Probe key={i} query={query} />
                ))}
            </>
        );
        const view = render(tree);
        expect(matchMedia).toHaveBeenCalledTimes(1);
        expect(add).toHaveBeenCalledTimes(1);
        act(() => {
            media.matches = true;
            target.dispatchEvent(new Event('change'));
        });
        expect(screen.getAllByText('true')).toHaveLength(100);
        view.unmount();
        expect(remove).toHaveBeenCalledTimes(1);
        render(<Probe query={query} />);
        expect(screen.getByText('true')).toBeVisible();
        expect(matchMedia).toHaveBeenCalledTimes(2);
    });

    it('switches subscriptions when a component changes its query', () => {
        const matchMedia = vi.spyOn(window, 'matchMedia');
        const view = render(<Probe query="(min-width: 333px)" />);
        view.rerender(<Probe query="(min-width: 444px)" />);
        expect(matchMedia).toHaveBeenCalledWith('(min-width: 444px)');
    });
});
