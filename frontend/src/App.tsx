import { useEffect, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { api, loginUrl } from "@/api";
import { MenuIcon } from "@/components/Icons";
import Logo from "@/components/Logo";
import QuickCapture from "@/components/QuickCapture";
import Sidebar from "@/components/Sidebar";
import UndoToast from "@/components/UndoToast";
import { setLanguage, useT } from "@/i18n";
import Capture from "@/pages/Capture";
import Connect from "@/pages/Connect";
import Home from "@/pages/Home";
import Inbox from "@/pages/Inbox";
import Review from "@/pages/Review";
import Search from "@/pages/Search";
import Settings from "@/pages/Settings";
import SpacePage from "@/pages/SpacePage";
import type { User } from "@/types";

const HIDE_QUICK_CAPTURE = new Set(["/capture", "/review", "/search"]);

export default function App() {
  const t = useT();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    api
      .me()
      .then((me) => {
        setLanguage(me.language);
        setUser(me);
      })
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) {
    return <div className="boot-screen">{t.common.loading}</div>;
  }

  if (user === null) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <Logo size={44} className="login-logo" />
          <p>{t.login.claim}</p>
          <a className="btn btn-primary btn-block" href={loginUrl()}>
            {t.login.signIn}
          </a>
        </div>
      </div>
    );
  }

  // Consent page for AI assistants, without the rest of the app around it
  if (location.pathname === "/connect") return <Connect user={user} />;

  return (
    <div className="shell">
      <button
        type="button"
        className="mobile-topbar-toggle"
        aria-label={t.nav.openMenu}
        onClick={() => setSidebarOpen(true)}
      >
        <span className="mobile-topbar-menu">
          <MenuIcon size={20} />
        </span>
        <Logo size={26} />
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label={t.nav.closeMenu}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        user={user}
        open={sidebarOpen}
        onNavigate={() => setSidebarOpen(false)}
      />

      <main className="content">
        {/* Not on /capture and /search (own big input) and /review (has its own shortcuts). */}
        {!HIDE_QUICK_CAPTURE.has(location.pathname) && <QuickCapture />}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/capture" element={<Capture />} />
          <Route path="/review" element={<Review />} />
          <Route path="/search" element={<Search />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/space/:id" element={<SpacePage />} />
        </Routes>
      </main>

      <UndoToast />
    </div>
  );
}
