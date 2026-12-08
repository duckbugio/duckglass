import {useContext, useRef} from 'react';
import {IconButton} from '../core/Button';
import {Icon, Tooltip} from '../core';
import {Gear, type IconSource, iconSymbol} from '../lib/icons';
import {useNativeGlassControl} from '../native/useNativeGlassControl';
import {useNativeGlassNavigate} from '../native/useNativeGlassNavigate';
import {type NavigateOptions, useLinkProps} from '../navigation/NavigationContext';
import {spaLinkClickHandler} from '../navigation/spaLinkClickHandler';
import {SettingsOpenerContext} from '../layout/settingsLayerContext';
import {HeaderToolbarAction} from '../layout/toolbarContext';
import './SettingsButton.scss';

type SettingsControlProps = {
    label: string;
    /** A gear by default; the native control draws the icon's SF Symbol. */
    icon?: IconSource;
    href: string;
    onSelect?: () => void;
    navigationOptions?: NavigateOptions;
    selected?: boolean;
    tabIndex?: number;
    className?: string;
    /** A count beside the icon, such as what waits behind the page it opens. */
    badge?: number;
    value?: string;
};

export type SettingsButtonProps = SettingsControlProps & {mobileHeader?: boolean};

/** One toolbar settings action for native and web, retaining tab selection and route state. */
const SettingsControl = ({
    label,
    icon = Gear,
    href,
    onSelect,
    navigationOptions,
    selected,
    tabIndex,
    className,
    badge,
    value: _value,
}: SettingsControlProps) => {
    const buttonRef = useRef<HTMLElement>(null);
    const link = useLinkProps();
    const navigate = useNativeGlassNavigate();
    const openSettings = useContext(SettingsOpenerContext);
    const select = openSettings ? () => openSettings(href, label, navigationOptions) : onSelect;
    const linkProps = link(href, navigationOptions);
    const native = useNativeGlassControl(buttonRef, {
        label,
        symbol: iconSymbol(icon, 'gearshape'),
        // An icon button never shows its title; saying so lets the native control draw the count.
        hideTitle: true,
        badge: badge === 0 ? undefined : badge,
        onActivate: (action) => {
            if (select && !Object.values(action.modifiers ?? {}).some(Boolean)) select();
            else navigate(href, action, navigationOptions);
        },
    });
    return (
        <Tooltip content={label} className={className}>
            <IconButton
                ref={buttonRef}
                {...native}
                {...linkProps}
                onClick={select ? spaLinkClickHandler(select) : linkProps.onClick}
                onKeyDown={(event) => {
                    if (select && event.key === ' ') {
                        event.preventDefault();
                        select();
                    }
                }}
                tone="secondary"
                tabIndex={tabIndex}
                role={selected === undefined ? undefined : 'tab'}
                aria-selected={selected}
                aria-label={badge ? `${label} (${badge})` : label}
                className={`dg-icon-button dg-icon-button--toolbar ${className ?? ''}`}
                data-ui-token-role="dg-control-material"
            >
                <Icon data={icon} size={20} />
                {badge ? (
                    <b className="dg-icon-button__badge" aria-hidden="true">
                        {badge}
                    </b>
                ) : null}
            </IconButton>
        </Tooltip>
    );
};

export const SettingsButton = ({mobileHeader = true, ...props}: SettingsButtonProps) =>
    mobileHeader ? (
        <HeaderToolbarAction slot="settings">
            <SettingsControl {...props} />
        </HeaderToolbarAction>
    ) : (
        <SettingsControl {...props} />
    );
