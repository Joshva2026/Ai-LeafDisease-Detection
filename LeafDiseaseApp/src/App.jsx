import { useState, useCallback } from "react";
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { AppProvider } from "./lg/AppContext";
import { useApp } from "./lg/useApp";
import AppShell from "./lg/AppShell";
import Intro from "./lg/Intro";
import LeafScanner from "./lg/pages/LeafScanner";
import Home from "./lg/pages/Home";
import AgroChat from "./lg/pages/AgroChat";
import DiseaseGuide from "./lg/pages/DiseaseGuide";
import Advisory from "./lg/pages/Advisory";
import Records from "./lg/pages/Records";
import Login from "./lg/pages/Login";
import Profile from "./lg/pages/Profile";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";

// Shown on every app open: the cinematic intro, then the sign-in page (or home if already signed in).
function IntroGate({ children }) {
  const { user } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [playing, setPlaying] = useState(true);

  const finish = useCallback(() => {
    setPlaying(false);
    // Only the home page is redirected; a deep link (e.g. the disease guide) opens where it points.
    if (location.pathname === "/") {
      navigate(user ? "/" : "/login", { replace: true });
    }
  }, [navigate, location.pathname, user]);

  return (
    <>
      {playing && <Intro onDone={finish} />}
      {children}
    </>
  );
}

// Freeze the route for each exiting animation. Otherwise the incoming page
// mounts twice and can discard a photo selected during the transition.
function AppRoutes() {
  const location = useLocation();
  return (
    <AppShell>
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route path="/scan" element={<LeafScanner />} />
        <Route path="/chat" element={<AgroChat />} />
        <Route path="/guide" element={<DiseaseGuide />} />
        <Route path="/advisory" element={<Advisory />} />
        <Route path="/records" element={<Records />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

// HashRouter so the app also works inside the Android WebView (no server rewrites needed).
export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <HashRouter>
          <IntroGate>
            <AppRoutes />
          </IntroGate>
        </HashRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
