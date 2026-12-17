
import type { ReactNode } from "react";
import type { TableColumn } from "./TableColumn";

type TableProps<T> = {
  columns: TableColumn<T>[];
  data: T[];
  renderRow: (item: T) => ReactNode;
};

export default function Table<T>({
  columns,
  data,
  renderRow,
}: TableProps<T>) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              {columns.map((column) => (
                <th
                  key={String(column.accessor)}
                  className={`
                    whitespace-nowrap px-5 py-3.5
                    text-xs font-semibold uppercase tracking-wide
                    text-slate-500
                    ${column.className ?? ""}
                  `}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {data.map(renderRow)}
          </tbody>
        </table>
      </div>

      {data.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-6 w-6 text-slate-400"
            >
              <path
                d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <p className="text-sm font-medium text-slate-700">
            No records found
          </p>

          <p className="mt-1 text-sm text-slate-500">
            Records will appear here when available.
          </p>
        </div>
      )}
    </div>
  );
}
