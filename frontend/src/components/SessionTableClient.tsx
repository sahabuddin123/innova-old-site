"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { assetUrl } from "@/lib/api";

export default function SessionTableClient({
  items,
}: {
  items: Array<Record<string, unknown>>;
}) {
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((row) => {
      const student = (row.students_info || row.StudentsInfo || row.student) as
        | Record<string, unknown>
        | undefined;
      const name = String(student?.sname || row.sname || row.name || "").toLowerCase();
      return name.includes(q);
    });
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * perPage;
  const paged = filtered.slice(start, start + perPage);

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div className="d-flex align-items-center gap-2 text-sm">
          <span>Show</span>
          <select
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
            className="form-select form-select-sm"
            style={{ width: 75 }}
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span>entries</span>
        </div>

        <div className="d-flex align-items-center gap-2 text-sm">
          <span>Search:</span>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="form-control form-control-sm"
            style={{ width: 200 }}
          />
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-bordered text-center bg-white align-middle">
          <thead>
            <tr>
              <th>#</th>
              <th>Image</th>
              <th>Students Name</th>
              <th>Status</th>
              <th className="text-center text-danger">Action</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((row, idx) => {
              const student = (row.students_info || row.StudentsInfo || row.student) as
                | Record<string, unknown>
                | undefined;
              const activeCode = Number(row.IsActive ?? 1);
              const statusInfo =
                activeCode === 1
                  ? { label: "Complete", cls: "text-success" }
                  : activeCode === 2
                  ? { label: "Waiting For Payments", cls: "text-info" }
                  : activeCode === 3
                  ? { label: "Postponed", cls: "text-warning" }
                  : { label: "Restricted", cls: "text-danger" };

              return (
                <tr key={String(row.id || idx)}>
                  <td>{start + idx + 1}</td>
                  <td>
                    {Boolean(student?.image) && (
                      <img
                        src={assetUrl(String(student?.image))}
                        alt={String(student?.sname || "")}
                        style={{ height: 50, width: 42, objectFit: "cover", margin: "0 auto", display: "block" }}
                      />
                    )}
                  </td>
                  <td>{String(student?.sname || row.sname || row.name || "-")}</td>
                  <td>
                    <b className={statusInfo.cls}>{statusInfo.label}</b>
                  </td>
                  <td className="text-center">
                    <Link href={`/frontend/${row.id}/registration`} className="btn btn-sm btn-info text-white">
                      View
                    </Link>
                  </td>
                </tr>
              );
            })}
            {paged.length === 0 && (
              <tr>
                <td colSpan={5} className="text-neutral-500 py-4">
                  এই সেশনে কোনো পরীক্ষার্থীর তথ্য পাওয়া যায়নি।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2 text-sm">
        <div>
          Showing {filtered.length === 0 ? 0 : start + 1} to {Math.min(start + perPage, filtered.length)} of{" "}
          {filtered.length} entries
        </div>
        <div className="btn-group">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="btn btn-sm btn-outline-secondary"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i + 1)}
              className={`btn btn-sm ${safePage === i + 1 ? "btn-primary" : "btn-outline-secondary"}`}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="btn btn-sm btn-outline-secondary"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
