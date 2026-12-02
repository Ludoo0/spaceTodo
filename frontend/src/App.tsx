import { useEffect, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { api } from "@/api";
import QuickCapture from "@/components/QuickCapture";
import Sidebar from "@/components/Sidebar";
import Capture from "@/pages/Capture";
import Home from "@/pages/Home";
import Inbox from "@/pages/Inbox";
import Review from "@/pages/Review";
import Settings from "@/pages/Settings";
import SpacePage from "@/pages/SpacePage";
import type { User } from "@/types";

const HIDE_QUICK_CAPTURE = new Set(["/capture", "/review"]);

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) {
    return <div className="boot-screen">wird geladen …</div>;
  }

  if (user === null) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>SpaceTodo</h1>
          <p>
            Ein ruhiger Ort für deine Aufgaben und Notizen &mdash; sortiert nach
            Lebensbereich.
          </p>
          <a className="btn btn-primary" href="/auth/login">
            Anmelden
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      <button
        type="button"
        className="mobile-topbar-toggle"
        aria-label="Menü öffnen"
        onClick={() => setSidebarOpen(true)}
      >
        ☰ <span className="brand-mark">◆</span> SpaceTodo
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Menü schließen"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        user={user}
        open={sidebarOpen}
        onNavigate={() => setSidebarOpen(false)}
      />

      <main className="content">
        {/* Not on /capture (own big input) and /review ("n" means Notiz there). */}
        {!HIDE_QUICK_CAPTURE.has(location.pathname) && <QuickCapture />}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/capture" element={<Capture />} />
          <Route path="/review" element={<Review />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/space/:id" element={<SpacePage />} />
        </Routes>
      </main>
    </div>
  );
}
