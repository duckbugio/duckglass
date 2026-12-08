import {isHTMLTag} from '../lib/dom/guards';
import {
    type CSSProperties,
    Children,
    type ComponentType,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    type Ref,
    cloneElement,
    createElement,
    isValidElement,
    memo,
    useId,
    useMemo,
} from 'react';
import type {LinkProps} from '../navigation/NavigationContext';
import {Check} from '../lib/icons';
import {Checkbox} from './controls';
import {useTableSelection} from './useTableSelection';
import {type IconData, joinClassNames} from './primitives';
import {TableBody} from './TableBody';
import {PullToRefresh} from '../components/PullToRefresh';

export type TableDataItem = object;

export type TableColumnConfig<T extends TableDataItem = TableDataItem> = {
    id: string;
    name?: ReactNode | (() => ReactNode);
    template?: (item: T, index: number) => ReactNode;
    width?: CSSProperties['width'];
    align?: 'start' | 'center' | 'end';
    className?: string;
    meta?: unknown;
};

export type TableRowDescriptor = {
    id?: string;
    classNames?: string[];
    disabled?: boolean;
    interactive?: boolean;
    /**
     * The row is a real link: an anchor over the row carries the `href`, so a plain click
     * navigates in place, a modified click opens a new tab and the address shows on hover.
     */
    link?: LinkProps;
    /** The row's record is open (its sheet): the row shows it and says so to assistive tech. */
    active?: boolean;
};

type TableProps<T extends TableDataItem> = {
    data: T[];
    columns: TableColumnConfig<T>[];
    hideHeader?: boolean;
    emptyMessage?: ReactNode;
    footer?: ReactNode;
    onRefresh?: () => Promise<unknown>;
    className?: string;
    verticalAlign?: CSSProperties['verticalAlign'];
    wordWrap?: boolean;
    width?: string;
    getRowDescriptor?: (item: T, index: number) => TableRowDescriptor | undefined;
    onRowClick?: (item: T, index: number, event: ReactMouseEvent<HTMLTableRowElement>) => void;
    selectedIds?: string[];
    onSelectionChange?: (ids: string[]) => void;
    virtualize?: boolean;
};

const TableHead = <T extends TableDataItem>({
    columns,
    selectable,
    allSelected,
    indeterminate,
    rowIds,
    onSelectionChange,
}: Pick<TableProps<T>, 'columns' | 'onSelectionChange'> & {
    selectable: boolean;
    allSelected: boolean;
    indeterminate: boolean;
    rowIds: string[];
}) => (
    <thead>
        <tr>
            {selectable ? (
                <th className="dg-table__selection">
                    <Checkbox
                        aria-label="Select all"
                        checked={allSelected}
                        indeterminate={indeterminate}
                        onUpdate={(checked) => onSelectionChange?.(checked ? rowIds : [])}
                    />
                </th>
            ) : null}
            {columns.map((column) => (
                <th
                    key={column.id}
                    className={column.className}
                    data-align={column.align}
                    style={{width: column.width}}
                >
                    {typeof column.name === 'function' ? column.name() : column.name}
                </th>
            ))}
        </tr>
    </thead>
);

const SelectionCell = ({
    id,
    checked,
    disabled,
    selectRow,
}: {
    id: string;
    checked: boolean;
    disabled?: boolean;
    selectRow: (id: string, checked: boolean, shiftKey: boolean) => void;
}) => (
    <td
        className="dg-table__selection"
        onClick={(event) => {
            event.stopPropagation();
            if (!isHTMLTag(event.target, 'input')) event.preventDefault();
            if (!disabled) selectRow(id, !checked, event.shiftKey);
        }}
    >
        <Checkbox aria-label="Select row" checked={checked} disabled={disabled} />
    </td>
);

const TableDataCell = <T extends TableDataItem>({
    column,
    item,
    index,
    link,
    active,
}: {
    column: TableColumnConfig<T>;
    item: T;
    index: number;
    /** The row's link, drawn over the whole row from its first cell. */
    link?: LinkProps;
    active?: boolean;
}) => {
    const id = useId();
    return (
        <td
            id={link ? id : undefined}
            className={column.className}
            data-align={column.align}
            style={{width: column.width}}
        >
            {link ? (
                // Named by the cell it covers: the row's title, token and meta line.
                <a
                    {...link}
                    className="dg-table__row-link"
                    aria-labelledby={id}
                    aria-current={active ? 'true' : undefined}
                />
            ) : null}
            {column.template
                ? column.template(item, index)
                : (item as Record<string, ReactNode>)[column.id]}
        </td>
    );
};

const TableFooter = ({children, span}: {children?: ReactNode; span: number}) =>
    children ? (
        <tr className="dg-table__footer">
            <td colSpan={span}>{children}</td>
        </tr>
    ) : null;

/** The row's data attributes: disabled, clickable, a link, the open record. */
const rowState = (descriptor: TableRowDescriptor | undefined, clickable: boolean) => ({
    'data-disabled': descriptor?.disabled ? true : undefined,
    'data-interactive':
        descriptor?.interactive ?? (clickable || descriptor?.link ? true : undefined),
    'data-link': descriptor?.link ? true : undefined,
    'data-active': descriptor?.active ? true : undefined,
});

