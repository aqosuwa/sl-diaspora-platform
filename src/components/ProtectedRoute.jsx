import { Navigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { SECTIONS } from "../data/master";

// Shown while the signed-in account is being loaded, so a refresh never
// bounces someone to a login page they don't need.
export function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
      <span className="flex items-center gap-3 text-sm font-medium text-muted">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-green/20 border-t-green" />
        Loading…
      </span>
    </div>
  );
}

export function MemberRoute({ children }) {
  const { currentMember, ready } = useApp();
  if (!ready) return <Loading />;
  if (!currentMember) return <Navigate to="/login" replace />;
  return children;
}

export function AdminRoute({ children }) {
  const { state, commissionStaff, ready } = useApp();
  if (!ready) return <Loading />;
  const ok = state.session.isAdmin && (state.session.commissionId ? !!commissionStaff : true);
  if (!ok) return <Navigate to="/admin/login" replace />;
  return children;
}

export function StaffRoute({ section, children }) {
  const { currentStaff, can, ready } = useApp();
  if (!ready) return <Loading />;
  if (!currentStaff) return <Navigate to="/master/login" replace />;
  if (section && !can(section)) {
    const first = SECTIONS.find((s) => can(s.key));
    return <Navigate to={first ? first.to : "/master/login"} replace />;
  }
  return children;
}

export function ProfessionalRoute({ children }) {
  const { currentProfessional, ready } = useApp();
  if (!ready) return <Loading />;
  if (!currentProfessional) return <Navigate to="/pro/login" replace />;
  return children;
}
