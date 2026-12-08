import {
    type ReactNode,
    createContext,
    useCallback,
    useContext,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {IconSource} from '../lib/icons';

/**
 * The leading control of the phone header (public as `HeaderLead`). By default the header
 * shows Back or the menu; a page may register its own lead (a thread list's drawer button,
 * a custom Back), which replaces Back while it is mounted. The mirror of the header action.
 */
export type MobileHeaderLead = {
    label: string;
    onClick: () => void;
    /** The web icon; the native header button draws its SF Symbol. */
    icon: IconSource;
    backHref?: string;
};

type RegisteredMobileHeaderLead = MobileHeaderLead & {id: string};
type RegisterMobileHeaderLead = (lead: RegisteredMobileHeaderLead) => () => void;

const MobileHeaderLeadRegisterContext = createContext<RegisterMobileHeaderLead | null>(null);
const MobileHeaderLeadValueContext = createContext<MobileHeaderLead | null>(null);

export function MobileHeaderLeadProvider({children}: {children: ReactNode}): ReactNode {
    const [leads, setLeads] = useState<RegisteredMobileHeaderLead[]>([]);

    const register = useCallback<RegisterMobileHeaderLead>((lead) => {
        setLeads((prev) => {
            const index = prev.findIndex((item) => item.id === lead.id);
            if (index === -1) return [...prev, lead];
            const next = [...prev];
            next[index] = lead;
            return next;
        });
        return () => setLeads((prev) => prev.filter((item) => item.id !== lead.id));
    }, []);

    const activeLead = leads.length > 0 ? leads[leads.length - 1] : null;
    const value = useMemo<MobileHeaderLead | null>(
        () =>
            activeLead
                ? {
                      label: activeLead.label,
                      onClick: activeLead.onClick,
                      icon: activeLead.icon,
                      backHref: activeLead.backHref,
                  }
                : null,
        [activeLead],
    );

    return (
        <MobileHeaderLeadRegisterContext.Provider value={register}>
            <MobileHeaderLeadValueContext.Provider value={value}>
                {children}
            </MobileHeaderLeadValueContext.Provider>
        </MobileHeaderLeadRegisterContext.Provider>
    );
}

export function useActiveMobileHeaderLead(): MobileHeaderLead | null {
    return useContext(MobileHeaderLeadValueContext);
}

export function useMobileHeaderLead(lead: MobileHeaderLead | null | undefined): void {
    const id = useId();
    const register = useContext(MobileHeaderLeadRegisterContext);
    const leadRef = useRef(lead);
    const hasLead = Boolean(lead);
    const label = lead?.label;
    const icon = lead?.icon;
    const backHref = lead?.backHref;

    useLayoutEffect(() => {
        leadRef.current = lead;
    }, [lead]);

    useLayoutEffect(() => {
        if (!register || !hasLead || label === undefined || !icon) return undefined;
        return register({
            id,
            label,
            icon,
            backHref,
            onClick: () => leadRef.current?.onClick(),
        });
    }, [register, id, hasLead, label, icon, backHref]);
}
