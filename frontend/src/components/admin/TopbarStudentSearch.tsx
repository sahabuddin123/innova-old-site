"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, assetUrl } from "@/lib/api";
import { ActionIcon, FA_ICONS } from "@/components/admin/adminIcons";

interface QuickStudent {
  id: number;
  sname: string;
  phone?: string | null;
  image?: string | null;
  students_courses?: { name?: string | null } | null;
}

export default function TopbarStudentSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setResults([]);
      setLoading(false);
      return;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      apiFetch<QuickStudent[]>(`/admin/students?per_page=6&search=${encodeURIComponent(trimmed)}`, {
        authRole: "admin",
        signal: ctrl.signal,
      })
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setResults(Array.isArray(res.data) ? res.data : []);
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setResults([]);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    router.push(`/admin/students?q=${encodeURIComponent(q)}`);
  }

  return (
    <div ref={boxRef} className="position-relative" style={{ width: "100%", maxWidth: 360 }}>
      <form
        onSubmit={handleSubmit}
        className="d-flex align-items-center gap-2 px-3"
        style={{
          height: 36,
          borderRadius: 8,
          background: "var(--p13-surface-subtle)",
          border: "1px solid var(--p13-border-subtle)",
        }}
      >
        <input
          type="text"
          value={query}
          onFocus={() => query.trim().length > 0 && setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(e.target.value.trim().length > 0);
          }}
          placeholder="Search student..."
          aria-label="Search student"
          autoComplete="off"
          style={{
            border: "none",
            background: "transparent",
            color: "var(--p13-text)",
            fontSize: 13,
            width: "100%",
            outline: "none",
          }}
        />
        <button
          type="submit"
          aria-label="Search"
          className="border-0 bg-transparent p-0 d-inline-flex align-items-center"
          style={{ color: "var(--p13-muted)" }}
        >
          <ActionIcon icon={FA_ICONS.search} />
        </button>
      </form>

      {open && query.trim().length > 0 && (
        <div
          className="position-absolute w-100 mt-2 overflow-hidden"
          style={{
            zIndex: 1050,
            maxHeight: 320,
            overflowY: "auto",
            borderRadius: 16,
            background: "var(--p13-surface-strong)",
            backdropFilter: "blur(16px)",
            border: "1px solid var(--p13-border)",
            boxShadow: "var(--p13-shadow)",
          }}
        >
          {loading ? (
            <div className="p-2 px-3 small text-muted">Searching students...</div>
          ) : results.length === 0 ? (
            <div className="p-2 px-3 small text-muted">No matching students found.</div>
          ) : (
            <>
              {results.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  className="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2 px-3"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    router.push(`/admin/students/${stu.id}/view`);
                  }}
                >
                  {stu.image ? (
                    <img
                      src={assetUrl(stu.image)}
                      alt=""
                      className="rounded-circle border flex-shrink-0"
                      style={{ width: 30, height: 30, objectFit: "cover" }}
                    />
                  ) : (
                    <span
                      className="rounded-circle bg-primary bg-opacity-10 text-primary fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
                      style={{ width: 30, height: 30, fontSize: 12 }}
                    >
                      {(stu.sname || "S").slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="text-start overflow-hidden">
                    <div className="fw-semibold small text-truncate">
                      #{stu.id} — {stu.sname}
                    </div>
                    <div className="text-muted text-truncate" style={{ fontSize: 11 }}>
                      {[stu.phone, stu.students_courses?.name].filter(Boolean).join(" • ")}
                    </div>
                  </div>
                </button>
              ))}
              <button
                type="button"
                className="list-group-item list-group-item-action text-center small fw-semibold text-primary bg-light py-2"
                onClick={() => {
                  setOpen(false);
                  router.push(`/admin/students?q=${encodeURIComponent(query.trim())}`);
                }}
              >
                View all matches for &ldquo;{query.trim()}&rdquo; →
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
