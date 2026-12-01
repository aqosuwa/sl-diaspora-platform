import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import Icon from "./Icon";
import { routeForQuery } from "../lib/search";

const memberLinks = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/consular", label: "Consular" },
  { to: "/referrals", label: "Referrals" },
  { to: "/jobs", label: "Jobs" },
  { to: "/businesses", label: "Businesses" },
  { to: "/events", label: "Events" },
  { to: "/community", label: "Community" },
  { to: "/youth", label: "Youth" },
];

const publicLinks = [
  { to: "/consular", label: "Consular services" },
  { to: "/referrals", label: "Referrals" },
  { to: "/jobs", label: "Jobs" },
  { to: "/events", label: "Events" },
];

const linkClass = (dark) => ({ isActive }) =>
  `tab-link whitespace-nowrap rounded-full px-3 py-1.5 text-[13.5px] font-medium transition ${
    dark
      ? isActive ? "active bg-white/10 text-white" : "text-white/70 hover:text-white"
      : isActive ? "active bg-green-50 text-green" : "text-ink/65 hover:bg-black/[0.04] hover:text-ink"
  }`;

const mobileLinkClass = ({ isActive }) =>
  `rounded-xl px-3 py-3 text-base font-semibold ${isActive ? "bg-green-50 text-green" : "text-ink/80"}`;

