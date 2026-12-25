import { useState, useCallback, useEffect } from "react";
import api from "../api/api";
import { AppContext } from "./context";
import { getSession, clearSession } from "../services/session";

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem("lg_lang") === "ta" ? "ta" : "en"; } catch { return "en"; }
  });
  const [registry, setRegistry] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/api/v1/classes", { signal: controller.signal, timeout: 8000 })
      .then(({ data }) => {
        const valid = data?.success && typeof data.registry_version === "string"
          && Array.isArray(data.classes) && data.classes.length
          && data.classes.every((item) => item && typeof item.healthy === "boolean"
            && [item.id, item.plant, item.condition].every((v) => typeof v === "string" && v.trim()));
        if (valid && !controller.signal.aborted) {
          setRegistry({
            ...data,
            count: data.classes.length,
            version: data.registry_version,
          });
        }
      })
      .catch(() => { /* The guide has a bundled offline list. */ });
    return () => controller.abort();
  }, []);

  const [session, setSession] = useState(() => getSession());

  const setLang = useCallback((next) => {
    try { localStorage.setItem("lg_lang", next); } catch { /* Session only. */ }
    setLangState(next);
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const signedIn = useCallback((nextSession) => setSession(nextSession), []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const user = session?.user || null;
  const historyUser = user?.username || null;

  return (
    <AppContext.Provider value={{ registry, lang, setLang, user, historyUser, signedIn, signOut }}>
      {children}
    </AppContext.Provider>
  );
}
