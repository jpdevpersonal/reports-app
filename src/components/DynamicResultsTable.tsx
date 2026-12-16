import "./DynamicResultsTable.scss";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  flexRender,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import type { ExecutionColumn } from "../types/report";

type ResultRow = Record<string, unknown>;
const features = tableFeatures({
  columnVisibilityFeature,
  rowExpandingFeature,
  rowPaginationFeature,
});
type ResultColumn = ColumnDef<typeof features, ResultRow>;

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
      </div>
      <table className="dynamic-results-table" aria-label="Execution results">
        <colgroup>
          {table.getVisibleLeafColumns().map((column) => (
            <col
              key={column.id}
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
                <th scope="col" key={header.id}>
                  {flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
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
                        : undefined
                    }
                  >
                    {cell.column.id === "details" ? (
                      flexRender(cell.column.columnDef.cell, cell.getContext())
                    ) : (
                      <span className="dynamic-results-preview">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </span>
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