export default function Navbar() {
  const { currentMember, currentStaff, state, actions } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const loggingOut = useRef(false);
  const isStaff = !!currentStaff;
  const isAdmin = state.session.isAdmin || isStaff;

  // Clear the session only after we have actually landed on the homepage,
  // so the route guards on the page we are leaving never redirect to /login.
  function clearSession() {
    if (isStaff) actions.logoutStaff();
    else if (isAdmin) actions.logoutAdmin();
    else actions.logout();
  }

  useEffect(() => {
    if (loggingOut.current && location.pathname === "/") {
      loggingOut.current = false;
      clearSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => setOpen(false), [location.pathname]);

  function handleLogout() {
    if (location.pathname === "/") {
      clearSession();
      return;
    }
    loggingOut.current = true;
    navigate("/");
  }

  function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(routeForQuery(query));
    setQuery("");
  }

  // Signed-in members have their full menu in the sidebar, so on the public
  // pages the desktop bar keeps the short public list; the phone menu lists everything.
  const mobileLinks = currentMember ? memberLinks : null;
  const links = currentMember
    ? publicLinks
    : isStaff
    ? [
        { to: "/master", label: "Master admin" },
        ...(state.session.isAdmin ? [{ to: "/admin", label: "Commission desk" }] : []),
      ]
    : isAdmin
    ? [{ to: "/admin", label: "Commission desk" }]
    : publicLinks;
  const initial = currentMember ? currentMember.fullName.trim()[0] : "A";
  const dark = location.pathname === "/";

  return (
    <header className="sticky top-0 z-40">
      <div className="flag-band">
        <span className="s1" />
        <span className="s2" />
        <span className="s3" />
      </div>
      <div className={dark ? "border-b border-white/[0.07] bg-night text-white" : "border-b border-green-dark/[0.07] bg-white/85 backdrop-blur-xl"}>
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-gold ${dark ? "bg-white/10 ring-1 ring-white/15" : "bg-gradient-to-br from-green to-green-dark shadow-card"}`}>
              <Icon name="shield" size={18} />
            </span>
            <span className="min-w-0 leading-tight">
              <span className={`block truncate whitespace-nowrap font-display text-[15px] font-semibold tracking-tight min-[380px]:text-[16.5px] ${dark ? "text-white" : "text-green-dark"}`}>
                Diaspora Connect
              </span>
              <span className={`hidden whitespace-nowrap text-[11px] font-medium min-[430px]:block ${dark ? "text-white/55" : "text-muted"}`}>
                Sierra Leone High Commission, UK
              </span>
            </span>
          </Link>

          <nav className="ml-6 hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === "/admin" || l.to === "/master"} className={linkClass(dark)}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex flex-shrink-0 items-center gap-1.5 sm:gap-2">
            <form onSubmit={handleSearch} className="hidden min-[1360px]:flex">
              <label className="relative">
                <span className="sr-only">Search services</span>
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <Icon name="search" size={14} />
                </span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search services"
                  className={`w-44 rounded-full border py-2 pl-9 pr-3 text-sm outline-none transition focus:w-56 ${dark ? "border-white/15 bg-white/5 text-white placeholder:text-white/50 focus:border-white/40" : "border-green-dark/10 bg-cream focus:border-green focus:bg-white"}`}
                />
              </label>
            </form>

            {currentMember && (
              <Link
                to="/dashboard"
                className={`flex items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 pr-3.5 text-sm font-semibold transition ${dark ? "bg-white text-green-dark hover:bg-green-50" : "bg-green text-white hover:bg-green-dark"}`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold text-sm font-bold text-green-dark">
                  {initial}
                </span>
                <span className="hidden min-[380px]:inline">My dashboard</span>
              </Link>
            )}
            {(currentMember || isAdmin) && (
              <button
                onClick={handleLogout}
                className={`hidden whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition sm:inline-flex ${dark ? "border-white/20 text-white hover:bg-white/10" : "border-green-dark/15 text-green-dark hover:border-green hover:bg-green-50"}`}
              >
                <span>Log out<span className="hidden sm:inline">{isAdmin ? " of staff" : ""}</span></span>
              </button>
            )}
            {!currentMember && !isAdmin && (
              <>
                <Link to="/login" className={`hidden px-3 py-2 text-sm font-semibold sm:inline ${dark ? "text-white/80 hover:text-white" : "text-ink/80 hover:text-green"}`}>
                  Log in
                </Link>
                <Link
                  to="/register"
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${dark ? "bg-white text-green-dark hover:bg-green-50" : "bg-green text-white shadow-card hover:bg-green-dark"}`}
                >
                  Register
                </Link>
              </>
            )}
            <button
              className={`flex h-10 w-10 items-center justify-center rounded-full lg:hidden ${dark ? "hover:bg-white/10" : "hover:bg-black/5"}`}
              onClick={() => setOpen((o) => !o)}
              aria-label="Menu"
              aria-expanded={open}
            >
              <div className="space-y-1.5">
                <span className={`block h-0.5 w-5 transition ${dark ? "bg-white" : "bg-green-dark"} ${open ? "translate-y-2 rotate-45" : ""}`} />
                <span className={`block h-0.5 w-5 transition ${dark ? "bg-white" : "bg-green-dark"} ${open ? "opacity-0" : ""}`} />
                <span className={`block h-0.5 w-5 transition ${dark ? "bg-white" : "bg-green-dark"} ${open ? "-translate-y-2 -rotate-45" : ""}`} />
              </div>
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-green-dark/10 bg-white px-4 pb-5 pt-3 lg:hidden">
            <form onSubmit={handleSearch} className="mb-3 flex items-center gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search services"
                className="w-full rounded-full border-[1.5px] border-green-dark/10 bg-cream px-4 py-2.5 text-sm outline-none focus:border-green"
              />
              <button type="submit" aria-label="Search" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-green text-white">
                <Icon name="search" size={15} />
              </button>
            </form>
            <div className="flex flex-col gap-1">
              {(mobileLinks || links).map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === "/admin" || l.to === "/master"} className={mobileLinkClass}>
                  {l.label}
                </NavLink>
              ))}
              {currentMember && (
                <NavLink to="/profile" className={mobileLinkClass}>
                  My profile
                </NavLink>
              )}
              {(currentMember || isAdmin) && (
                <button onClick={handleLogout} className="mt-2 rounded-xl border border-green-dark/15 px-3 py-3 text-left text-base font-semibold text-green-dark">
                  Log out{isAdmin ? " of staff" : ""}
                </button>
              )}
              {!currentMember && !isAdmin && (
                <>
                  <NavLink to="/login" className={mobileLinkClass}>Log in</NavLink>
                  <NavLink to="/register" className={mobileLinkClass}>Register</NavLink>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
