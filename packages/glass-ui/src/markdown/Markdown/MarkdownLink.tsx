import {type ComponentPropsWithoutRef, createContext, useContext} from 'react';
import {useLinkProps} from '../../navigation/NavigationContext';

/**
 * Decides which Markdown links stay in the app: returns the in-app path for `href`, or `null`
 * to open it in a new tab. Without one, every link but a `#fragment` opens in a new tab.
 */
export type MarkdownLinkResolver = (href: string | undefined) => string | null;

export const MarkdownLinkResolverContext = createContext<MarkdownLinkResolver | null>(null);

export const MarkdownLink = ({href, ...props}: ComponentPropsWithoutRef<'a'>) => {
    const resolve = useContext(MarkdownLinkResolverContext);
    const linkProps = useLinkProps();
    const destination = resolve?.(href) ?? null;
    if (destination) {
        const link = linkProps(destination);
        return <a {...props} href={link.href} onClick={link.onClick} />;
    }
    const fragment = href?.startsWith('#');
    return (
        <a
            {...props}
            href={href}
            target={fragment ? undefined : '_blank'}
            rel={fragment ? props.rel : 'noopener noreferrer'}
        />
    );
};
