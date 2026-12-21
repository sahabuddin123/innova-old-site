"use client";

import React, { useMemo, useState } from "react";

export interface PermissionItem {
  id: number;
  name: string;
  guard_name?: string;
}

export interface PermissionGroup {
  key: string;
  label: string;
  section: string;
  permissions: PermissionItem[];
}

function formatActionLabel(permName: string, groupKey: string): string {
  const prefix = `${groupKey}-`;
  const suffix = permName.startsWith(prefix) ? permName.slice(prefix.length) : permName;
  const labelMap: Record<string, string> = {
    list: "List",
    view: "View",
    create: "Create",
    edit: "Edit",
    delete: "Delete",
    approve: "Approve",
    log: "Log",
    send: "Send",
  };
  return labelMap[suffix] || suffix.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

interface RolePermissionGridProps {
  groups: PermissionGroup[];
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

export default function RolePermissionGrid({
  groups,
  selected,
  onChange,
  disabled = false,
}: RolePermissionGridProps) {
  const [filterText, setFilterText] = useState("");

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const allPermissionNames = useMemo(() => {
    const names: string[] = [];
    groups.forEach((g) => g.permissions.forEach((p) => names.push(p.name)));
    return names;
  }, [groups]);

  const filteredSections = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const bySection = new Map<string, PermissionGroup[]>();
    groups.forEach((g) => {
      const matched =
        !q ||
        g.label.toLowerCase().includes(q) ||
        g.section.toLowerCase().includes(q) ||
        g.permissions.some((p) => p.name.toLowerCase().includes(q));
      if (!matched) return;
      const list = bySection.get(g.section) || [];
      list.push(g);
      bySection.set(g.section, list);
    });
    return Array.from(bySection.entries());
  }, [groups, filterText]);

  function toggleOne(permName: string, checked: boolean) {
    if (disabled) return;
    if (checked) {
      if (!selectedSet.has(permName)) {
        onChange([...selected, permName]);
      }
    } else {
      onChange(selected.filter((p) => p !== permName));
    }
  }

  function toggleGroup(group: PermissionGroup, checked: boolean) {
    if (disabled) return;
    const groupNames = group.permissions.map((p) => p.name);
    if (checked) {
      const next = new Set(selected);
      groupNames.forEach((n) => next.add(n));
      onChange(Array.from(next));
    } else {
      const remove = new Set(groupNames);
      onChange(selected.filter((n) => !remove.has(n)));
    }
  }

  function selectAll() {
    if (disabled) return;
    onChange(Array.from(new Set(allPermissionNames)));
  }

  function clearAll() {
    if (disabled) return;
    onChange([]);
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 p-2 bg-light rounded border">
        <div className="small fw-semibold text-dark">
          Selected: <span className="badge bg-primary">{selected.length}</span> / {allPermissionNames.length} permissions
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ width: 220 }}
            placeholder="Filter modules or permissions..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
          {!disabled && (
            <>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={selectAll}>
                Select All
              </button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={clearAll}>
                Clear All
              </button>
            </>
          )}
        </div>
      </div>

      {filteredSections.length === 0 ? (
        <div className="text-center text-muted py-4 border rounded">No permission groups match &ldquo;{filterText}&rdquo;.</div>
      ) : (
        filteredSections.map(([sectionName, sectionGroups]) => (
          <div key={sectionName} className="mb-4">
            <h6 className="text-uppercase text-muted small fw-bold mb-2 pb-1 border-bottom">{sectionName}</h6>
            <div className="row g-2">
              {sectionGroups.map((group) => {
                const groupPerms = group.permissions;
                const checkedCount = groupPerms.filter((p) => selectedSet.has(p.name)).length;
                const allChecked = groupPerms.length > 0 && checkedCount === groupPerms.length;
                const someChecked = checkedCount > 0 && checkedCount < groupPerms.length;

                return (
                  <div key={group.key} className="col-md-6 col-xl-4">
                    <div className={`border rounded p-2 h-100 ${allChecked ? "border-primary bg-primary-subtle bg-opacity-10" : "bg-white"}`}>
                      <div className="d-flex justify-content-between align-items-center pb-2 mb-2 border-bottom">
                        <div className="form-check mb-0">
                          <input
                            id={`group-all-${group.key}`}
                            type="checkbox"
                            className="form-check-input"
                            disabled={disabled}
                            checked={allChecked}
                            ref={(el) => {
                              if (el) el.indeterminate = someChecked;
                            }}
                            onChange={(e) => toggleGroup(group, e.target.checked)}
                          />
                          <label htmlFor={`group-all-${group.key}`} className="form-check-label fw-semibold small text-dark">
                            {group.label}
                          </label>
                        </div>
                        <span className="badge bg-light text-secondary border" style={{ fontSize: "11px" }}>
                          {checkedCount}/{groupPerms.length}
                        </span>
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        {groupPerms.map((perm) => {
                          const isChecked = selectedSet.has(perm.name);
                          return (
                            <div key={perm.id} className="form-check form-check-inline me-2 mb-1">
                              <input
                                id={`perm-${perm.id}`}
                                type="checkbox"
                                className="form-check-input"
                                disabled={disabled}
                                checked={isChecked}
                                onChange={(e) => toggleOne(perm.name, e.target.checked)}
                              />
                              <label
                                htmlFor={`perm-${perm.id}`}
                                className="form-check-label small"
                                title={perm.name}
                              >
                                {formatActionLabel(perm.name, group.key)}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
