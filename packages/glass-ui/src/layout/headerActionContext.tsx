import {
    type ComponentProps,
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
import type {DropdownMenu} from '../core/DropdownMenu';
import type {IconSource} from '../lib/icons';

/** A page's action in the phone header (public as `HeaderAction`). */
export type MobileHeaderAction = {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    /** The button's icon, a plus when absent; the native header button draws its SF Symbol. */
    icon?: IconSource;
    menuItems?: ComponentProps<typeof DropdownMenu>['items'];
};

type RegisteredMobileHeaderAction = MobileHeaderAction & {
    id: string;
};

type RegisterMobileHeaderAction = (action: RegisteredMobileHeaderAction) => () => void;

const MobileHeaderActionRegisterContext = createContext<RegisterMobileHeaderAction | null>(null);
const MobileHeaderActionValueContext = createContext<MobileHeaderAction | null>(null);

export function MobileHeaderActionProvider({children}: {children: ReactNode}): ReactNode {
    const [actions, setActions] = useState<RegisteredMobileHeaderAction[]>([]);

    const register = useCallback<RegisterMobileHeaderAction>((action) => {
        setActions((prev) => {
            const index = prev.findIndex((item) => item.id === action.id);
            if (index === -1) return [...prev, action];

            const next = [...prev];
            next[index] = action;
            return next;
        });

        return () => {
            setActions((prev) => prev.filter((item) => item.id !== action.id));
        };
    }, []);

    const activeAction = actions.length > 0 ? actions[actions.length - 1] : null;
    const value = useMemo<MobileHeaderAction | null>(() => {
        if (!activeAction) return null;

        return {
            label: activeAction.label,
            onClick: activeAction.onClick,
            disabled: activeAction.disabled,
            icon: activeAction.icon,
            menuItems: activeAction.menuItems,
        };
    }, [activeAction]);

    return (
        <MobileHeaderActionRegisterContext.Provider value={register}>
            <MobileHeaderActionValueContext.Provider value={value}>
                {children}
            </MobileHeaderActionValueContext.Provider>
        </MobileHeaderActionRegisterContext.Provider>
    );
}

export function useActiveMobileHeaderAction(): MobileHeaderAction | null {
    return useContext(MobileHeaderActionValueContext);
}

export function useHeaderAction(action: MobileHeaderAction | null | undefined): void {
    const id = useId();
    const register = useContext(MobileHeaderActionRegisterContext);
    const actionRef = useRef(action);
    const hasAction = Boolean(action);
    const actionLabel = action?.label;
    const actionDisabled = action?.disabled;
    const actionIcon = action?.icon;
    const actionMenuItems = action?.menuItems;

    useLayoutEffect(() => {
        actionRef.current = action;
    }, [action]);

    useLayoutEffect(() => {
        if (!register || !hasAction || actionLabel === undefined) return undefined;

        return register({
            id,
            label: actionLabel,
            disabled: actionDisabled,
            icon: actionIcon,
            menuItems: actionMenuItems,
            onClick: () => actionRef.current?.onClick(),
        });
    }, [register, id, hasAction, actionLabel, actionDisabled, actionIcon, actionMenuItems]);
}
