import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import StatCard, { RouteArt } from "../../components/StatCard";
import StatusPill from "../../components/StatusPill";
import Icon from "../../components/Icon";
import { PAYMENT_METHODS, gbp } from "../../data/payments";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const card = "rounded-[1.4rem] bg-white p-5 ring-1 ring-green-dark/[0.04] sm:p-6";
const CASE_STAGES = ["Submitted", "Under Review", "Processing", "Completed", "Withdrawn"];
const FACE_COLOURS = ["#e3b341", "#0a4d36", "#0f6aa6", "#14a6a0", "#c98a2e"];

function CardHead({ title, sub, to, linkLabel }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold text-charcoal">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      </div>
      {to && (
        <Link to={to} className="flex flex-shrink-0 items-center gap-1 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-green transition hover:bg-green-50">
          {linkLabel} <Icon name="arrowRight" size={12} />
        </Link>
      )}
    </div>
  );
}

export default function AdminOverview() {
  const { state, commissionStaff, currentStaff } = useApp();
  const who = commissionStaff || currentStaff;

  const pendingMembers = state.members.filter((m) => m.verificationStatus === "pending").length;
  const pendingPros = state.professionals.filter((p) => p.verificationStatus === "pending").length;
  const openCases = state.consularCases.filter((c) => !["Withdrawn", "Completed"].includes(c.status)).length;
  const openReferrals = state.referrals.filter((r) => !["Withdrawn", "Closed"].includes(r.status)).length;
  const pendingJobs = state.jobs.filter((j) => j.status === "pending").length;
  const pendingBiz = state.businesses.filter((b) => b.status === "pending").length;

  /* Fees by payment method */
  const paid = state.consularCases.filter((c) => c.payment && c.payment.status === "Paid");
  const feesCollected = paid.reduce((sum, c) => sum + c.payment.amount, 0);
  const byMethod = PAYMENT_METHODS.map((m) => ({
    ...m,
    total: paid.filter((c) => c.payment.method === m.id).reduce((s, c) => s + c.payment.amount, 0),
  }));
  const R = 52;
  const C = 2 * Math.PI * R;
  const arcs = byMethod
    .filter((m) => m.total > 0)
    .reduce((list, m) => {
      const prev = list[list.length - 1];
      const start = prev ? prev.offset + prev.len : 0;
      return [...list, { ...m, len: (m.total / feesCollected) * C, offset: start }];
    }, []);

  /* Cases by stage */
  const stages = CASE_STAGES.map((s) => ({ s, n: state.consularCases.filter((c) => c.status === s).length }));
  const stageMax = Math.max(1, ...stages.map((x) => x.n));

  const recentCases = [...state.consularCases].sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)).slice(0, 5);
  const recentMembers = [...state.members].sort((a, b) => new Date(b.joinedAt) - new Date(a.joinedAt)).slice(0, 5);
  const memberFor = (id) => state.members.find((m) => m.id === id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="home"
        eyebrow="Commission desk"
        title={who ? `Welcome, ${who.name.split(" ")[0]}` : "Commission dashboard"}
        sub={`${state.members.length} members · ${state.professionals.length} professionals · ${state.jobs.filter((j) => j.status === "published").length} live jobs · ${state.businesses.filter((b) => b.status === "published").length} live businesses`}
      />

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard to="/admin/verification" tone="gold" label="Pending verifications" value={pendingMembers + pendingPros} hint={`${plural(pendingMembers, "member", "members")} · ${plural(pendingPros, "professional", "professionals")}`} icon="idcard" />
        <StatCard to="/admin/consular" tone="green" label="Open consular cases" value={openCases} hint={`${state.consularCases.filter((c) => c.status === "Submitted").length} new`} icon="passport" />
        <StatCard to="/admin/referrals" tone="night" label="Active referrals" value={openReferrals} hint="UK and Sierra Leone" art={<RouteArt />} />
        <StatCard to="/admin/listings" tone="white" label="Listings to review" value={pendingJobs + pendingBiz} hint={`${plural(pendingJobs, "job", "jobs")} · ${plural(pendingBiz, "business", "businesses")}`} icon="briefcase" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className={`${card} xl:col-span-2`}>
          <CardHead title="Fees collected" sub="Consular payments by method" to="/admin/consular" linkLabel="Cases" />
          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative h-36 w-36 flex-shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={`Fees collected: ${gbp(feesCollected)}`}>
                <circle cx="70" cy="70" r={R} fill="none" stroke="#eef3f0" strokeWidth="16" />
                {arcs.map((a) => (
                  <circle
                    key={a.id}
                    cx="70" cy="70" r={R} fill="none" stroke={a.color} strokeWidth="16"
                    strokeDasharray={`${Math.max(0, a.len - (arcs.length > 1 ? 3 : 0))} ${C}`}
                    strokeDashoffset={-a.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-semibold tracking-tight text-charcoal">{gbp(feesCollected)}</span>
                <span className="text-[10px] text-muted">{paid.length} payments</span>
              </div>
            </div>
            <ul className="w-full space-y-2.5 text-[13px]">
              {byMethod.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: m.color }} />
                  <span className="flex-1 text-charcoal">{m.name}</span>
                  <span className="font-medium text-charcoal">{gbp(m.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={`${card} xl:col-span-3`}>
          <CardHead title="Cases by stage" sub="Every consular case on file" to="/admin/consular" linkLabel="Manage" />
          <div className="mt-5 space-y-3.5">
            {stages.map(({ s, n }, i) => (
              <div key={s} className="grid grid-cols-[8.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-[13px]">
                <span className="truncate text-muted">{s}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-[#eef3f0]">
                  <span
                    className={`block h-full rounded-full ${i % 2 ? "bg-gold" : "bg-green"}`}
                    style={{ width: `${n ? Math.max(6, (n / stageMax) * 100) : 0}%` }}
                  />
                </span>
                <span className="text-right font-semibold text-charcoal">{n}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className={`${card} xl:col-span-3`}>
          <CardHead title="Recent consular activity" sub="Latest applications" to="/admin/consular" linkLabel="View all" />
          {recentCases.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No consular cases submitted yet.</p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="whitespace-nowrap text-[11px] uppercase tracking-wider text-muted">
                  <th className="pb-2 font-medium">Application</th>
                  <th className="hidden pb-2 font-medium sm:table-cell">Member</th>
                  <th className="pb-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentCases.map((c) => (
                  <tr key={c.id} className="border-t border-dashed border-green-dark/10">
                    <td className="py-3 pr-3">
                      <span className="block font-medium text-charcoal">{c.type}</span>
                      <span className="font-mono text-[11px] text-muted">{c.caseRef}</span>
                    </td>
                    <td className="hidden py-3 pr-3 text-muted sm:table-cell">{memberFor(c.memberId)?.fullName || "Unknown member"}</td>
                    <td className="py-3 text-right"><StatusPill status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={`${card} xl:col-span-2`}>
          <CardHead title="Newest members" sub="Most recent sign-ups" to="/admin/verification" linkLabel="Verify" />
          <ul className="mt-4 space-y-1">
            {recentMembers.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3 rounded-xl py-2">
                <span
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                  style={{ background: FACE_COLOURS[i % FACE_COLOURS.length], color: i % 5 === 1 ? "#fff" : "#06301f" }}
                >
                  {m.fullName.trim()[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-charcoal">{m.fullName}</span>
                  <span className="text-xs text-muted">{m.city}</span>
                </span>
                <StatusPill status={m.verificationStatus} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
