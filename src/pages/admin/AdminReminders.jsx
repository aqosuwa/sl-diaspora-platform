import { useMemo, useState } from "react";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { Avatar } from "../../components/ProfessionalCard";
import { Field, Input, Textarea } from "../../components/FormField";
import { EXPIRY_DOCS, expiryState, describeDays, renewPath, WARN_DAYS } from "../../lib/expiry";

const FILTERS = [
  { key: "all", label: "Expired or due" },
  { key: "expired", label: "Expired" },
  { key: "soon", label: "Due in 6 months" },
];

function defaultMessage(row) {
  const doc = row.noun;
  return row.state === "expired"
    ? `Our records show your ${doc} expired on ${new Date(row.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. You can apply to renew it online through Diaspora Connect.`
    : `Your ${doc} ${describeDays(row.days)} (${new Date(row.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}). Please renew it in good time: you can apply online through Diaspora Connect.`;
}

export default function AdminReminders() {
  const { state, actions } = useApp();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(null); // row being reminded
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sent, setSent] = useState("");

  const members = state.members.filter((m) => m.status !== "removed");
  const rows = useMemo(() => {
    const out = [];
    for (const m of members) {
      for (const doc of EXPIRY_DOCS) {
        const st = expiryState(m[doc.key]);
        if (!st || st.state === "ok") continue;
        const last = (m.reminders || []).find((r) => r.doc === doc.label);
        out.push({ member: m, ...doc, date: m[doc.key], ...st, last });
      }
    }
    return out.sort((a, b) => a.days - b.days);
  }, [members]);
  const missing = members.filter((m) => !m.passportExpiry && !m.idExpiry).length;
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (filter === "all" || r.state === filter) && (!q || r.member.fullName.toLowerCase().includes(q) || (r.member.city || "").toLowerCase().includes(q))
  );
  const counts = { expired: rows.filter((r) => r.state === "expired").length, soon: rows.filter((r) => r.state === "soon").length };

  function openSend(row) {
    setSending(row);
    setTitle(`From the High Commission: please renew your ${row.noun}`);
    setBody(defaultMessage(row));
  }

  function send(e) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    actions.sendReminder(sending.member.id, { title: title.trim(), body: body.trim(), to: renewPath(sending), doc: sending.label });
    setSent(`Reminder sent to ${sending.member.fullName}.`);
    setSending(null);
    setTimeout(() => setSent(""), 3500);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="idcard"
        eyebrow="Commission desk"
        title="Expiring documents"
        sub={`Members whose passport or National ID has expired or runs out within ${Math.round(WARN_DAYS / 30)} months. Members also get automatic reminders at 6 months, 3 months, 1 month and on expiry.`}
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          ["Expired", counts.expired, "bg-red-50 text-red-700"],
          ["Due within 6 months", counts.soon, "bg-[#fbf3dc] text-gold-dark"],
          ["Haven't added dates", missing, "bg-white text-charcoal"],
        ].map(([label, n, tone]) => (
          <div key={label} className={`rounded-[1.2rem] px-5 py-4 ring-1 ring-green-dark/[0.06] ${tone}`}>
            <p className="text-xs font-medium opacity-80">{label}</p>
            <p className="mt-1 font-display text-[1.8rem] font-semibold leading-none">{n}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-green-dark/[0.06]">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${filter === f.key ? "bg-green-dark text-white" : "text-muted hover:text-charcoal"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative min-w-[14rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search members</span>
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={15} /></span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or city"
            className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm outline-none ring-1 ring-green-dark/[0.08] focus:ring-green/40"
          />
        </label>
        {sent && <span role="status" className="text-sm font-medium text-green">{sent}</span>}
      </div>

      <div className="mt-4 space-y-3">
        {shown.length === 0 ? (
          <EmptyState title="Nothing due" body={rows.length ? "No members match this filter." : "No member's passport or ID is expired or due for renewal."} />
        ) : (
          shown.map((r) => (
            <Card key={`${r.member.id}:${r.key}`} className="flex flex-wrap items-center gap-4">
              <Avatar id={r.member.id} name={r.member.fullName} photo={r.member.photo} size={42} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-charcoal">{r.member.fullName}</p>
                <p className="text-xs text-muted">
                  {r.member.city} · {r.member.phone || "No phone"} · {r.member.email}
                </p>
              </div>
              <div className="min-w-[11rem]">
                <p className="flex items-center gap-1.5 text-sm font-medium text-charcoal">
                  <Icon name={r.key === "idExpiry" ? "idcard" : "passport"} size={14} className="text-muted" /> {r.label}
                </p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.state === "expired" ? "bg-red-50 text-red-700" : "bg-gold/15 text-gold-dark"}`}>
                  {describeDays(r.days)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <button onClick={() => openSend(r)} className="rounded-full bg-green-dark px-4 py-2 text-xs font-semibold text-white transition hover:bg-green">
                  Send reminder
                </button>
                <span className="text-[11px] text-muted">
                  {r.last ? `Last reminded ${new Date(r.last.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Not reminded by staff yet"}
                </span>
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal open={!!sending} onClose={() => setSending(null)} title="Send a reminder">
        {sending && (
          <form onSubmit={send} className="space-y-4">
            <p className="rounded-xl bg-cream px-3 py-2 text-sm text-charcoal">
              To <strong>{sending.member.fullName}</strong> · {sending.label} {describeDays(sending.days)}
            </p>
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Message">
              <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
            </Field>
            <p className="text-xs text-muted">
              The member sees this in their notifications, with a button to start the renewal. Text messages aren't switched on yet.
            </p>
            <button type="submit" className="btn-primary w-full">Send reminder</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
