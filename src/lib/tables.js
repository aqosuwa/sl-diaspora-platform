// How each collection in the app's state maps to a database table.
// `owner` gives the member a record belongs to (stored in member_id for the
// access rules). `order` is how the app keeps the list: "asc" lists grow at the
// end (chat, members), "desc" lists put the newest first.

export const TABLES = [
  { key: "members", table: "members", order: "asc", owner: (m) => m.id },
  { key: "professionals", table: "professionals", order: "asc" },
  { key: "jobs", table: "jobs", order: "desc", owner: (j) => j.postedBy },
  { key: "businesses", table: "businesses", order: "desc", owner: (b) => b.postedBy },
  { key: "consularCases", table: "consular_cases", order: "desc", owner: (c) => c.memberId },
  { key: "referrals", table: "referrals", order: "desc", owner: (r) => r.memberId },
  { key: "events", table: "events", order: "desc" },
  { key: "news", table: "news", order: "desc" },
  { key: "youthPosts", table: "youth_posts", order: "desc", owner: (p) => p.memberId },
  { key: "staff", table: "staff", order: "asc" },
  { key: "chatMessages", table: "chat_messages", order: "asc", owner: (m) => m.memberId },
  { key: "reports", table: "reports", order: "desc", owner: (r) => r.byMemberId },
  { key: "auditLog", table: "audit_log", order: "desc", appendOnly: true },
  { key: "broadcasts", table: "broadcasts", order: "desc" },
  { key: "alerts", table: "alerts", order: "desc", owner: (a) => a.memberId },
  { key: "jobApplications", table: "job_applications", order: "desc", owner: (a) => a.memberId },
];

export const TABLE_BY_NAME = Object.fromEntries(TABLES.map((t) => [t.table, t]));

export function toRow(t, item) {
  return { id: item.id, data: item, member_id: (t.owner && t.owner(item)) || null };
}
