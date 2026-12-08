import type {ReactNode} from 'react';
import {MobileHeaderActionProvider} from './headerActionContext';
import {MobileHeaderLeadProvider} from './headerLeadContext';
import {MobileHeaderTitleProvider} from './mobileHeaderTitleContext';
import {MobileHeaderPageTitleProvider} from './mobileHeaderPageTitleContext';
import {MobileHeaderSlotProvider} from './mobileHeaderSlotContext';
import {MobileToolbarProvider} from './toolbarContext';

/** Composition of all contextual providers of the mobile header (action/lead/title/page title/slot). */
export function MobileHeaderProviders({children}: {children: ReactNode}): ReactNode {
    return (
        <MobileHeaderActionProvider>
            <MobileHeaderLeadProvider>
                <MobileHeaderTitleProvider>
                    <MobileHeaderPageTitleProvider>
                        <MobileHeaderSlotProvider>
                            <MobileToolbarProvider>{children}</MobileToolbarProvider>
                        </MobileHeaderSlotProvider>
                    </MobileHeaderPageTitleProvider>
                </MobileHeaderTitleProvider>
            </MobileHeaderLeadProvider>
        </MobileHeaderActionProvider>
    );
}
