// Passport and National ID expiry: members record the dates on their profile
// and get reminders 6 months, 3 months and 1 month before, and once expired.

export const EXPIRY_DOCS = [
  { key: "passportExpiry", label: "Passport", noun: "passport", renew: "Passport Renewal" },
  { key: "idExpiry", label: "National ID card", noun: "National ID card", renew: "National ID Renewal" },
];

// Reminder stages, in days before expiry. 0 means it has expired.
const STAGES = [180, 90, 30, 0];
export const WARN_DAYS = STAGES[0];
const DAY = 86400000;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// Whole days from today until the date (negative once it has passed).
export function daysUntil(date) {
  if (!date) return null;
  const d = startOfDay(date);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((d - startOfDay(new Date())) / DAY);
}

// { days, state: "expired" | "soon" | "ok", stage }
export function expiryState(date) {
  const days = daysUntil(date);
  if (days === null) return null;
  if (days < 0) return { days, state: "expired", stage: 0 };
  if (days <= WARN_DAYS) return { days, state: "soon", stage: STAGES.filter((s) => s > 0 && days <= s).pop() };
  return { days, state: "ok", stage: null };
}

export function describeDays(days) {
  if (days < 0) {
    const ago = -days;
    if (ago === 1) return "expired yesterday";
    if (ago < 60) return `expired ${ago} days ago`;
    return `expired ${Math.round(ago / 30)} months ago`;
  }
  if (days === 0) return "expires today";
  if (days === 1) return "expires tomorrow";
  if (days < 60) return `expires in ${days} days`;
  return `expires in about ${Math.round(days / 30)} months`;
}

// The member's documents that are expired or due soon, most urgent first.
export function memberExpiries(member) {
  if (!member) return [];
  return EXPIRY_DOCS.map((doc) => {
    const date = member[doc.key];
    const st = expiryState(date);
    return st && st.state !== "ok" ? { ...doc, date, ...st } : null;
  })
    .filter(Boolean)
    .sort((a, b) => a.days - b.days);
}

export function renewPath(doc) {
  return `/consular?apply=${encodeURIComponent(doc.renew)}`;
}

// Notification items for the bell: one per reminder stage, so a new one
// appears at 6 months, 3 months, 1 month and on expiry.
export function expiryNotifications(member) {
  const now = Date.now();
  return memberExpiries(member).map((e) => {
    const stageStart = startOfDay(e.date).getTime() - e.stage * DAY;
    return {
      id: `exp:${e.key}:${e.date}:${e.stage}`,
      kind: "expiry",
      at: new Date(Math.max(stageStart, now - 25 * DAY)).toISOString(),
      title: e.state === "expired" ? `Your ${e.noun} has expired` : `Your ${e.noun} ${describeDays(e.days)}`,
      body: e.state === "expired" ? "Apply to renew it online now." : "Renew it in good time: you can apply online.",
      to: renewPath(e),
    };
  });
}
