import "./DynamicResultsTable.scss";

import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  flexRender,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnSizingState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import type { ExecutionColumn } from "../types/report";

type ResultRow = Record<string, unknown>;
const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowPaginationFeature,
});
type ResultColumn = ColumnDef<typeof features, ResultRow>;
const MIN_COLUMN_WIDTH = 60;
const MAX_COLUMN_WIDTH = 1000;

export interface DynamicResultsTableProps {
  columns: ExecutionColumn[];
  rows: Record<string, unknown>[];
  start: number;
  pageSize: number;
  total: number;
  onPageChange: (start: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

function formatValue(value: unknown, type: ExecutionColumn["type"]) {
  if (value === null || value === undefined || value === "") return "-";
  if (type === "boolean") return value ? "Yes" : "No";
  if (type === "number" && typeof value === "number") {
    return new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2,
    }).format(value);
  }
  return String(value);
}

export function DynamicResultsTable({
  columns,
  rows,
  start,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: DynamicResultsTableProps) {
  const tableRef = useRef<HTMLTableElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const [selectedCell, setSelectedCell] = useState<{
    label: string;
    value: ReactNode;
  } | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [visibilityChoices, setVisibilityChoices] =
    useState<ColumnVisibilityState>({});

  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 600px)");
    if (!query) return;
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (selectedCell && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [selectedCell]);

  const definitions = useMemo<ResultColumn[]>(
    () => [
      ...columns.map(
        (column, index): ResultColumn => ({
          id: `field:${column.description}`,
          header: column.description,
          accessorFn: (row) => row[column.description],
          enableHiding: index !== 0,
          cell: ({ getValue }) => formatValue(getValue(), column.type),
        }),
      ),
      {
        id: "details",
        header: "Details",
        enableHiding: false,
        enableResizing: false,
        size: 76,
        cell: ({ row, table }) => (
          <button
            type="button"
            aria-expanded={row.getIsExpanded()}
            aria-label={`${row.getIsExpanded() ? "Hide" : "Show"} details for result ${Number(row.id) + 1}`}
            onClick={() =>
              table.setExpanded(row.getIsExpanded() ? {} : { [row.id]: true })
            }
          >
            {row.getIsExpanded() ? "Hide" : "Show"}
          </button>
        ),
      },
    ],
    [columns],
  );

  const columnVisibility = useMemo(
    () =>
      Object.fromEntries(
        columns.slice(1).map(({ description }, index) => {
          const id = `field:${description}`;
          return [id, visibilityChoices[id] ?? index + 1 < (narrow ? 1 : 3)];
        }),
      ),
    [columns, narrow, visibilityChoices],
  );

  const pagination = { pageIndex: Math.floor(start / pageSize), pageSize };
  const table = useTable({
    features,
    data: rows,
    columns: definitions,
    state: { columnVisibility, pagination },
    defaultColumn: { minSize: MIN_COLUMN_WIDTH, maxSize: MAX_COLUMN_WIDTH },
    columnResizeMode: "onChange",
    getRowId: (_row, index) => String(start + index),
    getRowCanExpand: () => true,
    manualPagination: true,
    rowCount: total,
    onPaginationChange: (update) => {
      const next = typeof update === "function" ? update(pagination) : update;
      onPageChange(next.pageIndex * next.pageSize);
    },
  });

  const { resetExpanded } = table;
  useEffect(() => {
    resetExpanded();
  }, [start, pageSize, resetExpanded]);

  if (columns.length === 0) return <p>No result columns available.</p>;

  const end = Math.min(start + rows.length, total);
  const configurableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide());
  const hasColumnSizes = Object.keys(table.state.columnSizing).length > 0;

  function getCurrentSizes(): ColumnSizingState {
    const sizes: ColumnSizingState = { ...table.state.columnSizing };
    tableRef.current
      ?.querySelectorAll<HTMLTableCellElement>("th[data-column-id]")
      .forEach((header) => {
        const id = header.dataset.columnId;
        const width = header.getBoundingClientRect().width;
        if (id && width > 0) sizes[id] = width;
      });
    return sizes;
  }

  return (
    <div className="dynamic-results">
      <div className="dynamic-results-options">
        {onPageSizeChange && (
          <label className="dynamic-results-page-size">
            Rows per page{" "}
            <select
              value={pageSize}
              onChange={(event) =>
                onPageSizeChange(Number(event.currentTarget.value))
              }
            >
              {[5, 10, 20].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
        {configurableColumns.length > 0 && (
          <details className="dynamic-results-columns">
            <summary>Choose columns</summary>
            <fieldset>
              <legend>Columns in the overview</legend>
              {configurableColumns.map((column) => (
                <label key={column.id}>
                  <input
                    type="checkbox"
                    checked={column.getIsVisible()}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setVisibilityChoices((choices) => ({
                        ...choices,
                        [column.id]: checked,
                      }));
                    }}
                  />
                  {typeof column.columnDef.header === "string" &&
                    column.columnDef.header}
                </label>
              ))}
              <button type="button" onClick={() => setVisibilityChoices({})}>
                Reset columns
              </button>
            </fieldset>
          </details>
        )}
        {hasColumnSizes && (
          <button
            type="button"
            className="dynamic-results-reset-widths"
            onClick={() => table.resetColumnSizing(true)}
          >
            Reset column widths
          </button>
        )}
      </div>
      <div
        className="dynamic-results-scroll"
        role="region"
        aria-label="Execution results table"
        tabIndex={0}
      >
        <table
          ref={tableRef}
          className="dynamic-results-table"
          aria-label="Execution results"
          style={hasColumnSizes ? { width: table.getTotalSize() } : undefined}
        >
          <colgroup>
            {table.getVisibleLeafColumns().map((column) => (
              <col
                key={column.id}
                style={hasColumnSizes ? { width: column.getSize() } : undefined}
                className={
                  column.id === "details" ? "dynamic-results-action" : undefined
                }
              />
            ))}
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    scope="col"
                    key={header.id}
                    data-column-id={header.column.id}
                  >
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                    {header.column.getCanResize() && (
                      <button
                        type="button"
                        className="dynamic-results-resize"
                        aria-label={`Resize ${String(header.column.columnDef.header)} column; use left and right arrow keys`}
                        onMouseDown={(event) => {
                          if (event.button !== 0) return;
                          if (!hasColumnSizes) {
                            table.setColumnSizing(getCurrentSizes());
                          }
                          header.getResizeHandler()(event);
                        }}
                        onTouchStart={(event) => {
                          if (!hasColumnSizes) {
                            table.setColumnSizing(getCurrentSizes());
                          }
                          header.getResizeHandler()(event);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                            return;
                          }
                          event.preventDefault();
                          const sizes = getCurrentSizes();
                          const current =
                            sizes[header.column.id] ?? header.column.getSize();
                          sizes[header.column.id] = Math.max(
                            MIN_COLUMN_WIDTH,
                            Math.min(
                              MAX_COLUMN_WIDTH,
                              current + (event.key === "ArrowRight" ? 10 : -10),
                            ),
                          );
                          table.setColumnSizing(sizes);
                        }}
                      />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <Fragment key={row.id}>
                <tr>
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={
                        cell.column.id === "details"
                          ? "dynamic-results-action-cell"
                          : "dynamic-results-value-cell"
                      }
                    >
                      {cell.column.id === "details" ? (
                        flexRender(cell.column.columnDef.cell, cell.getContext())
                      ) : (
                        <button
                          type="button"
                          className="dynamic-results-cell-button"
                          aria-haspopup="dialog"
                          onClick={() =>
                            setSelectedCell({
                              label: String(cell.column.columnDef.header),
                              value: flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext(),
                              ),
                            })
                          }
                        >
                          <span className="dynamic-results-preview">
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </span>
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
                {row.getIsExpanded() && (
                  <tr className="dynamic-results-detail">
                    <td colSpan={row.getVisibleCells().length}>
                      <dl>
                        {columns.map((column) => (
                          <div key={column.description}>
                            <dt>{column.description}</dt>
                            <dd>
                              {formatValue(
                                row.original[column.description],
                                column.type,
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <dialog
        ref={dialogRef}
        className="dynamic-results-dialog"
        aria-labelledby={dialogTitleId}
        onClose={() => setSelectedCell(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            dialogRef.current?.close();
          }
        }}
      >
        {selectedCell && (
          <>
            <h2 id={dialogTitleId}>{selectedCell.label}</h2>
            <div className="dynamic-results-dialog-value">{selectedCell.value}</div>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              Close
            </button>
          </>
        )}
      </dialog>

      <nav
        className="dynamic-results-pagination"
        aria-label="Execution results pagination"
      >
        <button
          type="button"
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          Previous
        </button>
        <span role="status">
          {total === 0
            ? "No records"
            : `Showing ${start + 1}-${end} of ${total}`}
        </span>
        <button
          type="button"
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          Next
        </button>
      </nav>
    </div>
  );
}

export const dynamicResultsTable = DynamicResultsTable;
export default DynamicResultsTable;
