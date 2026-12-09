// The shared table: search across every text column, sort by clicking a heading (R7, R8),
// row actions and row click (R9). Built on TanStack Table.
import { useMemo, useState, type ReactNode } from "react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type RowData,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from "lucide-react";

export const tableFeatureSet = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, text: sortFn_text },
});

export type Features = typeof tableFeatureSet;

export function columnHelper<T extends RowData>() {
  return createColumnHelper<Features, T>();
}

export interface ColumnMeta {
  /** Right-aligned, monospaced (numbers, money, dates). */
  numeric?: boolean;
  /** Left out of the search box. */
  noSearch?: boolean;
  /** Cut long text off with an ellipsis at this width, in pixels. */
  maxWidth?: number;
}

/** Text the search box looks at for a cell value. */
function searchable(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).toLowerCase();
}

interface DataTableProps<T extends RowData> {
  data: T[];
  // Column definitions from columnHelper<T>(); typed loosely so each page can mix value types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: any[];
  label: string;
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => ReactNode;
  toolbar?: ReactNode;
  empty?: ReactNode;
  noMatches?: string;
  initialSort?: { id: string; desc: boolean };
  getRowId?: (row: T) => string;
}

export function DataTable<T extends RowData>({
  data,
  columns,
  label,
  searchPlaceholder = "Search",
  onRowClick,
  rowActions,
  toolbar,
  empty,
  noMatches = "Nothing matches your search.",
  initialSort,
  getRowId,
}: DataTableProps<T>) {
  const [globalFilter, setGlobalFilter] = useState("");

  const table = useTable<Features, T>({
    features: tableFeatureSet,
    columns,
    data,
    getRowId: getRowId ? (row: T) => getRowId(row) : undefined,
    initialState: { sorting: initialSort ? [initialSort] : [] },
    state: { globalFilter },
    onGlobalFilterChange: (updater: unknown) =>
      setGlobalFilter((old) => (typeof updater === "function" ? updater(old) : updater) as string),
    globalFilterFn: (row, columnId, filterValue: string) =>
      searchable(row.getValue(columnId)).includes(String(filterValue).trim().toLowerCase()),
    getColumnCanGlobalFilter: (column) => !(column.columnDef.meta as ColumnMeta | undefined)?.noSearch,
    enableSortingRemoval: false,
    sortDescFirst: false,
  });

  const rows = table.getRowModel().rows;
  const headerGroups = table.getHeaderGroups();
  const shown = rows.length;

  const summary = useMemo(() => {
    if (!globalFilter.trim()) return `${data.length} ${data.length === 1 ? "record" : "records"}`;
    return `${shown} of ${data.length} shown`;
  }, [globalFilter, shown, data.length]);

  return (
    <div>
      <div className="table-tools">
        <div className="search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </div>
        {toolbar}
      </div>
      {data.length === 0 && empty ? (
        empty
      ) : (
        <>
          <div className="table-wrap">
            <table className="data" aria-label={label}>
              <thead>
                {headerGroups.map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const meta = header.column.columnDef.meta as ColumnMeta | undefined;
                      const sorted = header.column.getIsSorted();
                      const canSort = header.column.getCanSort();
                      return (
                        <th
                          key={header.id}
                          className={meta?.numeric ? "right" : undefined}
                          aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button type="button" onClick={header.column.getToggleSortingHandler()}>
                              <table.FlexRender header={header} />
                              {sorted === "asc" ? (
                                <ArrowUp aria-hidden="true" />
                              ) : sorted === "desc" ? (
                                <ArrowDown aria-hidden="true" />
                              ) : (
                                <ChevronsUpDown aria-hidden="true" opacity={0.45} />
                              )}
                            </button>
                          ) : (
                            <table.FlexRender header={header} />
                          )}
                        </th>
                      );
                    })}
                    {rowActions && (
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                ))}
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} onClick={onRowClick ? () => onRowClick(row.original) : undefined}>
                    {row.getAllCells().map((cell) => {
                      const meta = cell.column.columnDef.meta as ColumnMeta | undefined;
                      return (
                        <td
                          key={cell.id}
                          className={meta?.numeric ? "num" : undefined}
                          title={meta?.maxWidth ? String(cell.getValue() ?? "") : undefined}
                        >
                          {meta?.maxWidth ? (
                            <div className="trunc" style={{ maxWidth: meta.maxWidth }}>
                              <table.FlexRender cell={cell} />
                            </div>
                          ) : (
                            <table.FlexRender cell={cell} />
                          )}
                        </td>
                      );
                    })}
                    {rowActions && (
                      <td className="actions" onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">{rowActions(row.original)}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown === 0 ? (
            <div className="empty small">
              <p>{noMatches}</p>
            </div>
          ) : null}
          <div className="table-foot">{summary}</div>
        </>
      )}
    </div>
  );
}
