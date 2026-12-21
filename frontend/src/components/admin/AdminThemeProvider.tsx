"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type AdminTheme = "light" | "dark";

const THEME_STORAGE_KEY = "innova_admin_theme";

interface AdminThemeContextValue {
  theme: AdminTheme;
  setTheme: (next: AdminTheme) => void;
  toggleTheme: () => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function useAdminTheme(): AdminThemeContextValue {
  return useContext(AdminThemeContext);
}

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        setThemeState(saved);
        document.documentElement.setAttribute("data-admin-theme", saved);
        return;
      }
      const prefersDark =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      const initial: AdminTheme = prefersDark ? "dark" : "light";
      setThemeState(initial);
      document.documentElement.setAttribute("data-admin-theme", initial);
    } catch {
      document.documentElement.setAttribute("data-admin-theme", "light");
    }
  }, []);

  const setTheme = useCallback((next: AdminTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      document.documentElement.setAttribute("data-admin-theme", next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AdminTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
        document.documentElement.setAttribute("data-admin-theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <AdminThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </AdminThemeContext.Provider>
  );
}
