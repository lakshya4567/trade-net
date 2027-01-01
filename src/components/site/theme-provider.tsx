import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type TradeNetTheme = "classic" | "obsidian" | "emerald" | "copper";

type ThemeContextValue = {
  theme: TradeNetTheme;
  setTheme: (theme: TradeNetTheme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "tradenet-theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<TradeNetTheme>("classic");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const next: TradeNetTheme = stored === "obsidian" ? "obsidian" : stored === "emerald" ? "emerald" : stored === "copper" ? "copper" : "classic";
    setThemeState(next);
    document.documentElement.dataset.theme = next;
  }, []);

  const setTheme = (next: TradeNetTheme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTradeNetTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTradeNetTheme must be used inside ThemeProvider");
  return value;
}
