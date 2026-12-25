import { useEffect, useState } from "react";

export const THEME_KEY = "leafguard-theme";
export const nextTheme = (current) => current === "dark" ? "light" : "dark";
export function resolveTheme(saved, systemDark) { return saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light"; }

function getPreference() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY) ?? window.localStorage.getItem("lg_theme");
    return saved === "light" || saved === "dark" ? saved : null;
  } catch { return null; }
}

export function useTheme() {
  const [choice, setChoice] = useState(getPreference);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  const theme = resolveTheme(choice,systemDark);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const listener = (e) => setSystemDark(e.matches);
    media?.addEventListener?.("change", listener);
    return () => media?.removeEventListener?.("change",listener);
  },[]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  },[theme]);
  const toggle = () => {
    const next = nextTheme(theme);
    setChoice(next);
    try { window.localStorage.setItem(THEME_KEY,next); } catch { /* preference still applies */ }
  };
  return { theme,toggle };
}
