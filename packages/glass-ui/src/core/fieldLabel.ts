import {createContext, useContext} from 'react';

/**
 * The id of the visible label a field stands beside (a `SettingsRow`'s name). A control without
 * its own name uses it as `aria-labelledby`, so the row names it with no prop from the app.
 */
export const FieldLabelContext = createContext<string | undefined>(undefined);

export const useFieldLabelId = () => useContext(FieldLabelContext);
