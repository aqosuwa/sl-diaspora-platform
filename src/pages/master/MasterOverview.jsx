import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import Card from "../../components/Card";
import StatCard from "../../components/StatCard";
import { PageHead, fmt } from "./ui";

export default function MasterOverview() {
  const { state, currentStaff, can } = useApp();
  const members = state.members.filter((m) => m.status !== "removed");
  const pendingIds = members.filter((m) => m.verificationStatus === "pending").length;
  const flagged = (state.chatMessages || []).filter((m) => m.flagged && m.modStatus === "open").length;
  const reports = (state.reports || []).filter((r) => r.status === "open").length;
  const suspended = members.filter((m) => m.status === "suspended").length;

  const tiles = [
    { key: "ids", to: "/master/ids", label: "IDs awaiting review", value: pendingIds, tone: "gold", icon: "idcard", hint: pendingIds ? "Check against profiles" : "All clear" },
    { key: "chats", to: "/master/chats", label: "Flagged chat messages", value: flagged, tone: "green", icon: "chat", hint: flagged ? "Waiting for a moderator" : "All clear" },
    { key: "reports", to: "/master/reports", label: "Open reports", value: reports, tone: "night", icon: "flag", hint: reports ? "From members" : "All clear" },
    { key: "members", to: "/master/members", label: "Active members", value: members.filter((m) => m.status !== "suspended").length, tone: "white", icon: "users", hint: `${suspended} suspended` },
  ].filter((t) => can(t.key));

  return (
    <div>
      <PageHead title={`Welcome, ${currentStaff.name.split(" ")[0]}`} sub={`${currentStaff.role}. Here is what needs attention.`} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tiles.map((t) => (
          <StatCard key={t.key} to={t.to} tone={t.tone} label={t.label} value={t.value} hint={t.hint} icon={t.icon} />
        ))}
      </div>

      {can("audit") && (
        <Card className="mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg">Recent activity</h2>
            <Link to="/master/audit" className="text-sm font-semibold text-green hover:underline">View full log</Link>
          </div>
          {(state.auditLog || []).length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing yet. Every admin action will be recorded here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-green-dark/10">
              {state.auditLog.slice(0, 6).map((a) => (
                <li key={a.id} className="py-2.5 text-sm">
                  <span className="font-semibold text-charcoal">{a.actor}</span> <span className="text-charcoal/80">{a.action}</span>
                  <div className="text-xs text-muted">{fmt(a.at)}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {state.session.isAdmin && (
        <p className="mt-6 text-sm text-muted">
          Need the consular desk? <Link to="/admin" className="font-semibold text-green hover:underline">Open the Commission desk</Link>.
        </p>
      )}
    </div>
  );
}