const TableRowContent = <T extends TableDataItem>({
    item,
    index,
    descriptor,
    id,
    columns,
    selectable,
    checked,
    selectRow,
    onRowClick,
    rowRef,
}: {
    item: T;
    index: number;
    descriptor?: TableRowDescriptor;
    id: string;
    columns: TableColumnConfig<T>[];
    selectable: boolean;
    checked: boolean;
    selectRow: (id: string, checked: boolean, shiftKey: boolean) => void;
    onRowClick?: TableProps<T>['onRowClick'];
    rowRef?: Ref<HTMLTableRowElement>;
}) => (
    <tr
        ref={rowRef}
        data-index={index}
        className={joinClassNames(
            checked && 'dg-table__row--selected',
            ...(descriptor?.classNames ?? []),
        )}
        {...rowState(descriptor, Boolean(onRowClick))}
        onClick={(event) => {
            // A linked row navigates through its anchor.
            if (!descriptor?.disabled && !descriptor?.link) onRowClick?.(item, index, event);
        }}
    >
        {selectable ? (
            <SelectionCell
                id={id}
                checked={checked}
                disabled={descriptor?.disabled}
                selectRow={selectRow}
            />
        ) : null}
        {columns.map((column, at) => (
            <TableDataCell
                key={column.id}
                column={column}
                item={item}
                index={index}
                link={at === 0 && !descriptor?.disabled ? descriptor?.link : undefined}
                active={descriptor?.active}
            />
        ))}
    </tr>
);

const TableRow = memo(TableRowContent) as typeof TableRowContent;

export const Table = <T extends TableDataItem>({
    data,
    columns,
    hideHeader = false,
    emptyMessage,
    footer,
    onRefresh,
    className,
    verticalAlign,
    wordWrap,
    getRowDescriptor,
    onRowClick,
    selectedIds,
    onSelectionChange,
    virtualize,
}: TableProps<T>) => {
    const selectable = Boolean(onSelectionChange);
    const span = columns.length + Number(selectable);
    const descriptors = useMemo(
        () => data.map((item, index) => getRowDescriptor?.(item, index)),
        [data, getRowDescriptor],
    );
    const rowIds = useMemo(
        () => descriptors.map((descriptor, index) => descriptor?.id ?? String(index)),
        [descriptors],
    );
    const activeIds = selectedIds ?? [];
    const activeIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
    const disabledIds = new Set(rowIds.filter((_, index) => descriptors[index]?.disabled));
    const {selectRow, selectAll} = useTableSelection(
        rowIds,
        activeIds,
        disabledIds,
        onSelectionChange,
    );
    const allSelected = rowIds.length > 0 && rowIds.every((id) => activeIdSet.has(id));
    return (
        <PullToRefresh className={joinClassNames('dg-table-wrap', className)} onRefresh={onRefresh}>
            <table
                className="dg-table"
                data-word-wrap={wordWrap ? true : undefined}
                style={{verticalAlign}}
            >
                {hideHeader ? null : (
                    <TableHead
                        columns={columns}
                        selectable={selectable}
                        allSelected={allSelected}
                        indeterminate={activeIds.length > 0 && !allSelected}
                        rowIds={rowIds}
                        onSelectionChange={selectAll}
                    />
                )}
                <TableBody
                    count={data.length}
                    columns={span}
                    virtualize={virtualize}
                    rowIds={rowIds}
                    footer={<TableFooter span={span}>{footer}</TableFooter>}
                    renderRow={(index, rowRef) => (
                        <TableRow
                            key={rowIds[index]}
                            item={data[index]}
                            index={index}
                            descriptor={descriptors[index]}
                            id={rowIds[index]}
                            columns={columns}
                            selectable={selectable}
                            checked={activeIdSet.has(rowIds[index])}
                            selectRow={selectRow}
                            onRowClick={onRowClick}
                            rowRef={rowRef}
                        />
                    )}
                />
            </table>
            {data.length === 0 ? <div className="dg-table__empty">{emptyMessage}</div> : null}
        </PullToRefresh>
    );
};

export const withTableSelection = <P extends object>(Component: ComponentType<P>) =>
    function TableWithSelection(props: P) {
        return <Component {...props} />;
    };

export {Tab, TabList} from './tabs';

type StepperItemProps = {
    id: string;
    children?: ReactNode;
    disabled?: boolean;
    view?: string;
    icon?: ReactNode | IconData;
    selected?: boolean;
    onClick?: () => void;
};

const StepperItem = ({children, disabled, view, icon, selected, onClick}: StepperItemProps) => (
    <button
        type="button"
        className="dg-stepper__item"
        data-selected={selected ? true : undefined}
        data-view={view}
        disabled={disabled}
        onClick={onClick}
    >
        <span className="dg-stepper__marker">
            {typeof icon === 'function'
                ? createElement(icon)
                : (icon ?? (view === 'success' ? <Check size={14} aria-hidden="true" /> : null))}
        </span>
        <span>{children}</span>
    </button>
);

const StepperBase = ({
    value,
    onUpdate,
    children,
    size,
    className,
}: {
    value?: string;
    onUpdate?: (value?: string) => void;
    children?: ReactNode;
    size?: string;
    className?: string;
}) => (
    <div className={joinClassNames('dg-stepper', className)} data-size={size}>
        {Children.map(children, (child) =>
            isValidElement<StepperItemProps>(child)
                ? cloneElement(child, {
                      selected: child.props.id === value,
                      onClick: () => {
                          child.props.onClick?.();
                          if (!child.props.disabled) onUpdate?.(child.props.id);
                      },
                  })
                : child,
        )}
    </div>
);

export const Stepper = Object.assign(StepperBase, {Item: StepperItem});
