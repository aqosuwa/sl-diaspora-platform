import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import MemberShell from "./MemberShell";
import { useApp } from "../context/AppContext";

// Pages that open inside the member sidebar layout once someone is signed in.
const MEMBER_PATHS = ["/dashboard", "/consular", "/referrals", "/jobs", "/businesses", "/events", "/community", "/youth", "/profile"];

export default function Layout() {
  const { state, currentMember, actions } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const loggingOut = useRef(false);

  // Sign out only after we have landed on the homepage, so the guard on the
  // member page we are leaving never redirects to /login.
  useEffect(() => {
    if (loggingOut.current && pathname === "/") {
      loggingOut.current = false;
      actions.logout();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function memberLogout() {
    loggingOut.current = true;
    navigate("/");
  }
  const banner = state.siteSettings?.banner;
  const bannerEl = banner?.active && banner.text && (
    <div role="status" className="relative z-40 bg-gold px-4 py-2 text-center text-sm font-semibold text-green-dark">
      {banner.text}
    </div>
  );

  if (currentMember && MEMBER_PATHS.includes(pathname)) {
    return (
      <MemberShell banner={bannerEl} onLogout={memberLogout}>
        <Outlet />
      </MemberShell>
    );
  }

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
