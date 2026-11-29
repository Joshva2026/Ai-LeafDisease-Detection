import { useState, useCallback } from "react";
import { AppContext } from "./context";
import { getSession, clearSession } from "../services/session";


export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem("lg_lang") || "en");
  const [session, setSession] = useState(() => getSession());

  const setLang = useCallback((next) => {
    localStorage.setItem("lg_lang", next);
    setLangState(next);
  }, []);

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

