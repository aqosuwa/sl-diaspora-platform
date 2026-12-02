import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { Avatar } from "./ProfessionalCard";
import { routeForQuery } from "../lib/search";

const SHELL_BG = "bg-[#e3ece7]";
// Colour of the big rounded panel; the active menu tab uses it to look cut out of the panel.
const PANEL_BG = "bg-[#f7faf8]";

/*
  The dark green sidebar layout shared by the member area, the Commission desk
  and the master admin console.

  nav:      [{ to, label, icon, end?, badge? }]
  profile:  { initial, name, sub, to?, tag? }
  footer:   extra content above the log out button
  actions:  buttons on the right of the desktop top bar
  search:   show the services search box (members only)
*/
function Sidebar({ nav, profile, footer, onLogout, label }) {
  const ProfileTag = profile.to ? Link : "div";
  return (
    <div className="no-scrollbar flex h-full flex-col overflow-y-auto rounded-[1.75rem] bg-green-dark py-5 pl-3 text-white">
      <Link to="/" className="mx-2 mr-5 flex items-center gap-2 text-white/70 transition hover:text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-gold">
          <Icon name="shield" size={14} />
        </span>
        <span className="font-display text-[13px] font-semibold tracking-tight">Diaspora Connect</span>
      </Link>

      <ProfileTag
        {...(profile.to ? { to: profile.to } : {})}
        className={`mr-3 mt-4 flex flex-col items-center rounded-2xl px-2 py-2 text-center ${profile.to ? "transition hover:bg-white/5" : ""}`}
      >
        <Avatar photo={profile.photo} text={profile.initial} size={56} bg="#e3b341" className="ring-4 ring-gold/25 ring-offset-2 ring-offset-green-dark" />
        <span className="mt-3 text-[13px] font-semibold uppercase tracking-[0.08em]">{profile.name}</span>
        <span className="mt-0.5 max-w-full truncate text-[11px] text-white/55">{profile.sub}</span>
        {profile.tag && (
          <span className="mt-2 rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-gold ring-1 ring-gold/25">
            {profile.tag}
          </span>
        )}
      </ProfileTag>

      <nav className="mt-4 flex flex-col gap-0.5" aria-label={label}>
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-l-2xl py-2 pl-4 pr-3 text-[12.5px] font-semibold uppercase tracking-[0.07em] transition ${
                isActive ? `cutout ${PANEL_BG} text-green-dark` : "mr-3 rounded-r-2xl text-white/70 hover:bg-white/[0.06] hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? "text-gold-dark" : "text-gold"}>
                  <Icon name={n.icon} size={17} />
                </span>
                <span className="min-w-0 flex-1 truncate">{n.label}</span>
                {n.badge > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-normal ${isActive ? "bg-green-dark text-white" : "bg-gold text-green-dark"}`}>
                    {n.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mr-3 mt-auto pt-4">
        {footer}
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

export default function AppShell({ nav, profile, footer, actions, bell, search = false, label = "Main", banner, onLogout, children }) {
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

  const sidebar = <Sidebar nav={nav} profile={profile} footer={footer} onLogout={onLogout} label={label} />;
  const totalBadges = nav.reduce((n, i) => n + (i.badge || 0), 0);

  return (
    <div className={`relative min-h-screen overflow-x-hidden ${SHELL_BG}`}>
      {/* Desktop backdrop: a gold circle top-left and a soft curve bottom-right, behind the panel. */}
      <div className="pointer-events-none fixed -left-36 -top-40 hidden h-[30rem] w-[30rem] rounded-full bg-gold lg:block" aria-hidden="true" />
      <div className="pointer-events-none fixed -bottom-48 -right-40 hidden h-[34rem] w-[46rem] rotate-[-12deg] rounded-[50%] bg-[#cfe0d6] lg:block" aria-hidden="true" />
      {/* Desktop sidebar */}
      <aside className="fixed bottom-9 left-8 top-9 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-green-dark px-4 text-white lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
        >
          <span className="space-y-1.5">
            <span className="block h-0.5 w-5 bg-white" />
            <span className="block h-0.5 w-5 bg-white" />
            <span className="block h-0.5 w-3.5 bg-gold" />
          </span>
          {totalBadges > 0 && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-green-dark" />}
        </button>
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white/10 text-gold">
            <Icon name="shield" size={14} />
          </span>
          <span className="truncate font-display text-[15px] font-semibold tracking-tight">Diaspora Connect</span>
        </Link>
        {bell && <span className="ml-auto">{bell(true)}</span>}
        {profile.to ? (
          <Link to={profile.to} aria-label={profile.name} className={`${bell ? "" : "ml-auto "} flex-shrink-0 rounded-full`}>
            <Avatar photo={profile.photo} text={profile.initial} size={32} bg="#e3b341" />
          </Link>
        ) : (
          <Avatar photo={profile.photo} text={profile.initial} size={32} bg="#e3b341" className="ml-auto" />
        )}
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-x-0 top-0 z-50 h-dvh lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-night/60 backdrop-blur-sm" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] p-3">{sidebar}</div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-green-dark"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="relative lg:my-5 lg:ml-24 lg:mr-5 lg:min-h-[calc(100vh-2.5rem)] lg:rounded-[2.25rem] lg:bg-[#f7faf8] lg:pb-6 lg:pl-[13rem] lg:shadow-[0_40px_80px_-50px_rgba(6,48,31,.45)]">
        {banner}
        {(search || actions) && (
          <div className="hidden items-center gap-3 px-8 pt-6 lg:flex">
            {search && (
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
            )}
            <div className="ml-auto flex items-center gap-3">{bell && bell(false)}{actions}</div>
          </div>
        )}
        <main>{children}</main>
      </div>
    </div>
  );
}

