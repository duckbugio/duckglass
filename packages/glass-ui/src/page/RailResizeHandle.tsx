import {t} from '../intl';
import {ResizeHandle} from './ResizeHandle';
import {RAIL_WIDTH_DEFAULT, RAIL_WIDTH_MAX, RAIL_WIDTH_MIN} from './useRailWidth';

type RailResizeHandleProps = {
    side?: 'left' | 'right';
    width: number;
    onWidthChange: (nextWidth: number) => void;
    onResizingChange: (resizing: boolean) => void;
};

export const RailResizeHandle = ({
    width,
    side = 'right',
    onWidthChange,
    onResizingChange,
}: RailResizeHandleProps) => (
    <ResizeHandle
        value={width}
        minValue={RAIL_WIDTH_MIN}
        maxValue={RAIL_WIDTH_MAX}
        resetValue={RAIL_WIDTH_DEFAULT}
        growDirection={side === 'left' ? 'right' : 'left'}
        ariaLabel={t('workspace.shell.resizeSidebar')}
        className="dg-rail-resize-handle"
        onValueChange={onWidthChange}
        onResizingChange={onResizingChange}
    />
);
