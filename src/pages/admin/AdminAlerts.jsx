import { useState } from "react";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import { CHAT_CITIES } from "../../data/master";
import { ALERT_CATEGORIES, ALERT_LEVELS, ALERT_DURATIONS, areaLabel, isLive, levelOf } from "../../lib/alerts";

const TABS = [
  { key: "pending", label: "To check" },
  { key: "live", label: "Live" },
  { key: "past", label: "Past" },
];

const when = (at) => (at ? new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

function blankForm(a) {
  return {
    category: a?.category || ALERT_CATEGORIES[0],
    level: a?.level || "warning",
    areaType: a?.area?.type === "city" ? "city" : "all",
    city: a?.area?.city || CHAT_CITIES[0],
    title: a?.title || "",
    body: a?.body || "",
    hours: 48,
  };
}

// Shared form for confirming a reported alert (staff can tidy it first) or posting one.
function AlertForm({ initial, submitLabel, onSubmit }) {
  const [f, setF] = useState(() => blankForm(initial));
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  function submit(e) {
    e.preventDefault();
    if (!f.title.trim() || !f.body.trim()) return setError("Add a headline and details.");
    onSubmit({
      category: f.category,
      level: f.level,
      title: f.title.trim(),
      body: f.body.trim(),
      area: f.areaType === "city" ? { type: "city", city: f.city } : { type: "all" },
      hours: Number(f.hours),
    });
  }
  return (
    <form onSubmit={submit} className="space-y-4">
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
        <Field label="Who sees it">
          <Select value={f.areaType} onChange={(e) => set("areaType", e.target.value)}>
            <option value="city">Members in one city</option>
            <option value="all">Every member in the UK</option>
          </Select>
        </Field>
        {f.areaType === "city" ? (
          <Field label="City">
            <Select value={f.city} onChange={(e) => set("city", e.target.value)}>
              {CHAT_CITIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        ) : (
          <span className="hidden sm:block" />
        )}
      </div>
      <Field label="Headline">
        <Input value={f.title} maxLength={90} onChange={(e) => set("title", e.target.value)} />
      </Field>
      <Field label="Details">
        <Textarea rows={4} value={f.body} onChange={(e) => set("body", e.target.value)} />
      </Field>
      <Field label="Show it for">
        <Select value={f.hours} onChange={(e) => set("hours", e.target.value)}>
          {ALERT_DURATIONS.map((d) => <option key={d.hours} value={d.hours}>{d.label}</option>)}
        </Select>
      </Field>
      <p className="rounded-xl bg-cream px-3 py-2 text-xs leading-relaxed text-muted">
        Once live, it scrolls across the top of the member area and appears in the notifications of everyone it concerns. Text messages to phones aren't switched on yet.
      </p>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="submit" className="btn-primary w-full">{submitLabel}</button>
    </form>
  );
}

export default function AdminAlerts() {
  const { state, actions } = useApp();
  const [tab, setTab] = useState("pending");
  const [confirming, setConfirming] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [posting, setPosting] = useState(false);
  const [note, setNote] = useState("");

  const alerts = state.alerts || [];
  const nameOf = (id) => state.members.find((m) => m.id === id)?.fullName || "A member";
  const pending = alerts.filter((a) => a.status === "pending").sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const live = alerts.filter((a) => isLive(a));
  const past = alerts.filter((a) => a.status !== "pending" && !isLive(a));
  const lists = { pending, live, past };
  const shown = lists[tab];

  function flash(t) {
    setNote(t);
    setTimeout(() => setNote(""), 3500);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="alert"
        eyebrow="Commission desk"
        title="Alerts"
        sub="Members report storms, travel disruption and safety warnings. Check each one against a trusted source before confirming: only confirmed alerts are shown to members."
        action={{ label: "Post an alert", onClick: () => setPosting(true) }}
      />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-green-dark/[0.06]">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${tab === t.key ? "bg-green-dark text-white" : "text-muted hover:text-charcoal"}`}
            >
              {t.label}
              {lists[t.key].length > 0 && t.key !== "past" && (
                <span className={`rounded-full px-1.5 text-[10px] font-bold ${tab === t.key ? "bg-gold text-green-dark" : t.key === "pending" ? "bg-red-600 text-white" : "bg-green-50 text-green"}`}>
                  {lists[t.key].length}
                </span>
              )}
            </button>
          ))}
        </div>
        {note && <span role="status" className="text-sm font-medium text-green">{note}</span>}
      </div>

      <div className="mt-4 space-y-3">
        {shown.length === 0 ? (
          <EmptyState
            title={tab === "pending" ? "No alerts waiting" : tab === "live" ? "No live alerts" : "No past alerts"}
            body={tab === "pending" ? "Reports from members appear here for checking." : undefined}
          />
        ) : (
          shown.map((a) => {
            const level = levelOf(a.level);
            return (
              <Card key={a.id}>
                <div className="flex flex-wrap items-start gap-3">
                  <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${a.level === "urgent" ? "bg-red-600 text-white" : "bg-gold/20 text-gold-dark"}`}>
                    <Icon name="alert" size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-charcoal">{a.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${level.tone}`}>{level.label}</span>
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-semibold text-charcoal">{a.category}</span>
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-semibold text-charcoal">{areaLabel(a.area)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-charcoal/85">{a.body}</p>
                    <p className="mt-2 text-xs text-muted">
                      {a.memberId ? `Reported by ${nameOf(a.memberId)}` : `Posted by ${a.approvedBy || "staff"}`} · {when(a.submittedAt)}
                      {a.status === "approved" && a.memberId && ` · Confirmed by ${a.approvedBy} ${when(a.approvedAt)}`}
                      {isLive(a) && a.expiresAt && ` · Shown until ${when(a.expiresAt)}`}
                      {a.status === "rejected" && ` · Turned down by ${a.reviewedBy}${a.rejectReason ? `: ${a.rejectReason}` : ""}`}
                      {a.status === "ended" && ` · Ended ${when(a.endedAt)}`}
                      {a.status === "approved" && !isLive(a) && ` · Expired ${when(a.expiresAt)}`}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 flex-wrap gap-2">
                    {a.status === "pending" && (
                      <>
                        <button onClick={() => setConfirming(a)} className="rounded-full bg-green-dark px-4 py-2 text-xs font-semibold text-white hover:bg-green">
                          Check and confirm
                        </button>
                        <button
                          onClick={() => {
                            setRejecting(a);
                            setReason("");
                          }}
                          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                        >
                          Turn down
                        </button>
                      </>
                    )}
                    {isLive(a) && (
                      <button
                        onClick={() => {
                          actions.endAlert(a.id);
                          flash("Alert ended. Members no longer see it.");
                        }}
                        className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-charcoal ring-1 ring-green-dark/15 hover:bg-cream"
                      >
                        End now
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal open={!!confirming} onClose={() => setConfirming(null)} title="Confirm this alert" wide>
        {confirming && (
          <>
            <p className="mb-4 rounded-xl bg-[#fbf3dc] px-3 py-2 text-xs leading-relaxed text-charcoal">
              Reported by <strong>{nameOf(confirming.memberId)}</strong>. Before confirming, check it against an official source such as the Met Office, police, TfL or the NHS. You can correct the wording first.
            </p>
            <AlertForm
              initial={confirming}
              submitLabel="Confirm and share"
              onSubmit={({ hours, ...edits }) => {
                actions.reviewAlert(confirming.id, "approved", { hours, edits });
                setConfirming(null);
                flash("Alert confirmed. It's now live for members.");
              }}
            />
          </>
        )}
      </Modal>

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Turn down this alert">
        {rejecting && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              actions.reviewAlert(rejecting.id, "rejected", { reason: reason.trim() });
              setRejecting(null);
              flash("Alert turned down. Members won't see it.");
            }}
            className="space-y-4"
          >
            <p className="rounded-xl bg-cream px-3 py-2 text-sm text-charcoal">&ldquo;{rejecting.title}&rdquo;</p>
            <Field label="Reason (for the record)">
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Choose a reason</option>
                <option>Couldn't be confirmed by an official source</option>
                <option>Not accurate</option>
                <option>Already reported</option>
                <option>Not an alert (better in a group chat)</option>
                <option>Inappropriate</option>
              </Select>
            </Field>
            <button type="submit" className="w-full rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
              Turn down
            </button>
          </form>
        )}
      </Modal>

      <Modal open={posting} onClose={() => setPosting(false)} title="Post an alert" wide>
        {posting && (
          <AlertForm
            submitLabel="Post alert now"
            onSubmit={(data) => {
              actions.postAlert(data);
              setPosting(false);
              setTab("live");
              flash("Alert posted. It's now live for members.");
            }}
          />
        )}
      </Modal>
    </div>
  );
}
