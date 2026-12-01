import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import Icon from "./Icon";
import { routeForQuery } from "../lib/search";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: "home" },
  { to: "/consular", label: "Consular", icon: "passport" },
  { to: "/referrals", label: "Referrals", icon: "shieldCheck" },
  { to: "/jobs", label: "Jobs", icon: "briefcase" },
  { to: "/businesses", label: "Businesses", icon: "storefront" },
  { to: "/events", label: "Events", icon: "calendar" },
  { to: "/community", label: "Community", icon: "chat" },
  { to: "/youth", label: "Youth", icon: "leaf" },
  { to: "/profile", label: "My profile", icon: "user" },
];

const FACE_COLOURS = ["#e3b341", "#1eb53a", "#0f6aa6", "#f1f5f3", "#c98a2e"];

const SHELL_BG = "bg-[#e7eeea]";

function Sidebar({ onLogout }) {
  const { currentMember, state } = useApp();
  const first = currentMember.fullName.trim();
  const others = state.members.filter((m) => m.id !== currentMember.id && m.status !== "removed" && m.status !== "suspended");

  return (
    <div className="no-scrollbar flex h-full flex-col overflow-y-auto rounded-[1.75rem] bg-green-dark py-5 pl-3 text-white">
      <Link to="/" className="mx-2 mr-5 flex items-center gap-2 text-white/70 transition hover:text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-gold">
          <Icon name="shield" size={14} />
        </span>
        <span className="font-display text-[13px] font-semibold tracking-tight">Diaspora Connect</span>
      </Link>

      <Link to="/profile" className="mr-3 mt-4 flex flex-col items-center rounded-2xl px-2 py-2 text-center transition hover:bg-white/5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold font-display text-xl font-semibold text-green-dark ring-4 ring-gold/25 ring-offset-2 ring-offset-green-dark">
          {first[0]}
        </span>
        <span className="mt-3 text-[13px] font-semibold uppercase tracking-[0.08em]">{first}</span>
        <span className="mt-0.5 max-w-full truncate text-[11px] text-white/55">{currentMember.email}</span>
      </Link>

      <nav className="mt-4 flex flex-col gap-0.5" aria-label="Member">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-l-2xl py-2 pl-4 pr-3 text-[12.5px] font-semibold uppercase tracking-[0.07em] transition ${
                isActive ? `${SHELL_BG} text-green-dark` : "mr-3 rounded-r-2xl text-white/70 hover:bg-white/[0.06] hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? "text-gold-dark" : "text-gold"}>
                  <Icon name={n.icon} size={17} />
                </span>
                {n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mr-3 mt-auto pt-4">
        <Link to="/community" className="block rounded-2xl px-3 py-2 transition hover:bg-white/5">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-gold">Active members</span>
          <span className="mt-2.5 flex items-center -space-x-2">
            {others.slice(0, 4).map((m, i) => (
              <span
                key={m.id}
                title={m.fullName}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-green-dark ring-2 ring-green-dark"
                style={{ background: FACE_COLOURS[i % FACE_COLOURS.length] }}
              >
                {m.fullName.trim()[0]}
              </span>
            ))}
            {others.length > 4 && (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-green-dark ring-2 ring-green-dark">
                +{others.length - 4}
              </span>
            )}
          </span>
        </Link>
        <button
          onClick={onLogout}
          className="mt-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-[12.5px] font-semibold uppercase tracking-[0.07em] text-white/70 transition hover:bg-white/[0.06] hover:text-white"
        >
          <Icon name="logout" size={17} /> Log out
        </button>
      </div>
    </div>
  );
}

export default function MemberShell({ banner, onLogout: handleLogout, children }) {
  const { currentMember } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);


  function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(routeForQuery(query));
    setQuery("");
  }

  return (
    <div className={`min-h-screen ${SHELL_BG}`}>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 p-3 lg:block">
        <Sidebar onLogout={handleLogout} />
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-green-dark px-4 text-white lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
        >
          <span className="space-y-1.5">
            <span className="block h-0.5 w-5 bg-white" />
            <span className="block h-0.5 w-5 bg-white" />
            <span className="block h-0.5 w-3.5 bg-gold" />
          </span>
        </button>
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-gold">
            <Icon name="shield" size={14} />
          </span>
          <span className="font-display text-[15px] font-semibold tracking-tight">Diaspora Connect</span>
        </Link>
        <Link to="/profile" aria-label="My profile" className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-gold text-sm font-semibold text-green-dark">
          {currentMember.fullName.trim()[0]}
        </Link>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-x-0 top-0 z-50 h-dvh lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-night/60 backdrop-blur-sm" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] p-3">
            <Sidebar onLogout={handleLogout} />
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-green-dark"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="lg:pl-64">
        {banner}
        {/* Desktop top bar */}
        <div className="hidden items-center gap-3 px-8 pt-6 lg:flex">
          <form onSubmit={handleSearch} className="relative w-full max-w-sm">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" size={15} />
            </span>
            <span className="sr-only">Search services</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services, jobs, events"
              className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm outline-none ring-1 ring-green-dark/[0.06] transition focus:ring-green/40"
            />
          </form>
          <Link
            to="/"
            className="ml-auto flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-green-dark ring-1 ring-green-dark/[0.06] transition hover:bg-green-50"
          >
            <Icon name="globe" size={15} /> Main site
          </Link>
          <Link
            to="/consular"
            className="flex items-center gap-2 rounded-full bg-green px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-green-dark"
          >
            <Icon name="passport" size={15} /> New application
          </Link>
        </div>

        <main>{children}</main>
      </div>
    </div>
  );
}
