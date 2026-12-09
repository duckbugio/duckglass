import {icons} from '@duckbugio/glass-icons';
import {IconButton, SvgIcon} from '@duckbugio/glass-ui';
import {
    NativeGlassHeaderSlotContext,
    NativeSemanticArtworkContext,
} from '@duckbugio/glass-ui/native';
import {t} from '../intl';

const ignore = () => undefined;
const menuArtwork = {
    poster: `data:image/svg+xml;utf8,${encodeURIComponent(icons.panelLeft.svg)}`,
    size: 24,
};

/**
 * The header control that opens the menu drawer. Its native glass keeps one surface across
 * screens: the previous screen a Back uncovers shows it, and the header it pops to takes it over.
 */
export const MenuButton = ({
    open = false,
    onOpen = ignore,
}: {
    open?: boolean;
    onOpen?: () => void;
}) => (
    <NativeGlassHeaderSlotContext value="menu">
        <NativeSemanticArtworkContext value={menuArtwork}>
            <IconButton
                native={icons.panelLeft}
                className="dg-mobile-header-glass-control"
                aria-label={t('openMenu')}
                aria-expanded={open}
                data-haptic="off"
                onClick={onOpen}
            >
                <SvgIcon icon={icons.panelLeft} size={menuArtwork.size} />
            </IconButton>
        </NativeSemanticArtworkContext>
    </NativeGlassHeaderSlotContext>
);
