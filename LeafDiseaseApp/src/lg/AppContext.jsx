import { useState, useCallback, useEffect } from "react";
import { AppContext } from "./context";
import { getSession, clearSession } from "../services/session";


export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => { try { return localStorage.getItem("lg_lang") === "ta" ? "ta" : "en"; } catch { return "en"; } });
  const [session, setSession] = useState(() => getSession());

  const setLang = useCallback((next) => {
    try { localStorage.setItem("lg_lang", next); } catch { /* storage unavailable */ }
    setLangState(next);
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const signedIn = useCallback((nextSession) => setSession(nextSession), []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const user = session?.user || null;
  // History key: each signed-in user has their own list on this device; guests share "guest".
  const historyUser = user?.username || null;

  return (
    <AppContext.Provider value={{ lang, setLang, user, historyUser, signedIn, signOut }}>
      {children}
    </AppContext.Provider>
  );
}

