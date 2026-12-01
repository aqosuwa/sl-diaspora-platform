import { Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import StatusPill from "../../components/StatusPill";
import Icon from "../../components/Icon";
import { audienceMatches } from "../../data/master";
import { gbp } from "../../data/payments";

const ACTIVE = ["Submitted", "Under Review", "Processing"];
const card = "rounded-[1.4rem] bg-white p-5 shadow-[0_1px_2px_rgba(6,48,31,.04)] sm:p-6";

/* ---------- small chart helpers (plain SVG, no library) ---------- */

function smoothPath(pts, floor = Infinity) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(floor, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(floor, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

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

/* Dotted map with arcs between London and Freetown, used on the dark stat card. */
function RouteArt() {
  const dots = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) {
    if ((x * 7 + y * 3) % 5 === 0 || (x > 3 && x < 12 && y > 1 && y < 7 && (x + y) % 2 === 0)) dots.push([x * 9 + 4, y * 9 + 4]);
  }
  return (
    <svg viewBox="0 0 148 84" className="h-full w-full" aria-hidden="true">
      {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.1" fill="rgba(255,255,255,.22)" />)}
      <path d="M40 20 Q 70 -6 108 60" fill="none" stroke="#e3b341" strokeWidth="1.3" strokeDasharray="3 3" />
      <path d="M40 20 Q 60 40 108 60" fill="none" stroke="#e3b341" strokeOpacity=".5" strokeWidth="1" />
      <path d="M40 20 Q 96 18 132 34" fill="none" stroke="#e3b341" strokeOpacity=".35" strokeWidth="1" />
      <circle cx="40" cy="20" r="3" fill="#e3b341" />
      <circle cx="108" cy="60" r="3" fill="#e3b341" />
      <circle cx="132" cy="34" r="2.2" fill="#e3b341" fillOpacity=".7" />
    </svg>
  );
}

function StatCard({ to, tone, label, value, hint, icon, art }) {
  const tones = {
    gold: "bg-gold text-green-dark",
    green: "bg-green text-white",
    night: "bg-green-dark text-white",
    white: "bg-white text-charcoal",
  };
  return (
    <Link to={to} className={`group relative flex min-h-[8.5rem] overflow-hidden rounded-[1.4rem] p-4 sm:p-5 transition hover:-translate-y-0.5 hover:shadow-lift ${tones[tone]}`}>
      <div className="relative z-10 flex flex-col">
        <span className={`text-[12px] font-medium ${tone === "gold" ? "text-green-dark/70" : tone === "white" ? "text-muted" : "text-white/65"}`}>{label}</span>
        <span className="mt-1 font-display text-[2.1rem] font-semibold leading-none tracking-tight">{value}</span>
        <span className={`mt-auto pt-4 text-xs font-medium ${tone === "gold" ? "text-green-dark/75" : tone === "white" ? "text-muted" : "text-white/70"}`}>{hint}</span>
      </div>
      <div className="pointer-events-none absolute -bottom-3 -right-3 h-28 w-40 opacity-50 sm:opacity-90">
        {art || (
          <span className={`absolute bottom-3 right-4 ${tone === "gold" ? "text-green-dark/15" : tone === "white" ? "text-green/10" : "text-white/15"}`}>
            <Icon name={icon} size={96} strokeWidth={1.2} />
          </span>
        )}
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { state, currentMember } = useApp();
  const myCases = state.consularCases.filter((c) => c.memberId === currentMember.id);
  const myReferrals = state.referrals.filter((r) => r.memberId === currentMember.id);
  const myJobApplications = state.jobs.filter((j) => j.applicants?.includes(currentMember.id));
  const notices = (state.broadcasts || []).filter((b) => audienceMatches(b, currentMember)).slice(0, 3);
  const messages = state.chatMessages || [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = [...state.events]
    .filter((e) => new Date(e.date) >= today)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  /* Events per month, next six months, split UK / Sierra Leone */
  const months = Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() + i, 1));
  const eventBars = months.map((m) => {
    const inMonth = state.events.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth();
    });
    return {
      label: m.toLocaleDateString("en-GB", { month: "short" }),
      uk: inMonth.filter((e) => e.country !== "Sierra Leone").length,
      sl: inMonth.filter((e) => e.country === "Sierra Leone").length,
    };
  });
  const barMax = Math.max(2, ...eventBars.map((b) => Math.max(b.uk, b.sl)));

  /* Account setup ring */
  const setup = [
    { label: "ID verified", done: currentMember.verificationStatus === "verified", to: "/profile", colour: "#0a4d36" },
    { label: "Phone number added", done: !!currentMember.phone, to: "/profile", colour: "#e3b341" },
    { label: "First application made", done: myCases.length > 0, to: "/consular", colour: "#14a6a0" },
    { label: "Said hello in Community", done: messages.some((m) => m.memberId === currentMember.id), to: "/community", colour: "#0f6aa6" },
  ];
  const doneCount = setup.filter((s) => s.done).length;
  const R = 52;
  const C = 2 * Math.PI * R;
  const seg = C / setup.length;

  /* Community messages over the last 7 days */
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const perDay = days.map((d) => {
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    return messages.filter((m) => {
      const t = new Date(m.at);
      return t >= d && t < next && !m.hidden && m.modStatus !== "removed";
    }).length;
  });
  const W = 520;
  const H = 150;
  const top = Math.max(3, ...perDay);
  const pts = perDay.map((v, i) => [20 + (i * (W - 40)) / 6, H - 18 - (v / top) * (H - 46)]);
  const line = smoothPath(pts, H - 18);
  const area = `${line} L${pts[pts.length - 1][0]},${H - 18} L${pts[0][0]},${H - 18} Z`;
  const peak = perDay.indexOf(Math.max(...perDay));

  const firstName = currentMember.fullName.split(" ")[0];
  const activeCases = myCases.filter((c) => ACTIVE.includes(c.status)).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-muted">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-1 text-[1.9rem] leading-tight text-charcoal sm:text-[2.2rem]">Welcome back, {firstName}</h1>
          <p className="mt-1 text-sm text-muted">
            {currentMember.city} · Member since{" "}
            {new Date(currentMember.joinedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
          </p>
        </div>
        <StatusPill status={currentMember.verificationStatus} />
      </div>

      {currentMember.idDoc?.adminNote && currentMember.verificationStatus !== "verified" && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-charcoal">
          <strong>About your ID:</strong> {currentMember.idDoc.adminNote}
        </div>
      )}

      {currentMember.verificationStatus === "pending" && (
        <div className="mt-5 rounded-2xl border border-gold/40 bg-[#fbf3dc] px-4 py-3 text-sm text-charcoal">
          Your account is awaiting verification by Commission staff. You can keep using the platform while you wait.
        </div>
      )}

      {notices.length > 0 && (
        <div className="mt-5 space-y-3" aria-label="Notices from the High Commission">
          {notices.map((b) => (
            <div key={b.id} className="flex gap-3 rounded-2xl bg-white px-4 py-3">
              <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-blue/10 text-blue"><Icon name="megaphone" size={15} /></span>
              <div>
                <p className="text-sm font-semibold text-blue-dark">{b.title}</p>
                <p className="mt-0.5 text-sm text-charcoal">{b.body}</p>
                <p className="mt-1 text-xs text-muted">{new Date(b.at).toLocaleDateString("en-GB")}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stat cards */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard to="/consular" tone="gold" label="Consular cases" value={myCases.length} hint={myCases.length ? `${activeCases} in progress` : "Start your first application"} icon="passport" />
        <StatCard to="/referrals" tone="green" label="Confidential referrals" value={myReferrals.length} hint={myReferrals.length ? `${myReferrals.filter((r) => r.status === "Matched").length} matched` : "No referrals yet"} icon="shieldCheck" />
        <StatCard to="/events" tone="night" label="Upcoming events" value={upcoming.length} hint="UK and Sierra Leone" art={<RouteArt />} />
        <StatCard to="/jobs" tone="white" label="Job applications" value={myJobApplications.length} hint="View the Jobs Board" icon="briefcase" />
      </div>

      {/* Applications + setup */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className={`${card} xl:col-span-2`}>
          <CardHead title="My applications" sub="Consular cases and their latest status" to="/consular" linkLabel="View all" />
          {myCases.length === 0 ? (
            <div className="mt-6 flex flex-col items-center rounded-2xl bg-cream px-4 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-green"><Icon name="passport" size={20} /></span>
              <p className="mt-3 text-sm font-medium text-charcoal">No applications yet</p>
              <p className="mt-1 text-xs text-muted">Passports, ID cards, visas and emergency travel certificates.</p>
              <Link to="/consular" className="btn-primary mt-4">Start an application</Link>
            </div>
          ) : (
            <div className="mt-4">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="whitespace-nowrap text-[11px] font-medium uppercase tracking-wider text-muted">
                    <th className="pb-2 font-medium">Application</th>
                    <th className="hidden pb-2 font-medium sm:table-cell">Submitted</th>
                    <th className="pb-2 font-medium">Fee</th>
                    <th className="pb-2 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myCases.slice(0, 5).map((c) => (
                    <tr key={c.id} className="border-t border-dashed border-green-dark/10">
                      <td className="whitespace-nowrap py-3 pr-3">
                        <Link to="/consular" className="flex items-center gap-3">
                          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-50 text-green">
                            <Icon name={c.type.includes("ID") ? "idcard" : "passport"} size={16} />
                          </span>
                          <span>
                            <span className="block font-medium text-charcoal">{c.type}</span>
                            <span className="font-mono text-[11px] text-muted">{c.caseRef}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="hidden whitespace-nowrap py-3 pr-3 text-muted sm:table-cell">
                        {new Date(c.submittedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3">
                        {c.payment ? (
                          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-gold/90 px-2.5 text-xs font-semibold text-green-dark">
                            {gbp(c.payment.amount)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">Unpaid</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 text-right"><StatusPill status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={card}>
          <CardHead title="Account setup" sub={`${doneCount} of ${setup.length} done`} />
          <div className="mt-4 flex flex-col items-stretch gap-5 sm:flex-row sm:items-center xl:flex-col xl:items-stretch">
            <div className="relative mx-auto h-36 w-36 flex-shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="70" cy="70" r={R} fill="none" stroke="#eef3f0" strokeWidth="16" />
                {setup.map((s, i) =>
                  s.done ? (
                    <circle
                      key={s.label}
                      cx="70" cy="70" r={R} fill="none" stroke={s.colour} strokeWidth="16"
                      strokeDasharray={`${seg - 3} ${C - seg + 3}`}
                      strokeDashoffset={-i * seg}
                    />
                  ) : null
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-semibold tracking-tight text-charcoal">{Math.round((doneCount / setup.length) * 100)}%</span>
                <span className="text-[10px] text-muted">complete</span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1">
              {setup.map((s) => (
                <li key={s.label}>
                  <Link to={s.to} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13px] transition hover:bg-cream">
                    <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: s.done ? s.colour : "#dfe7e2" }} />
                    <span className={`flex-1 ${s.done ? "text-charcoal" : "text-muted"}`}>{s.label}</span>
                    {s.done ? <Icon name="check" size={14} className="text-green" strokeWidth={2.2} /> : <Icon name="arrowRight" size={13} className="text-muted" />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className={`${card} xl:col-span-2`}>
          <CardHead title="Events ahead" sub="Next six months" to="/events" linkLabel="Events" />
          <div className="mt-5 flex h-40 gap-2">
            <div className="flex flex-col justify-between pb-6 text-[10px] text-muted">
              {Array.from({ length: barMax + 1 }, (_, i) => barMax - i).map((n) => <span key={n}>{n}</span>)}
            </div>
            <div className="relative flex flex-1 items-end justify-between gap-1">
              <div className="pointer-events-none absolute inset-x-0 bottom-6 top-1.5 flex flex-col justify-between" aria-hidden="true">
                {Array.from({ length: barMax + 1 }).map((_, i) => <span key={i} className="border-t border-dashed border-green-dark/[0.07]" />)}
              </div>
              {eventBars.map((b) => (
                <div key={b.label} className="relative flex h-full flex-1 flex-col items-center justify-end">
                  <div className="flex h-full items-end gap-1 pb-1.5" title={`${b.label}: ${b.uk} in the UK, ${b.sl} in Sierra Leone`}>
                    <span className="w-1.5 rounded-full bg-green" style={{ height: `calc(${(b.uk / barMax) * 100}% + 4px)` }} />
                    <span className="w-1.5 rounded-full bg-gold" style={{ height: `calc(${(b.sl / barMax) * 100}% + 4px)` }} />
                  </div>
                  <span className="h-6 pt-1 text-[10px] text-muted">{b.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green" /> United Kingdom</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold" /> Sierra Leone</span>
          </div>
          {upcoming[0] && (
            <Link to="/events" className="mt-4 flex items-center gap-3 rounded-2xl bg-cream p-3 transition hover:bg-green-50">
              <span className="flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-white leading-none">
                <span className="text-[9px] font-semibold uppercase text-gold-dark">
                  {new Date(upcoming[0].date).toLocaleDateString("en-GB", { month: "short" })}
                </span>
                <span className="font-display text-base font-semibold text-charcoal">{new Date(upcoming[0].date).getDate()}</span>
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-charcoal">{upcoming[0].title}</span>
                <span className="text-xs text-muted">Next up · {upcoming[0].city}</span>
              </span>
            </Link>
          )}
        </div>

        <div className={`${card} xl:col-span-3`}>
          <CardHead title="Community this week" sub="Messages in the group chats, last 7 days" to="/community" linkLabel="Open chat" />
          <div className="relative mt-4">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`Community messages per day: ${perDay.join(", ")}`}>
              <defs>
                <linearGradient id="dash-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#e3b341" stopOpacity=".35" />
                  <stop offset="100%" stopColor="#e3b341" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3].map((i) => (
                <line key={i} x1="20" x2={W - 20} y1={28 + i * ((H - 46) / 3)} y2={28 + i * ((H - 46) / 3)} stroke="rgba(6,48,31,.07)" strokeDasharray="3 4" />
              ))}
              <path d={area} fill="url(#dash-area)" />
              <path d={line} fill="none" stroke="#0a4d36" strokeWidth="2.2" strokeLinecap="round" />
              {pts.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={i === peak ? 5.5 : 3} fill={i === peak ? "#e3b341" : "#fff"} stroke="#0a4d36" strokeWidth={i === peak ? 2.5 : 1.6} />
              ))}
              {days.map((d, i) => (
                <text key={i} x={pts[i][0]} y={H} textAnchor="middle" fontSize="11" fill="#4d5b53">
                  {d.toLocaleDateString("en-GB", { weekday: "short" })}
                </text>
              ))}
            </svg>
            {perDay[peak] > 0 && (
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-green-dark px-2.5 py-1 text-center text-white shadow-lift"
                style={{ left: `${(pts[peak][0] / W) * 100}%`, top: `calc(${(pts[peak][1] / H) * 100}% - 10px)` }}
              >
                <span className="block font-display text-sm font-semibold leading-tight">{perDay[peak]}</span>
                <span className="block text-[9px] text-white/70">messages</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
