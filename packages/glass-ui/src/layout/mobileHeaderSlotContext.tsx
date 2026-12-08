import {
    type ReactNode,
    createContext,
    useCallback,
    useContext,
    useId,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';

export type MobileHeaderSlot = {
    node: ReactNode;
    height?: number;
};

type RegisteredMobileHeaderSlot = MobileHeaderSlot & {
    id: string;
};

type RegisterMobileHeaderSlot = (slot: RegisteredMobileHeaderSlot) => () => void;

const DEFAULT_SLOT_HEIGHT = 48;

const MobileHeaderSlotRegisterContext = createContext<RegisterMobileHeaderSlot | null>(null);
const MobileHeaderSlotValueContext = createContext<MobileHeaderSlot | null>(null);

export function MobileHeaderSlotProvider({children}: {children: ReactNode}): ReactNode {
    const [slots, setSlots] = useState<RegisteredMobileHeaderSlot[]>([]);

    const register = useCallback<RegisterMobileHeaderSlot>((slot) => {
        setSlots((prev) => {
            const index = prev.findIndex((item) => item.id === slot.id);
            if (index === -1) return [...prev, slot];

            const next = [...prev];
            next[index] = slot;
            return next;
        });

        return () => {
            setSlots((prev) => prev.filter((item) => item.id !== slot.id));
        };
    }, []);

    const activeSlot = slots.length > 0 ? slots[slots.length - 1] : null;
    const value = useMemo<MobileHeaderSlot | null>(() => {
        if (!activeSlot) return null;

        return {
            node: activeSlot.node,
            height: activeSlot.height ?? DEFAULT_SLOT_HEIGHT,
        };
    }, [activeSlot]);

    return (
        <MobileHeaderSlotRegisterContext.Provider value={register}>
            <MobileHeaderSlotValueContext.Provider value={value}>
                {children}
            </MobileHeaderSlotValueContext.Provider>
        </MobileHeaderSlotRegisterContext.Provider>
    );
}

export function useActiveMobileHeaderSlot(): MobileHeaderSlot | null {
    return useContext(MobileHeaderSlotValueContext);
}

export function useMobileHeaderSlot(slot: MobileHeaderSlot | null | undefined): void {
    const id = useId();
    const register = useContext(MobileHeaderSlotRegisterContext);
    const slotNode = slot?.node;
    const slotHeight = slot?.height;

    useLayoutEffect(() => {
        if (!register || !slotNode) return undefined;

        return register({
            id,
            node: slotNode,
            height: slotHeight,
        });
    }, [register, id, slotNode, slotHeight]);
}
