import { useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import AppShell from "./AppShell";
import NotificationBell from "./NotificationBell";
import AlertTicker from "./AlertTicker";
import { memberExpiries } from "../lib/expiry";
import Icon from "./Icon";
import { Avatar } from "./ProfessionalCard";
import { useApp } from "../context/AppContext";
import { SECTIONS } from "../data/master";

// Pages that open inside the member sidebar layout once someone is signed in.
const MEMBER_PATHS = ["/dashboard", "/consular", "/referrals", "/jobs", "/businesses", "/events", "/community", "/youth", "/profile"];

const MEMBER_NAV = [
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

const AUTH_PATHS = ["/login", "/register", "/admin/login", "/master/login", "/reset-password", "/pro/login", "/pro/register"];
const PRO_NAV = [
  { to: "/pro", label: "Requests", icon: "briefcase", end: true },
  { to: "/pro/clients", label: "Clients", icon: "users" },
  { to: "/pro/profile", label: "My profile", icon: "user" },
];

const FACE_COLOURS = ["#e3b341", "#1eb53a", "#0f6aa6", "#f1f5f3", "#c98a2e"];

const topLight =
  "flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-green-dark ring-1 ring-green-dark/[0.06] transition hover:bg-green-50";
const topDark =
  "flex items-center gap-2 rounded-full bg-green px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-green-dark";

function initialOf(name) {
  return (name || "?").trim()[0];
}

export default function Layout() {
  const { state, currentMember, currentStaff, commissionStaff, currentProfessional, can, actions, recovering, syncError, clearSyncError } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pendingSignOut = useRef(null);

  // Sign out only after we have landed on the homepage, so the guard on the
  // protected page we are leaving never redirects to a login page.
  useEffect(() => {
    if (pendingSignOut.current && pathname === "/") {
      const fn = pendingSignOut.current;
      pendingSignOut.current = null;
      fn();
    }
  }, [pathname]);

  // Someone arriving from a password-reset email goes straight to the reset form.
  useEffect(() => {
    if (recovering && pathname !== "/reset-password") navigate("/reset-password");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recovering]);

  function signOut(fn) {
    pendingSignOut.current = fn;
    navigate("/");
  }

  const toast = syncError && (
    <div role="alert" className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-charcoal px-4 py-3 text-sm text-white shadow-lift sm:bottom-5">
      <span className="flex-1">{syncError}</span>
      <button onClick={clearSyncError} className="flex-shrink-0 font-semibold text-gold" aria-label="Dismiss">OK</button>
    </div>
  );
  const banner = state.siteSettings?.banner;
  const bannerTop = banner?.active && banner.text && (
    <div role="status" className="relative z-20 bg-gold px-4 py-2 text-center text-sm font-semibold text-green-dark">
      {banner.text}
    </div>
  );
  const bannerEl = (
    <>
      {bannerTop}
      {toast}
    </>
  );


  /* ---------- Member area ---------- */
  if (currentMember && MEMBER_PATHS.includes(pathname)) {
    const others = state.members.filter((m) => m.id !== currentMember.id && m.status !== "removed" && m.status !== "suspended");
    return (
      <AppShell
        label="Member"
        nav={MEMBER_NAV}
        bell={(dark) => <NotificationBell dark={dark} />}
        profile={{ initial: initialOf(currentMember.fullName), photo: currentMember.photo, name: currentMember.fullName, sub: currentMember.email, to: "/profile" }}
        search
        banner={<>{bannerEl}<AlertTicker /></>}
        onLogout={() => signOut(actions.logout)}
        actions={
          <>
            <Link to="/" className={topLight}><Icon name="globe" size={15} /> Main site</Link>
            <Link to="/consular" className={topDark}><Icon name="passport" size={15} /> New application</Link>
          </>
        }
        footer={
          <Link to="/community" className="block rounded-2xl px-3 py-2 transition hover:bg-white/5">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-gold">Active members</span>
            <span className="mt-2.5 flex items-center -space-x-2">
              {others.slice(0, 4).map((m, i) => (
                <span key={m.id} title={m.fullName} className="rounded-full ring-2 ring-green-dark">
                  <Avatar photo={m.photo} text={initialOf(m.fullName)} size={32} bg={FACE_COLOURS[i % FACE_COLOURS.length]} />
                </span>
              ))}
              {others.length > 4 && (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-green-dark ring-2 ring-green-dark">
                  +{others.length - 4}
                </span>
              )}
            </span>
          </Link>
        }
      >
        <Outlet />
      </AppShell>
    );
  }

  /* ---------- Professional portal ---------- */
  if (currentProfessional && pathname.startsWith("/pro") && !AUTH_PATHS.includes(pathname)) {
    return (
      <AppShell
        label="Professional"
        nav={PRO_NAV}
        profile={{
          initial: initialOf(currentProfessional.fullName.replace(/^(Dr\.?|Barrister|Solicitor)\s+/i, "")),
          name: currentProfessional.fullName,
          photo: currentProfessional.photo,
          sub: `${currentProfessional.category} · ${currentProfessional.city}`,
          to: "/pro/profile",
          tag: currentProfessional.verificationStatus === "verified" ? "Verified professional" : "Awaiting verification",
        }}
        banner={bannerEl}
        onLogout={() => signOut(actions.logout)}
        actions={<Link to="/" className={topLight}><Icon name="globe" size={15} /> Main site</Link>}
      >
        <Outlet />
      </AppShell>
    );
  }

  const staffSignOut = () => signOut(currentStaff ? actions.logoutStaff : actions.logoutAdmin);

  /* ---------- Commission desk ---------- */
  const adminOk = state.session.isAdmin && (state.session.commissionId ? !!commissionStaff : true);
  if (adminOk && pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const who = commissionStaff || currentStaff;
    const pendingVerifications =
      state.members.filter((m) => m.verificationStatus === "pending" && m.status !== "removed").length +
      state.professionals.filter((p) => p.verificationStatus === "pending").length;
    const newCases = state.consularCases.filter((c) => c.status === "Submitted").length;
    const newReferrals = state.referrals.filter((r) => r.status === "Submitted").length;
    const pendingAlerts = (state.alerts || []).filter((a) => a.status === "pending").length;
    const expiredDocs = state.members.filter((m) => m.status !== "removed" && memberExpiries(m).some((e) => e.state === "expired")).length;
    const pendingListings =
      state.jobs.filter((j) => j.status === "pending").length + state.businesses.filter((b) => b.status === "pending").length;

    const nav = [
      { to: "/admin", label: "Overview", icon: "home", end: true },
      { to: "/admin/verification", label: "Verification", icon: "idcard", badge: pendingVerifications },
      { to: "/admin/consular", label: "Consular cases", icon: "passport", badge: newCases },
      { to: "/admin/referrals", label: "Referrals", icon: "shieldCheck", badge: newReferrals },
      { to: "/admin/listings", label: "Listings", icon: "briefcase", badge: pendingListings },
      { to: "/admin/alerts", label: "Alerts", icon: "alert", badge: pendingAlerts },
      { to: "/admin/reminders", label: "Expiring IDs", icon: "bell", badge: expiredDocs },
      { to: "/admin/content", label: "Events & news", icon: "calendar" },
      ...(currentStaff ? [{ to: "/master", label: "Master admin", icon: "key", end: true }] : []),
    ];

    return (
      <AppShell
        label="Commission desk"
        nav={nav}
        profile={{
          initial: initialOf(who?.name || "Commission"),
          name: who?.name || "Commission staff",
          sub: who?.role || "Commission desk",
          tag: "Commission desk",
        }}
        banner={bannerEl}
        onLogout={staffSignOut}
        actions={<Link to="/" className={topLight}><Icon name="globe" size={15} /> Main site</Link>}
      >
        <Outlet />
      </AppShell>
    );
  }

  /* ---------- Master admin ---------- */
  if (currentStaff && pathname.startsWith("/master") && pathname !== "/master/login") {
    const openChats = (state.chatMessages || []).filter((m) => m.flagged && m.modStatus === "open").length;
    const openReports = (state.reports || []).filter((r) => r.status === "open").length;
    const pendingIds = state.members.filter((m) => m.verificationStatus === "pending" && m.status !== "removed").length;
    const badge = { chats: openChats, reports: openReports, ids: pendingIds };

    const nav = [
      ...SECTIONS.filter((s) => can(s.key)).map((s) => ({ to: s.to, label: s.key === "chats" ? "Moderation" : s.label, icon: s.icon, end: s.to === "/master", badge: badge[s.key] })),
      ...(state.session.isAdmin ? [{ to: "/admin", label: "Commission desk", icon: "passport", end: true }] : []),
    ];

    return (
      <AppShell
        label="Master admin"
        nav={nav}
        profile={{ initial: initialOf(currentStaff.name), name: currentStaff.name, sub: currentStaff.email, tag: currentStaff.role }}
        banner={bannerEl}
        onLogout={staffSignOut}
        actions={<Link to="/" className={topLight}><Icon name="globe" size={15} /> Main site</Link>}
      >
        <Outlet />
      </AppShell>
    );
  }

  /* ---------- Sign-in and register pages: full screen, no site chrome ---------- */
  if (AUTH_PATHS.includes(pathname)) {
    return (
      <>
        {bannerEl}
        <Outlet />
      </>
    );
  }

  /* ---------- Public site ---------- */
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      {bannerEl}
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
