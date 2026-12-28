import { useState, useCallback, useEffect, useRef, lazy, Suspense } from "react";
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { AppProvider } from "./lg/AppContext";
import { useApp } from "./lg/useApp";
import AppShell from "./lg/AppShell";
import Intro from "./lg/Intro";
import Home from "./lg/pages/Home";
import { t } from "./lg/i18n";
import { MotionConfig } from "framer-motion";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";

const LeafScanner = lazy(() => import("./lg/pages/LeafScanner"));
const AgroChat = lazy(() => import("./lg/pages/AgroChat"));
const DiseaseGuide = lazy(() => import("./lg/pages/DiseaseGuide"));
const Advisory = lazy(() => import("./lg/pages/Advisory"));
const Records = lazy(() => import("./lg/pages/Records"));
const Login = lazy(() => import("./lg/pages/Login"));
const Profile = lazy(() => import("./lg/pages/Profile"));

// Show the brief brand reveal when entering the root page, not when opening a direct task link.
function IntroGate({ children }) {
  const { user } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [playing, setPlaying] = useState(() => location.pathname === "/");
  const initialEntry = useRef(true);
  useEffect(() => {
    if (!initialEntry.current) return;
    initialEntry.current = false;
    // Prepare the actual destination behind the cover so a guest never sees
    // a flash of Home during exit. Direct task routes remain untouched.
    if (location.pathname === "/" && !user) navigate("/login", { replace: true });
  }, [location.pathname, navigate, user]);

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
      <div style={{display: "contents"}} inert={playing ? true : undefined}>{children}</div>
    </>
  );
}

function RouteLoading() {
  const { lang } = useApp();
  return <div className="lg-card lg-empty" role="status">{t(lang, "route_loading")}</div>;
}

// Freeze the route for each exiting animation. Otherwise the incoming page
// mounts twice and can discard a photo selected during the transition.
function AppRoutes() {
  const location = useLocation();
  return (
    <AppShell>
      <Suspense fallback={<RouteLoading />}>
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
      </Suspense>
    </AppShell>
  );
}

// HashRouter so the app also works inside the Android WebView (no server rewrites needed).
export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MotionConfig reducedMotion="user">
          <HashRouter>
            <IntroGate>
              <AppRoutes />
            </IntroGate>
          </HashRouter>
        </MotionConfig>
      </AppProvider>
    </ErrorBoundary>
  );
}
