"use client";
import { useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import type {
  Contact,
  Company,
  Campaign,
  Observation,
} from "@outreach/database";
import { qualify, type Signal } from "@outreach/core";
export function scoreContact(
  contact: Contact,
  evidence: Observation[],
  campaigns: Campaign[],
) {
  const campaign = campaigns.find((c) => c.id === contact.campaign_id);
  const w = campaign?.weights;
  const custom: Partial<Record<Signal, number>> = {};
  if (w && typeof w === "object" && !Array.isArray(w))
    for (const [key, value] of Object.entries(w))
      if (typeof value === "number") custom[key as Signal] = value;
  return qualify(
    evidence
      .filter((e) => e.contact_id === contact.id)
      .map((e) => ({
        ...e,
        sourceUrl: e.source_url,
        retrievedAt: e.retrieved_at,
      })),
    custom,
  );
}
export function LeadTable({
  contacts,
  companies,
  campaigns,
  evidence,
  onSelect,
}: {
  contacts: Contact[];
  companies: Company[];
  campaigns: Campaign[];
  evidence: Observation[];
  onSelect: (id: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const columns = useMemo<ColumnDef<Contact>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Contact",
        cell: ({ row }) => (
          <button
            className="text-button"
            onClick={() => onSelect(row.original.id)}
          >
            {row.original.name}
            <small>{row.original.email}</small>
          </button>
        ),
      },
      {
        id: "company",
        accessorFn: (r) =>
          companies.find((c) => c.id === r.company_id)?.name ?? "",
        header: "Company",
      },
      { accessorKey: "role", header: "Position" },
      { accessorKey: "country", header: "Country" },
      {
        id: "score",
        accessorFn: (r) => scoreContact(r, evidence, campaigns).score,
        header: "Score",
        cell: ({ getValue }) => (
          <span className="badge">{String(getValue())}/100</span>
        ),
      },
      {
        id: "campaign",
        accessorFn: (r) =>
          campaigns.find((c) => c.id === r.campaign_id)?.name ?? "Unassigned",
        header: "Campaign",
      },
      {
        id: "status",
        accessorFn: (r) =>
          r.suppressed
            ? "Suppressed"
            : r.replied_at
              ? "Replied"
              : "Ready for review",
        header: "Status",
      },
    ],
    [companies, campaigns, evidence, onSelect],
  );
  // React Compiler is not enabled. TanStack manages its own table state.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: contacts,
    columns,
    state: { globalFilter: filter },
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
  });
  return (
    <>
      <div className="toolbar">
        <input
          aria-label="Search leads"
          placeholder="Search contacts, companies, campaigns…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <span>{table.getFilteredRowModel().rows.length} contacts</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((h) => (
                  <th key={h.id}>
                    <button
                      className="sort"
                      onClick={h.column.getToggleSortingHandler()}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}{" "}
                      {h.column.getIsSorted() === "asc"
                        ? "↑"
                        : h.column.getIsSorted() === "desc"
                          ? "↓"
                          : ""}
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!contacts.length && (
          <div className="empty">
            <h3>No prospects yet</h3>
            <p>
              Import a CSV or add a prospect to start the acquisition workflow.
            </p>
          </div>
        )}
      </div>
      <div className="toolbar">
        <span>
          Page {table.getState().pagination.pageIndex + 1} of{" "}
          {Math.max(1, table.getPageCount())}
        </span>
        <button
          className="secondary"
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          Previous
        </button>
        <button
          className="secondary"
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          Next
        </button>
      </div>
    </>
  );
}
