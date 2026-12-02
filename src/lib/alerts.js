// Community alerts (storms, travel disruption, safety). Members report them;
// nobody else sees one until Commission staff confirm it.

export const ALERT_CATEGORIES = ["Weather", "Travel", "Safety", "Health", "Community"];

export const ALERT_LEVELS = [
  { key: "urgent", label: "Urgent", tone: "bg-red-600 text-white" },
  { key: "warning", label: "Warning", tone: "bg-gold text-green-dark" },
  { key: "info", label: "For information", tone: "bg-blue text-white" },
];
export const levelOf = (key) => ALERT_LEVELS.find((l) => l.key === key) || ALERT_LEVELS[1];

export const ALERT_DURATIONS = [
  { hours: 12, label: "12 hours" },
  { hours: 24, label: "1 day" },
  { hours: 48, label: "2 days" },
  { hours: 168, label: "1 week" },
];

export function areaLabel(area) {
  return area?.type === "city" && area.city ? area.city : "All of the UK";
}

export function isLive(a, now = Date.now()) {
  return a.status === "approved" && (!a.expiresAt || new Date(a.expiresAt).getTime() > now);
}

// Live alerts that concern this member (their city, or everyone).
export function alertsFor(member, alerts) {
  return (alerts || [])
    .filter((a) => isLive(a) && (a.area?.type !== "city" || a.area.city === member?.city))
    .sort((a, b) => {
      const rank = { urgent: 0, warning: 1, info: 2 };
      return (rank[a.level] ?? 1) - (rank[b.level] ?? 1) || new Date(b.approvedAt) - new Date(a.approvedAt);
    });
}
