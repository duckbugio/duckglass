import {type PropsWithChildren, createContext} from 'react';

export const NativeGlassScrollContext = createContext(false);
export const NativeGlassHeaderSlotContext = createContext<string | undefined>(undefined);
/**
 * Native controls of a screen that is only shown, never used: the previous screen a Back
 * uncovers. They keep the system appearance and pass every touch through to the page.
 */
export const NativeGlassPassiveContext = createContext(false);
/** Simultaneously visible screens must own distinct native controls, even for shared slots. */
export const NativeGlassScopeContext = createContext('');

/** DOM actions scroll with their content; native siblings cannot share that compositor movement. */
export const NativeGlassScrollContent = ({children}: PropsWithChildren) => (
    <NativeGlassScrollContext value>{children}</NativeGlassScrollContext>
);
