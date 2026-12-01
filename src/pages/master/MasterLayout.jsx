import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { SECTIONS } from "../../data/master";
import { Loading } from "../../components/ProtectedRoute";

// The sidebar for this area comes from the shared AppShell in Layout.
// This route only guards access to each section.
export default function MasterLayout() {
  const { currentStaff, can, ready } = useApp();
  const { pathname } = useLocation();
  if (!ready) return <Loading />;
  if (!currentStaff) return <Navigate to="/master/login" replace />;

  const allowed = SECTIONS.filter((s) => can(s.key));
  const here = [...SECTIONS].reverse().find((s) => pathname === s.to || pathname.startsWith(s.to + "/"));
  if (here && !can(here.key)) return <Navigate to={allowed[0]?.to || "/master/login"} replace />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <Outlet />
    </div>
  );
}
