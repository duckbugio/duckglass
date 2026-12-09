import {type ReactNode, useState} from 'react';
import {type PageLead, type PageLeadBack, PageLeadBackContext} from '../../layout/pageLeadContext';
import {ToolbarBackLink} from './BackLink';

/**
 * The start of a desktop toolbar on a screen below its section's root: Back to the route's
 * parent and the screen's title, as the phone's navigation bar shows them. A `BackLink` the
 * page put in the same toolbar replaces this Back (its target, label and handler).
 */
export function ToolbarLead({lead, children}: {lead: PageLead; children: ReactNode}) {
    const [back, setBack] = useState<PageLeadBack | null>(null);
    return (
        <>
            <div className="dg-toolbar__lead">
                <ToolbarBackLink to={lead.backHref} {...back} />
                <h1 className="dg-toolbar__title">{lead.title}</h1>
            </div>
            <PageLeadBackContext value={setBack}>{children}</PageLeadBackContext>
        </>
    );
}
