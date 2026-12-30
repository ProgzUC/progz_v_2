import { useTableLabels } from "../../../hooks/useTableLabels";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import SkipLink from "../SkipLink/SkipLink";
import { useFocusTrap } from "../../../hooks/useFocusTrap";
import { getInitials } from "../../../utils/initials";
import "./PortalShell.css";

const linkClass = (base) => ({ isActive }) => `${base}${isActive ? " is-active" : ""}`;

function Avatar({ user }) {
  return (
    <span className="pz-avatar pz-avatar-solid">
      {user.image ? <img src={user.image} alt="" /> : getInitials(user.name)}
    </span>
  );
}

function SearchBox({ placeholder, search }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const text = query.trim().toLowerCase();
  const results = useMemo(() => (text ? search(text).slice(0, 8) : []), [search, text]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const go = (to) => {
    setQuery("");
    setOpen(false);
    navigate(to);
  };

  return (
    <form
      className="pz-search"
      role="search"
      ref={rootRef}
      onSubmit={(event) => {
        event.preventDefault();
        if (results[0]) go(results[0].to);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <i className="bi bi-search" aria-hidden="true" />
      <input
        type="search"
        value={query}
        placeholder={placeholder}
        aria-label={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
      />
      {open && text ? (
        <div className="pz-search-results">
          {results.length ? (
            results.map((item) => (
              <button key={item.id || item.to} type="button" onClick={() => go(item.to)}>
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </button>
            ))
          ) : (
            <p>Nothing matches “{query.trim()}”.</p>
          )}
        </div>
      ) : null}
    </form>
  );
}

function AccountMenu({ user, items, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="pz-account" ref={rootRef}>
      <button
        type="button"
        className="pz-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar user={user} />
      </button>
      {open ? (
        <div className="pz-account-menu" role="menu">
          <div className="pz-account-who">
            <Avatar user={user} />
            <div>
              <strong>{user.name}</strong>
              <span>{user.email || user.role}</span>
            </div>
          </div>
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              role="menuitem"
              className="pz-account-item"
              onClick={() => setOpen(false)}
            >
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            className="pz-account-item is-danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MoreSheet({ groups, onClose, onLogout }) {
  const trapRef = useFocusTrap(true, onClose);
  return (
    <div
      className="pz-sheet-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="pz-sheet" role="dialog" aria-modal="true" aria-label="All pages" ref={trapRef}>
        <div className="pz-sheet-head">
          <h2>All pages</h2>
          <button type="button" className="pz-icon-btn" aria-label="Close menu" onClick={onClose}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        <nav className="pz-sheet-grid" aria-label="All pages">
          {groups.flatMap((group) => group.items).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              state={item.state}
              className={linkClass("pz-sheet-item")}
              onClick={onClose}
            >
              <span className="pz-tile">
                <i className={`bi ${item.icon}`} aria-hidden="true" />
              </span>
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            className="pz-sheet-item"
            onClick={() => {
              onClose();
              onLogout();
            }}
          >
            <span className="pz-tile is-danger">
              <i className="bi bi-box-arrow-right" aria-hidden="true" />
            </span>
            Log out
          </button>
        </nav>
      </div>
    </div>
  );
}

/**
 * Frame shared by the student, trainer and admin portals:
 * full sidebar on desktop, icon rail on tablet, tab bar with a "More" sheet on phones.
 *
 * groups: [{ label, items: [{ to, label, icon, end, state, badge, tab }] }]
 *   `tab` is the short label of an item that also sits in the phone tab bar.
 */
export default function PortalShell({
  brand,
  home,
  groups,
  user,
  accountItems = [],
  search,
  searchPlaceholder,
  bell,
  dark = false,
  onToggleTheme,
  onLogout,
  children,
}) {
  const mainRef = useTableLabels();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const tabs = groups.flatMap((group) => group.items).filter((item) => item.tab);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="pz-shell">
      <SkipLink targetId="main-content" label="Skip to page content" />

      <aside className="pz-side">
        <Link to={home} className="pz-brand">
          <img src={brand.logo} alt="" />
          <span>
            {brand.name}
            <small>{brand.portal}</small>
          </span>
        </Link>
        <nav aria-label={`${brand.portal} pages`}>
          {groups.map((group) => (
            <div key={group.label} className="pz-side-group">
              <p>{group.label}</p>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  state={item.state}
                  className={linkClass("pz-side-link")}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge ? <b aria-label={`${item.badge} open`}>{item.badge}</b> : null}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button type="button" className="pz-side-link pz-side-logout" onClick={onLogout}>
          <i className="bi bi-box-arrow-right" aria-hidden="true" />
          <span>Log out</span>
        </button>
      </aside>

      <div className="pz-body">
        <header className="pz-top">
          <Link to={home} className="pz-top-brand">
            <img src={brand.logo} alt="" />
            <span>{brand.name}</span>
          </Link>
          <SearchBox key={location.pathname} placeholder={searchPlaceholder} search={search} />
          <div className="pz-top-actions">
            {onToggleTheme ? (
              <button
                type="button"
                className="pz-icon-btn"
                aria-label={dark ? "Use light theme" : "Use dark theme"}
                title={dark ? "Use light theme" : "Use dark theme"}
                onClick={onToggleTheme}
              >
                <i className={`bi ${dark ? "bi-sun" : "bi-moon"}`} aria-hidden="true" />
              </button>
            ) : null}
            {bell}
            <AccountMenu user={user} items={accountItems} onLogout={onLogout} />
          </div>
        </header>

        <main ref={mainRef} id="main-content" className="pz-main" tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav className="pz-tabbar" aria-label="Main pages">
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            state={item.state}
            className={linkClass("pz-tab")}
          >
            <i className={`bi ${item.icon}`} aria-hidden="true" />
            {item.tab}
            {item.badge ? <b aria-label={`${item.badge} open`}>{item.badge}</b> : null}
          </NavLink>
        ))}
        <button
          type="button"
          className="pz-tab"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <i className="bi bi-list" aria-hidden="true" />
          More
        </button>
      </nav>

      {moreOpen ? <MoreSheet groups={groups} onClose={closeMore} onLogout={onLogout} /> : null}
    </div>
  );
}
