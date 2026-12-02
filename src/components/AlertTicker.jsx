import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext";
import Modal from "./Modal";
import Icon from "./Icon";
import { Field, Input, Select, Textarea } from "./FormField";
import { CHAT_CITIES } from "../data/master";
import { ALERT_CATEGORIES, ALERT_LEVELS, alertsFor, areaLabel, levelOf } from "../lib/alerts";

function AlertDetail({ alert, onClose }) {
  if (!alert) return null;
  const level = levelOf(alert.level);
  return (
    <Modal open onClose={onClose} title={alert.title}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${level.tone}`}>{level.label}</span>
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">{alert.category}</span>
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">{areaLabel(alert.area)}</span>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-charcoal">{alert.body}</p>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
        <Icon name="shieldCheck" size={13} className="text-green" />
        Checked by the High Commission · {new Date(alert.approvedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
      </p>
      <p className="mt-3 text-xs text-muted">In an emergency where life is at risk, call 999.</p>
    </Modal>
  );
}

// A scrolling bar at the top of the member area with live, staff-confirmed alerts.
export default function AlertTicker() {
  const { state, currentMember } = useApp();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(null);
  const alerts = currentMember ? alertsFor(currentMember, state.alerts) : [];

  // Notification links open an alert with ?alert=<id>.
  useEffect(() => {
    const id = params.get("alert");
    if (!id) return;
    const found = (state.alerts || []).find((a) => a.id === id);
    if (found) setOpen(found);
    const next = new URLSearchParams(params);
    next.delete("alert");
    setParams(next, { replace: true });
  }, [params, state.alerts, setParams]);

  if (!alerts.length) return <AlertDetail alert={open} onClose={() => setOpen(null)} />;
  const top = levelOf(alerts[0].level);
  const urgent = alerts[0].level === "urgent";
  // Repeat the items so the scroll loops without a gap.
  const loop = [...alerts, ...alerts];

  return (
    <>
      <div className={`mx-4 mt-4 flex items-stretch overflow-hidden rounded-2xl sm:mx-6 lg:mx-8 ${urgent ? "bg-red-600 text-white" : "bg-green-dark text-white"}`} role="region" aria-label="Alerts">
        <span className={`flex flex-shrink-0 items-center gap-1.5 px-3.5 text-[11px] font-bold uppercase tracking-[0.12em] ${urgent ? "bg-red-700" : "bg-gold text-green-dark"}`}>
          <Icon name="alert" size={14} /> {alerts.length > 1 ? `${alerts.length} alerts` : top.label}
        </span>
        <div className="ticker relative min-w-0 flex-1 overflow-hidden py-2.5">
          <div className="ticker-track flex w-max" style={{ animationDuration: `${Math.max(18, alerts.length * 14)}s` }}>
            {loop.map((a, i) => (
              <button
                key={`${a.id}:${i}`}
                onClick={() => setOpen(a)}
                aria-hidden={i >= alerts.length}
                tabIndex={i >= alerts.length ? -1 : 0}
                className="flex items-center gap-2 whitespace-nowrap pl-4 pr-8 text-[13px] hover:underline"
              >
                <span className="font-semibold">{areaLabel(a.area)}:</span>
                <span>{a.title}</span>
                <span className="opacity-70">· Tap for details</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <AlertDetail alert={open} onClose={() => setOpen(null)} />
    </>
  );
}

// "Report an alert" button and form for members.
export function ReportAlertButton({ className = "" }) {
  const { actions, currentMember } = useApp();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const blank = () => ({
    category: ALERT_CATEGORIES[0],
    level: "warning",
    areaType: "city",
    city: CHAT_CITIES.includes(currentMember?.city) ? currentMember.city : CHAT_CITIES[0],
    title: "",
    body: "",
    confirm: false,
  });
  const [f, setF] = useState(blank);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  if (!currentMember) return null;
  const blocked = currentMember.status === "suspended" || currentMember.chatMuted;

  function submit(e) {
    e.preventDefault();
    setError("");
    if (f.title.trim().length < 6) return setError("Give the alert a short headline.");
    if (f.body.trim().length < 15) return setError("Add a few details: what is happening, where, and how you know.");
    if (!f.confirm) return setError("Please confirm the information is accurate.");
    actions.reportAlert(currentMember.id, {
      category: f.category,
      level: f.level,
      title: f.title,
      body: f.body,
      area: f.areaType === "city" ? { type: "city", city: f.city } : { type: "all" },
    });
    setDone(true);
  }

  function close() {
    setOpen(false);
    if (done) {
      setDone(false);
      setF(blank());
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={blocked}
        className={`inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-50 disabled:opacity-50 ${className}`}
      >
        <Icon name="alert" size={15} /> Report an alert
      </button>
      <Modal open={open} onClose={close} title={done ? "Thanks, we'll check it" : "Report an alert"}>
        {done ? (
          <div>
            <p className="text-sm leading-relaxed text-charcoal">
              Your alert has gone to the High Commission. Staff check every alert before it's shared, so it won't appear for other members until it's confirmed.
            </p>
            <p className="mt-3 text-sm text-muted">If anyone is in immediate danger, call 999.</p>
            <button onClick={close} className="btn-primary mt-5 w-full">Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="rounded-xl bg-cream px-3 py-2 text-xs leading-relaxed text-charcoal">
              For things the community should know about: severe weather, travel disruption, safety or health warnings. Staff check every report before anyone else sees it.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
                  {ALERT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="How serious">
                <Select value={f.level} onChange={(e) => set("level", e.target.value)}>
                  {ALERT_LEVELS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
                </Select>
              </Field>
              <Field label="Who it affects">
                <Select value={f.areaType} onChange={(e) => set("areaType", e.target.value)}>
                  <option value="city">People in one city</option>
                  <option value="all">Everyone in the UK</option>
                </Select>
              </Field>
              {f.areaType === "city" && (
                <Field label="City">
                  <Select value={f.city} onChange={(e) => set("city", e.target.value)}>
                    {CHAT_CITIES.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              )}
            </div>
            <Field label="Headline">
              <Input value={f.title} maxLength={90} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Storm warning: travel disruption across London" />
            </Field>
            <Field label="Details" hint="What's happening, where, and where you heard it (e.g. Met Office, TfL, police).">
              <Textarea rows={4} value={f.body} maxLength={800} onChange={(e) => set("body", e.target.value)} />
            </Field>
            <label className="flex items-start gap-2.5 text-sm text-charcoal">
              <input type="checkbox" checked={f.confirm} onChange={(e) => set("confirm", e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
              <span>To the best of my knowledge this is accurate. I understand false reports may lead to my account being restricted.</span>
            </label>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" className="btn-primary w-full">Send for checking</button>
          </form>
        )}
      </Modal>
    </>
  );
}
