// Database access-rule tests.
//
//   npm run test:db
//
// Runs supabase/schema.sql and seed.sql in PGlite (Postgres in Node) with small
// stand-ins for Supabase's auth and storage schemas, then signs in as different
// people and checks what each of them can see and change.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] || resolve(dirname(fileURLToPath(import.meta.url)), "..");
const db = new PGlite();
let failures = 0;
const ok = (cond, label) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) failures++;
};

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create publication supabase_realtime;
  grant usage on schema public, auth, storage to anon, authenticated;
`);

await db.exec(readFileSync(`${root}/supabase/schema.sql`, "utf8"));
console.log("schema.sql ran");
await db.exec(readFileSync(`${root}/supabase/seed.sql`, "utf8"));
console.log("seed.sql ran");
await db.exec(`
  grant all on all tables in schema public to anon, authenticated;
  grant all on all tables in schema storage to authenticated;
  grant execute on all functions in schema public to authenticated;
`);

const count = async (sql) => (await db.query(sql)).rows.length;
ok((await count("select 1 from members")) === 6, "seed: 6 members");
ok((await count("select 1 from staff")) === 6, "seed: 6 staff");

// --- sign-ups (run as the auth service would) ---
const signup = async (email, meta) => {
  const r = await db.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, meta]);
  return r.rows[0].id;
};
const aminata = await signup("aminata.kamara@example.com", { kind: "member" });
ok((await db.query("select auth_uid from members where id='mem_1'")).rows[0].auth_uid === aminata, "existing member is linked on sign-up, not duplicated");
const newbie = await signup("new.person@example.com", { kind: "member", fullName: "New Person", city: "Leeds", idRef: "SL-NID-1", isYouth: true });
const nm = (await db.query("select id, data from members where auth_uid=$1", [newbie])).rows[0];
ok(nm && nm.data.verificationStatus === "pending" && nm.data.isYouth === true && nm.data.idDoc.type === "National ID", "new member record created as pending");
const master = await signup("master@slhc-diaspora.org", { kind: "staff" });
const hawa = await signup("h.sesay@slhc.gov.sl", { kind: "staff" });
const verifier = await signup("s.kanu@slhc-diaspora.org", { kind: "staff" });
let blocked = false;
try {
  await signup("stranger@example.com", { kind: "staff" });
} catch (e) {
  blocked = /STAFF_NOT_INVITED/.test(e.message);
}
ok(blocked, "staff sign-up refused for an email that wasn't invited");

// --- act as a user ---
async function as(uid, fn, role = "authenticated") {
  await db.exec("begin");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)`, [uid || "", role]);
  await db.exec(`set local role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec("commit");
  }
}
const q = (sql, p) => db.query(sql, p).then((r) => r.rows);
// Run a statement that is expected to fail without aborting the transaction.
const fails = async (sql, re) => {
  await db.exec("savepoint sp");
  try {
    await db.query(sql);
    await db.exec("release savepoint sp");
    return false;
  } catch (e) {
    await db.exec("rollback to savepoint sp");
    return re ? re.test(e.message) : true;
  }
};

// Member: Aminata
await as(aminata, async () => {
  const me = await q("select my_identity() as i");
  ok(me[0].i.memberId === "mem_1" && !me[0].i.staffId, "identity: Aminata is member mem_1");
  ok((await q("select id from members")).length === 1, "member sees only their own full record");
  const dir = await q("select * from member_directory()");
  ok(dir.length === 7 && !dir.some((d) => d.data.email || d.data.phone || d.data.idRef), "directory lists names only (no email/phone/ID)");
  ok((await q("select id from consular_cases")).length === 1, "member sees their own consular case");
  ok((await q("select id from staff")).length === 0 && (await q("select id from audit_log")).length === 0, "member cannot see staff or audit log");

  await q(`update members set data = data || '{"verificationStatus":"verified","status":"active","phone":"+44 7000 000000","chatMuted":false,"isYouth":true}' where id='mem_1'`);
  await q(`update members set data = jsonb_set(data, '{verificationStatus}', '"rejected"') where id='mem_1'`);
  const m = (await q("select data from members where id='mem_1'"))[0].data;
  ok(m.phone === "+44 7000 000000" && m.isYouth === true && m.verificationStatus === "verified", "member can edit phone/youth but not verification");

  await q(`insert into consular_cases (id, member_id, data) values ('case_t', 'mem_2', '{"id":"case_t","memberId":"mem_2","type":"Visa Application","status":"Completed","payment":{"status":"Paid","amount":60}}')`);
  const c = (await q("select member_id, data from consular_cases where id='case_t'"))[0];
  ok(c.member_id === "mem_1" && c.data.memberId === "mem_1" && c.data.status === "Submitted", "new case is forced to Submitted and to the member's own id");
  await q(`update consular_cases set data = jsonb_set(data, '{status}', '"Completed"') where id='case_t'`);
  ok((await q("select data->>'status' s from consular_cases where id='case_t'"))[0].s === "Submitted", "member cannot mark a case Completed");
  await q(`update consular_cases set data = data || '{"status":"Withdrawn","payment":{"status":"Refund pending","amount":60}}' where id='case_t'`);
  const w = (await q("select data from consular_cases where id='case_t'"))[0].data;
  ok(w.status === "Withdrawn" && w.payment.status === "Refund pending", "member can withdraw and refund is recorded");

  await q(`insert into jobs (id, data) values ('job_t', '{"id":"job_t","title":"Test job","status":"published","applicants":["mem_9"]}')`);
  const j = (await q("select member_id, data from jobs where id='job_t'"))[0];
  ok(j.member_id === "mem_1" && j.data.status === "pending" && j.data.applicants.length === 0, "member job post waits for review");
  const pub = (await q("select id from jobs where data->>'status'='published' limit 1"))[0].id;
  await q(`update jobs set data = data || '{"title":"Hacked","applicants":["mem_1","mem_2"]}' where id=$1`, [pub]);
  const pj = (await q("select data from jobs where id=$1", [pub]))[0].data;
  ok(pj.title !== "Hacked" && pj.applicants.includes("mem_1") && !pj.applicants.includes("mem_2"), "applying adds only yourself; other job fields unchanged");

  await q(`insert into chat_messages (id, data) values ('cm_t', '{"id":"cm_t","room":"general","text":"I can get you a guaranteed visa"}')`);
  const cm = (await q("select data from chat_messages where id='cm_t'"))[0].data;
  ok(cm.flagged === true && cm.memberId === "mem_1" && /guaranteed visa/.test(cm.flagReason), "banned words are flagged on the server");
  await q(`update chat_messages set data = data || '{"text":"edited","modStatus":"dismissed"}' where id='cm_1'`);
  const cm1 = (await q("select data from chat_messages where id='cm_1'"))[0].data;
  ok(cm1.text !== "edited" && cm1.modStatus === "open" && cm1.flagged === true, "members can only report a message, not edit or clear it");

  await q(`insert into storage.objects (bucket_id, name) values ('documents', 'mem_1/case_t/a.pdf')`);
  const denied = await fails(`insert into storage.objects (bucket_id, name) values ('documents', 'mem_2/x/a.pdf')`);
  ok(denied, "members can only upload into their own document folder");
});

// New member: no cases, cannot see Aminata's
await as(newbie, async () => {
  ok((await q("select id from consular_cases")).length === 0, "another member cannot see Aminata's cases");
  ok((await q("select id from storage.objects")).length === 0, "another member cannot see Aminata's documents");
  ok((await q("select id from referrals")).length === 0, "another member cannot see Aminata's referrals");
});

// Commission staff
await as(hawa, async () => {
  const i = (await q("select my_identity() as i"))[0].i;
  ok(i.staffArea === "commission", "identity: Hawa is Commission staff");
  ok((await q("select id from consular_cases")).length === 2, "Commission sees all consular cases");
  ok((await q("select id from storage.objects")).length === 1, "Commission can read uploaded documents");
  await q(`update consular_cases set data = jsonb_set(data, '{status}', '"Processing"') where id='case_t'`);
  ok((await q("select data->>'status' s from consular_cases where id='case_t'"))[0].s === "Processing", "Commission can progress a case");
  const denied = await fails(`insert into staff (id, data) values ('staff_x', '{"name":"X","role":"Master admin"}')`);
  ok(denied, "Commission staff cannot create staff accounts");
});

// Master console verifier (not Master admin): no casework
await as(verifier, async () => {
  ok((await q("select id from consular_cases")).length === 0, "a Verifier cannot see consular cases");
  ok((await q("select id from members")).length === 7, "a Verifier sees all members (for ID checks)");
});

// Master admin
await as(master, async () => {
  ok((await q("select id from members")).length === 7, "master admin sees all members");
  await q(`update members set data = jsonb_set(data, '{verificationStatus}', '"verified"') where id=$1`, [nm.id]);
  ok((await q("select data->>'verificationStatus' s from members where id=$1", [nm.id]))[0].s === "verified", "staff can verify a member");
  await q(`insert into staff (id, auth_uid, data) values ('staff_new', $1, '{"id":"staff_new","name":"New","email":"new@slhc.gov.sl","role":"Caseworker","area":"commission","active":true}')`, [master]);
  ok((await q("select auth_uid from staff where id='staff_new'"))[0].auth_uid === null, "master admin can add staff, but can't attach a login to it");
  await q(`insert into audit_log (id, data) values ('au_t', '{"id":"au_t","action":"test"}')`);
  await q(`delete from audit_log where id='au_t'`);
  ok((await q("select id from audit_log where id='au_t'")).length === 1, "audit log entries cannot be deleted");
});

// Signed out
await as(null, async () => {
  ok((await q("select id from events")).length === 5 && (await q("select id from site_settings")).length === 1, "public can read events and site settings");
  ok((await q("select id from members")).length === 0 && (await q("select id from jobs")).length === 0, "public cannot read members or jobs");
}, "anon");

// Suspended member cannot post
await db.query(`update members set data = data || '{"status":"suspended"}' where id='mem_1'`);
await as(aminata, async () => {
  const denied = await fails(`insert into chat_messages (id, data) values ('cm_s', '{"id":"cm_s","room":"general","text":"hi"}')`, /cannot post/);
  ok(denied, "suspended member cannot post in chat");
  const denied2 = await fails(`insert into consular_cases (id, data) values ('case_s', '{"id":"case_s","type":"Visa Application"}')`);
  ok(denied2, "suspended member cannot submit a case");
});

// Re-running the schema is safe
await db.exec(readFileSync(`${root}/supabase/schema.sql`, "utf8"));
await db.exec(readFileSync(`${root}/supabase/seed.sql`, "utf8"));
ok((await count("select 1 from members")) === 7, "schema.sql and seed.sql can be re-run without duplicating data");

console.log(failures ? `\n${failures} FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
