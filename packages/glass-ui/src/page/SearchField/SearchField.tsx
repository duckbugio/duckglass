import {type InputHTMLAttributes, forwardRef, useContext, useRef} from 'react';
import {NativeGlassHeaderSlotContext} from '../../native/NativeGlassScrollContent';
import {NativeSemanticSurfaceContext} from '../../native/nativeSemanticSurface';
import {AppIcon} from '../../core/AppIcon';
import {SearchIcon} from '../../lib/icons';
import {t} from '../../intl';
import {HeaderToolbarAction} from '../../layout/toolbarContext';
import {useSideBar} from '../../platform/sideBar';
import {useTabletLayout} from '../../layout/useTabletLayout';

import {useNativeSearch} from './useNativeSearch';
import './SearchField.scss';

const SearchGlyph = () => (
    <span className="dg-search-field__icon" aria-hidden="true">
        <SearchIcon size={18} />
    </span>
);

type SearchFieldControlProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange'> & {
    findShortcut?: boolean;
    searchInHeader?: boolean;
    value: string;
    onValueChange: (value: string) => void;
    clearLabel?: string;
    onClear?: () => void;
};

/**
 * The compact search field of a page toolbar.
 *
 * The collapsed and expanded geometry lives here so pages cannot drift apart
 * by maintaining their own field, shadow and transition values.
 */
const SearchFieldControl = forwardRef<HTMLInputElement, SearchFieldControlProps>(
    (
        {
            findShortcut = false,
            searchInHeader,
            value,
            onValueChange,
            clearLabel = t('common.clear'),
            onClear,
            className,
            ...inputProps
        },
        ref,
    ) => {
        const inputRef = useRef<HTMLInputElement>(null);
        const {shortcutRef, native, expanded, setExpanded, inputId} = useNativeSearch({
            inputRef,
            id: inputProps.id,
            value,
            disabled: inputProps.disabled,
            onValueChange,
            onClear,
            findShortcut,
            label:
                inputProps['aria-label'] ??
                inputProps.placeholder ??
                t('observability.filters.search'),
        });
        return (
            <label
                ref={shortcutRef}
                {...native}
                className={[
                    'dg-search-field',
                    value || expanded ? 'dg-search-field--active' : '',
                    className,
                ]
                    .filter(Boolean)
                    .join(' ')}
                data-native-search-in-header={searchInHeader ? '' : undefined}
                data-ui-token-role="dg-control-material"
                // Open (focused, web or native) apart from merely holding a query:
                // docked beside the tab bar, only the first widens the field.
                data-search-expanded={expanded || undefined}
                data-search-value={value ? true : undefined}
            >
                <SearchGlyph />
                <input
                    {...inputProps}
                    id={inputId}
                    ref={(node) => {
                        inputRef.current = node;
                        if (typeof ref === 'function') ref(node);
                        else if (ref) Object.assign(ref, {current: node});
                    }}
                    onBlur={(event) => {
                        setExpanded(false);
                        inputProps.onBlur?.(event);
                    }}
                    onFocus={(event) => {
                        setExpanded(true);
                        inputProps.onFocus?.(event);
                    }}
                    className="dg-search-field__input"
                    value={value}
                    onChange={(event) => onValueChange(event.currentTarget.value)}
                />
                {onClear && value ? (
                    <button
                        type="button"
                        className="dg-search-field__clear"
                        // Keep focus in the field: closing on blur would hide
                        // this button before the click lands.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={onClear}
                        aria-label={clearLabel}
                    >
                        <AppIcon name="close" size={15} />
                    </button>
                ) : null}
            </label>
        );
    },
);
SearchFieldControl.displayName = 'SearchFieldControl';

type SearchFieldProps = Omit<SearchFieldControlProps, 'searchInHeader'> & {
    mobilePlacement?: 'header' | 'dock';
    mobileHeader?: boolean;
};

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(
    ({mobilePlacement, mobileHeader = true, ...props}, ref) => {
        const tablet = useTabletLayout();
        // UIKit moves header search into a foldable's side bar.
        const inHeader = useSideBar() !== null || mobilePlacement === 'header' || tablet;
        const control = <SearchFieldControl {...props} ref={ref} searchInHeader={inHeader} />;
        return mobileHeader ? (
            <HeaderToolbarAction slot="search" dockSearch={!inHeader}>
                {control}
            </HeaderToolbarAction>
        ) : (
            control
        );
    },
);
SearchField.displayName = 'SearchField';

const ignoreValue = () => undefined;

/** Beside the tab bar the placeholder keeps the native circle, so loading never blinks it. */
const SearchFieldPlaceholder = ({className}: {className?: string}) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const slot = useContext(NativeGlassHeaderSlotContext);
    const header = useContext(NativeSemanticSurfaceContext);
    const {shortcutRef, native} = useNativeSearch({
        inputRef,
        value: '',
        label: t('observability.filters.search'),
        findShortcut: false,
        onValueChange: ignoreValue,
        enabled: slot === 'search' && header === null,
        interactive: false,
    });
    return (
        <span
            ref={shortcutRef}
            {...native}
            className={['dg-search-field', 'dg-search-field--skeleton', className]
                .filter(Boolean)
                .join(' ')}
            aria-hidden="true"
        >
            <SearchGlyph />
        </span>
    );
};

const useDockedPlaceholder = () => {
    const tablet = useTabletLayout();
    return useSideBar() === null && !tablet;
};

export const SearchFieldSkeleton = ({className}: {className?: string}) => (
    <HeaderToolbarAction slot="search" dockSearch={useDockedPlaceholder()}>
        <SearchFieldPlaceholder className={className} />
    </HeaderToolbarAction>
);
