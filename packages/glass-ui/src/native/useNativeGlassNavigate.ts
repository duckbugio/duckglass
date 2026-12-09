import {useCallback} from 'react';
import type {NavigationAction} from '@duckbugio/glass-native';
import {type NavigateOptions, useNavigation} from '../navigation/NavigationContext';

/**
 * Follows a link from a native control: in place for a plain activation, outside the view
 * (`Navigation.open`) when it came with a modifier key, as a modified click on a web link.
 */
export function useNativeGlassNavigate() {
    const navigation = useNavigation();
    return useCallback(
        (href: string, action: NavigationAction, options?: NavigateOptions) => {
            if (action.modifiers && Object.values(action.modifiers).some(Boolean)) {
                if (navigation.open) navigation.open(href);
                else window.open(href, '_blank', 'noopener');
            } else navigation.navigate(href, options);
        },
        [navigation],
    );
}
