import type {ReactNode} from 'react';

/** One gallery section: a heading, an anchor and its demos. */
export function Section({id, title, children}: {id: string; title: string; children: ReactNode}) {
    return (
        <section className="gallery-section" id={id} aria-labelledby={`${id}-title`}>
            <h2 className="gallery-section__title" id={`${id}-title`}>
                {title}
            </h2>
            <div className="gallery-section__body">{children}</div>
        </section>
    );
}

/** One named demo inside a section. */
export function Demo({name, wide, children}: {name: string; wide?: boolean; children: ReactNode}) {
    return (
        <figure className={wide ? 'gallery-demo gallery-demo_wide' : 'gallery-demo'}>
            <figcaption className="gallery-demo__name">{name}</figcaption>
            <div className="gallery-demo__stage">{children}</div>
        </figure>
    );
}
