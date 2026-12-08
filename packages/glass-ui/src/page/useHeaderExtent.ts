import {useLayoutEffect, useState} from 'react';

export function useHeaderExtent(header: HTMLElement | null | undefined, mobile: boolean) {
    const [extent, setExtent] = useState(0);
    useLayoutEffect(() => {
        if (!header || mobile) {
            setExtent(0);
            return undefined;
        }
        const measure = () =>
            setExtent(
                header.getBoundingClientRect().height +
                    parseFloat(getComputedStyle(header).marginBottom || '0'),
            );
        const observer = new ResizeObserver(measure);
        observer.observe(header);
        measure();
        return () => observer.disconnect();
    }, [header, mobile]);
    return extent;
}
