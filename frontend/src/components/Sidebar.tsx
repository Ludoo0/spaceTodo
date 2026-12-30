import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  PencilIcon,
  TrashIcon,
} from "@/components/Icons";
import Logo from "@/components/Logo";
import { useT } from "@/i18n";
import {
  ITEMS_CHANGED,
  SPACES_CHANGED,
  useWindowEvents,
} from "@/lib/itemsEvents";
import { isTypingTarget } from "@/lib/keyboard";
import type { Space, User } from "@/types";

const PALETTE = [
  "#5FA38C",
  "#6C86E0",
  "#E39A5B",
  "#A889D6",
  "#D4A13F",
  "#7FA8C9",
];

interface SidebarProps {
  user: User;
  open?: boolean;
  onNavigate?: () => void;
}

export default function Sidebar({ user, open, onNavigate }: SidebarProps) {
  const t = useT();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const [inboxCount, setInboxCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const load = useCallback(
    () =>
      api.spaces
        .list()
        .then(setSpaces)
        .catch(() => {}),
    [],
  );
  const loadInboxCount = useCallback(
    () =>
      api.items
        .list({ kind: "inbox" })
        .then((items) => setInboxCount(items.length))
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    load();
    loadInboxCount();
  }, [load, loadInboxCount]);

  // api.spaces/api.items mutations broadcast these events.
  useWindowEvents([SPACES_CHANGED], load);
  useWindowEvents([ITEMS_CHANGED], loadInboxCount);

  // Global shortcut: "/" opens the search.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      navigate("/search");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  async function createSpace(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const color = PALETTE[spaces.length % PALETTE.length];
    await api.spaces.create({ name: name.trim(), color });
    setName("");
    setAdding(false);
  }

  function startEdit(space: Space) {
    setEditingId(space.id);
    setEditValue(space.name);
  }

  async function commitEdit() {
    if (!editingId) return;
    const trimmed = editValue.trim();
    const id = editingId;
    setEditingId(null);
    if (trimmed) {
      await api.spaces.update(id, { name: trimmed });
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= spaces.length) return;
    const a = spaces[index];
    const b = spaces[target];
    const next = [...spaces];
    next[index] = b;
    next[target] = a;
    setSpaces(next); // optimistic
    await Promise.all([
      api.spaces.update(a.id, { position: target }),
      api.spaces.update(b.id, { position: index }),
    ]);
  }

  async function removeSpace(space: Space) {
    const ok = window.confirm(t.spaces.confirmDelete(space.name));
    if (!ok) return;
    await api.spaces.remove(space.id);
    if (location.pathname === `/space/${space.id}`) {
      navigate("/");
    }
  }

  return (
    <aside className={`sidebar${open ? " open" : ""}`}>
      <div className="brand">
        <Logo size={28} />
      </div>

      <NavLink
        to="/"
        end
        onClick={onNavigate}
        className={({ isActive }) =>
          `nav-item nav-home${isActive ? " active" : ""}`
        }
      >
        {t.nav.today}
      </NavLink>

      <NavLink
        to="/inbox"
        onClick={onNavigate}
        className={({ isActive }) =>
          `nav-item nav-inbox${isActive ? " active" : ""}`
        }
      >
        {t.nav.inbox}
        {inboxCount > 0 && (
          <span className="nav-badge" title={t.nav.unsorted(inboxCount)}>
            {inboxCount}
          </span>
        )}
      </NavLink>

      <NavLink
        to="/search"
        onClick={onNavigate}
        title={t.nav.searchHint}
        className={({ isActive }) =>
          `nav-item nav-search${isActive ? " active" : ""}`
        }
      >
        {t.nav.search}
      </NavLink>

      <NavLink
        to="/capture"
        onClick={onNavigate}
        className={({ isActive }) =>
          `nav-item nav-capture${isActive ? " active" : ""}`
        }
      >
        {t.nav.capture}
      </NavLink>

      <NavLink
        to="/review"
        onClick={onNavigate}
        className={({ isActive }) =>
          `nav-item nav-review${isActive ? " active" : ""}`
        }
      >
        {t.nav.review}
      </NavLink>

      <div className="sidebar-label">{t.spaces.heading}</div>
      <nav className="space-list">
        {spaces.map((s, i) => (
          <div
            key={s.id}
            className="space-row"
            style={{ "--space-color": s.color } as React.CSSProperties}
          >
            <div className="space-order-btns">
              <button
                type="button"
                className="order-btn"
                disabled={i === 0}
                aria-label={t.spaces.moveUp}
                onClick={() => move(i, -1)}
              >
                <ChevronUpIcon size={14} />
              </button>
              <button
                type="button"
                className="order-btn"
                disabled={i === spaces.length - 1}
                aria-label={t.spaces.moveDown}
                onClick={() => move(i, 1)}
              >
                <ChevronDownIcon size={14} />
              </button>
            </div>

            {editingId === s.id ? (
              <div className="space-edit">
                <input
                  className="space-edit-input"
                  // biome-ignore lint/a11y/noAutofocus: entering inline edit mode
                  autoFocus
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitEdit();
                    if (e.key === "Escape") setEditingId(null);
                  }}
                />
                <div className="space-color-picker">
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`space-color-swatch${
                        c.toLowerCase() === s.color.toLowerCase()
                          ? " active"
                          : ""
                      }`}
                      style={{ background: c }}
                      aria-label={t.spaces.color(c)}
                      // Keep focus in the name input so onBlur doesn't close the editor.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => api.spaces.update(s.id, { color: c })}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <NavLink
                to={`/space/${s.id}`}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `nav-item space-item${isActive ? " active" : ""}`
                }
              >
                <span className="space-dot" />
                {s.name}
              </NavLink>
            )}

            <div className="space-row-actions">
              <button
                type="button"
                className="icon-btn"
                title={t.spaces.rename}
                aria-label={t.spaces.renameNamed(s.name)}
                onClick={() => startEdit(s)}
              >
                <PencilIcon size={14} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-danger"
                title={t.common.delete}
                aria-label={t.spaces.deleteNamed(s.name)}
                onClick={() => removeSpace(s)}
              >
                <TrashIcon size={14} />
              </button>
            </div>
          </div>
        ))}
      </nav>

      {adding ? (
        <form className="add-space-form" onSubmit={createSpace}>
          <input
            placeholder={t.spaces.placeholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => !name && setAdding(false)}
          />
        </form>
      ) : (
        <button
          type="button"
          className="add-space-btn"
          onClick={() => setAdding(true)}
        >
          {t.spaces.add}
        </button>
      )}

      <div className="sidebar-footer">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            `nav-item nav-settings${isActive ? " active" : ""}`
          }
        >
          {t.nav.settings}
        </NavLink>
        <div className="user-name">
          {user.name || user.email || t.nav.account}
        </div>
        <button
          type="button"
          className="logout-btn"
          onClick={() => api.logout().then(() => (window.location.href = "/"))}
        >
          {t.nav.signOut}
        </button>
      </div>
    </aside>
  );
}
