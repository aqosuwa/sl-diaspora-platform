import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { audienceMatches, followedRooms, roomLabel } from "../data/master";
import Icon from "./Icon";
import { expiryNotifications } from "../lib/expiry";
import { alertsFor, areaLabel } from "../lib/alerts";

const MAX_AGE_DAYS = 30;
const seenKey = (id) => `dc-seen:${id}`;

function readSeen(id) {
  try {
    return new Set(JSON.parse(localStorage.getItem(seenKey(id)) || "[]"));
  } catch {
    return new Set();
  }
}

function roomPath(room) {
  return room.startsWith("youth") ? `/youth?room=${encodeURIComponent(room)}` : `/community?room=${encodeURIComponent(room)}`;
}

// Everything a member should know about: must-see messages in their rooms,
// referral offers, consular case updates and broadcasts from the Commission.
export function useNotifications() {
  const { state, currentMember } = useApp();
  return useMemo(() => {
    if (!currentMember) return [];
    const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
    const rooms = new Set(followedRooms(currentMember));
    const names = new Map((state.members || []).map((m) => [m.id, m.fullName]));
    const items = [];
    (state.chatMessages || []).forEach((m) => {
      if (!m.pinned || m.modStatus === "removed" || !rooms.has(m.room) || m.memberId === currentMember.id) return;
      items.push({
        id: `pin:${m.id}`,
        kind: "mustsee",
        at: m.pinnedAt || m.at,
        title: `Must see · ${roomLabel(m.room)}`,
        body: `${names.get(m.memberId) || "A member"}: ${m.text || "shared an attachment"}`,
        to: roomPath(m.room),
      });
    });
    (state.referrals || [])
      .filter((r) => r.memberId === currentMember.id)
      .forEach((r) => {
        const pending = (r.offers || []).filter((o) => o.status === "pending").length;
        if (r.status === "Offers received" && pending)
          items.push({
            id: `ref:${r.id}:${pending}`,
            kind: "referral",
            at: [...r.offers].sort((a, b) => new Date(b.at) - new Date(a.at))[0]?.at || r.submittedAt,
            title: `${pending} ${pending === 1 ? "offer" : "offers"} on your ${r.category.toLowerCase()} request`,
            body: "Compare them and choose a professional.",
            to: "/referrals",
          });
        if (r.status === "Matched" && r.professionalContact)
          items.push({
            id: `refm:${r.id}`,
            kind: "referral",
            at: r.matchedAt || r.submittedAt,
            title: `You're connected with ${r.professionalContact.fullName}`,
            body: "Their contact details are on your request.",
            to: "/referrals",
          });
      });
    (state.consularCases || [])
      .filter((c) => c.memberId === currentMember.id && c.timeline?.length > 1)
      .forEach((c) => {
        const last = c.timeline[c.timeline.length - 1];
        items.push({
          id: `case:${c.id}:${c.timeline.length}`,
          kind: "case",
          at: last.at,
          title: `${c.type}: ${last.status}`,
          body: last.note || `Reference ${c.caseRef}`,
          to: "/consular",
        });
      });
    (state.broadcasts || [])
      .filter((b) => audienceMatches(b, currentMember))
      .forEach((b) => items.push({ id: `bc:${b.id}`, kind: "broadcast", at: b.at, title: b.title, body: b.body, to: "/dashboard" }));
    // Job applications: status changes for the applicant, new applications for the poster.
    const myJobs = new Set((state.jobs || []).filter((j) => j.postedBy === currentMember.id).map((j) => j.id));
    (state.jobApplications || []).forEach((a) => {
      if (a.memberId === currentMember.id && a.statusAt && a.status !== "Submitted")
        items.push({ id: `japp:${a.id}:${a.status}`, kind: "job", at: a.statusAt, title: `${a.jobTitle}: ${a.status}`, body: `Your application to ${a.company} has been updated.`, to: "/jobs" });
      if (myJobs.has(a.jobId) && a.memberId !== currentMember.id)
        items.push({ id: `jnew:${a.id}`, kind: "job", at: a.submittedAt, title: `New application: ${a.jobTitle}`, body: `${a.fullName} applied.`, to: "/jobs" });
    });
    // Passport and ID expiry, and reminders sent by Commission staff.
    items.push(...expiryNotifications(currentMember));
    (currentMember.reminders || []).forEach((r) =>
      items.push({ id: `rem:${r.id}`, kind: "reminder", at: r.at, title: r.title || "Reminder from the High Commission", body: r.body, to: r.to || "/consular" })
    );
    // Alerts confirmed by staff for the member's area.
    alertsFor(currentMember, state.alerts).forEach((a) =>
      items.push({ id: `alert:${a.id}`, kind: "alert", at: a.approvedAt || a.submittedAt, title: `Alert · ${areaLabel(a.area)}: ${a.title}`, body: a.body, to: `/dashboard?alert=${a.id}` })
    );
    return items
      .filter((i) => new Date(i.at).getTime() >= cutoff)
      .sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [state.chatMessages, state.referrals, state.consularCases, state.broadcasts, state.members, state.alerts, state.jobs, state.jobApplications, currentMember]);
}

const ICON = { mustsee: "star", referral: "shieldCheck", case: "passport", broadcast: "megaphone", expiry: "idcard", reminder: "bell", alert: "alert", job: "briefcase" };

export default function NotificationBell({ dark = false }) {
  const { currentMember } = useApp();
  const items = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => (currentMember ? readSeen(currentMember.id) : new Set()));
  const ref = useRef(null);
  const unseen = items.filter((i) => !seen.has(i.id));

  // Keep every bell on the page (phone bar and desktop bar) in step.
  useEffect(() => {
    if (!currentMember) return undefined;
    const sync = () => setSeen(readSeen(currentMember.id));
    window.addEventListener("dc-seen", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("dc-seen", sync);
      window.removeEventListener("storage", sync);
    };
  }, [currentMember]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!currentMember) return null;

  function markSeen(ids) {
    const next = new Set([...seen, ...ids]);
    setSeen(next);
    try {
      localStorage.setItem(seenKey(currentMember.id), JSON.stringify([...next].slice(-400)));
      window.dispatchEvent(new Event("dc-seen"));
    } catch {
      // storage full: the badge just shows again next time
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unseen.length ? `, ${unseen.length} new` : ""}`}
        aria-expanded={open}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition ${dark ? "text-white hover:bg-white/10" : "bg-white text-green-dark ring-1 ring-green-dark/[0.06] hover:bg-green-50"}`}
      >
        <Icon name="bell" size={18} />
        {unseen.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-green-dark ring-2 ring-white">
            {unseen.length > 9 ? "9+" : unseen.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-white text-charcoal shadow-lift ring-1 ring-green-dark/10">
          <div className="flex items-center justify-between border-b border-green-dark/10 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {unseen.length > 0 && (
              <button onClick={() => markSeen(items.map((i) => i.id))} className="text-xs font-semibold text-green hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          <ul className="max-h-[24rem] divide-y divide-green-dark/[0.06] overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">You're all caught up.</li>}
            {items.slice(0, 20).map((i) => {
              const isNew = !seen.has(i.id);
              return (
                <li key={i.id}>
                  <button
                    onClick={() => {
                      markSeen([i.id]);
                      setOpen(false);
                      navigate(i.to);
                    }}
                    className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-cream ${isNew ? "bg-gold/[0.07]" : ""}`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${i.kind === "alert" ? "bg-red-600 text-white" : i.kind === "mustsee" || i.kind === "expiry" ? "bg-gold text-green-dark" : "bg-green-50 text-green"}`}>
                      <Icon name={ICON[i.kind]} size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13px] ${isNew ? "font-semibold" : "font-medium"}`}>{i.title}</span>
                      <span className="line-clamp-2 block text-xs text-muted">{i.body}</span>
                      <span className="mt-0.5 block text-[11px] text-muted/80">
                        {new Date(i.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </span>
                    {isNew && <span className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-gold" aria-label="New" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
