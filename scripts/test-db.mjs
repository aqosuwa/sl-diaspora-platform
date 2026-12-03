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
  grant all on all tables in schema storage to anon, authenticated;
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
  ok(w.status === "Withdrawn" && w.payment.status === "Paid", "member can cancel; the fee stays paid (non-refundable)");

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

// ---------------- Referral marketplace ----------------
ok((await count("select 1 from professionals")) === 18, "seed: 18 professionals");
const proKoroma = await signup("ibrahim.koroma@example.com", { kind: "professional" });
const proSesay = await signup("fatima.sesay@example.com", { kind: "professional" });
const proGP = await signup("sahr.mansaray@example.com", { kind: "professional" });
const proNew = await signup("new.pro@example.com", { kind: "professional", fullName: "New Pro", category: "Accountant", city: "Leeds" });
ok((await db.query("select auth_uid from professionals where id='pro_1'")).rows[0].auth_uid === proKoroma, "professional sign-up links the existing profile");
const np = (await db.query("select data from professionals where auth_uid=$1", [proNew])).rows[0];
ok(np && np.data.verificationStatus === "pending" && np.data.city === "Leeds", "new professional sign-up creates a pending profile");
let refId;
await as(newbie, async () => {
  const dirP = await q("select * from professional_directory()");
  ok(dirP.length === 16 && !dirP.some((p) => p.data.email || p.data.phone), "members see verified professionals without email or phone");
  ok((await q("select id from professionals")).length === 0, "members cannot read professional records directly");
  await q(`insert into referrals (id, data) values ('ref_t1', '{"id":"ref_t1","category":"Immigration Lawyer","country":"United Kingdom","city":"London","urgency":"soon","hardship":true,"description":"Visa question","status":"Matched","matchedProfessionalId":"pro_10","offers":[{"professionalId":"pro_10","status":"pending"}]}')`);
  const r = (await q("select data from referrals where id='ref_t1'"))[0].data;
  ok(r.status === "Open" && r.offers.length === 0 && r.matchedProfessionalId === null && r.sentTo === 3, "new request starts Open and goes to the 3 matching lawyers in London");
  refId = "ref_t1";
});
await as(proKoroma, async () => {
  const reqs = (await q("select professional_requests() as r"))[0].r;
  const mine = reqs.find((x) => x.id === refId);
  ok(mine && !("memberId" in mine) && !mine.client && mine.hardship === true, "professional sees the request anonymously");
  ok((await q("select id from referrals")).length === 0, "professionals cannot read referrals directly");
  ok((await q("select * from member_directory()")).length === 0, "professionals cannot look up member names");
  ok((await q("select id from professionals")).length === 1, "professional sees only their own full profile");
  ok(await fails(`select offer_referral('${refId}', 0, false, 'x')`, /PRICE_REQUIRED/), "a paid offer needs a price");
  await q(`select offer_referral('${refId}', 180, false, 'Happy to help')`);
  await q(`update referrals set data = data || '{"matchedProfessionalId":"pro_1"}' where id='${refId}'`);
});
await as(proGP, async () => {
  const reqs = (await q("select professional_requests() as r"))[0].r;
  ok(!reqs.some((x) => x.id === refId), "a GP does not receive an immigration request");
  ok(await fails(`select offer_referral('${refId}', 50, false, '')`, /NOT_FOR_YOU/), "professionals can't answer requests meant for others");
});
await as(proSesay, async () => {
  await q(`select offer_referral('${refId}', 0, true, 'I can do this pro bono')`);
});
await as(proNew, async () => {
  ok((await q("select professional_requests() as r"))[0].r.length === 0, "unverified professionals receive no requests");
});
await as(newbie, async () => {
  const r = (await q(`select data from referrals where id='${refId}'`))[0].data;
  ok(r.status === "Offers received" && r.offers.length === 2 && !r.matchedProfessionalId, "member sees both offers; a professional can't match themselves");
  await q(`update referrals set data = data || '{"matchedProfessionalId":"pro_1","status":"Matched"}' where id='${refId}'`);
  ok((await q(`select data->>'status' s from referrals where id='${refId}'`))[0].s === "Offers received", "member can't match by editing the record");
  ok(await fails(`select choose_offer('${refId}', 'pro_1', null)`, /PAYMENT_REQUIRED/), "choosing a paid offer needs payment");
  ok(await fails(`select choose_offer('${refId}', 'pro_1', '{"status":"Paid","amount":50}')`, /PAYMENT_REQUIRED/), "payment must match the offer price");
  const chosen = (await q(`select choose_offer('${refId}', 'pro_9', null) as d`))[0].d;
  ok(chosen.status === "Matched" && chosen.proBono === true && chosen.professionalContact.email === "fatima.sesay@example.com", "member chooses the pro bono offer and gets contact details");
});
await as(proSesay, async () => {
  const clients = (await q("select my_clients() as c"))[0].c;
  ok(clients[0]?.client?.email === "new.person@example.com", "chosen professional gets the client's contact details");
  await q(`select complete_referral('${refId}')`);
});
await as(proKoroma, async () => {
  const reqs = (await q("select professional_requests() as r"))[0].r;
  const seen = reqs.find((x) => x.id === refId);
  ok(seen && seen.status === "Closed" && !seen.client, "the professional who wasn't chosen sees it as closed, with no client details");
});
ok((await db.query(`select data->>'status' s from referrals where id='${refId}'`)).rows[0].s === "Completed", "professional can mark the work completed");
await db.query(`update site_settings set data = data || '{"proBonoPerYear":1}' where id='site'`);
await as(newbie, async () => {
  await q(`insert into referrals (id, data) values ('ref_t2', '{"id":"ref_t2","category":"Immigration Lawyer","country":"United Kingdom","city":"London","hardship":true,"description":"Second"}')`);
});
await as(proSesay, async () => {
  ok(await fails(`select offer_referral('ref_t2', 0, true, '')`, /PRO_BONO_LIMIT/), "pro bono offers stop once the yearly quota is used");
  const hourly = (await q(`select offer_referral('ref_t2', 999, false, '', 3, 45) as d`))[0].d.myOffer;
  ok(hourly && Number(hourly.price) === 135 && Number(hourly.rate) === 45 && Number(hourly.hours) === 3, "hourly offers charge the rate times the estimated hours, whatever price is sent");
  await q(`select offer_referral('ref_t2', 140, false, '')`);
});
await db.query(`update site_settings set data = data || '{"proBonoPerYear":5}' where id='site'`);
await as(newbie, async () => {
  const pay = { status: "Paid", amount: 140, method: "card", receiptNo: "RCT-TEST" };
  const d = (await q(`select choose_offer('ref_t2', 'pro_9', $1) as d`, [pay]))[0].d;
  ok(d.payment.serviceFee === 28 && d.payment.payout === 112, "20% service fee and professional payout are recorded");
});

// ---------------- Chat: must-see requests and media ----------------
await as(newbie, async () => {
  await q(`insert into chat_messages (id, data) values ('cm_pin', '{"id":"cm_pin","room":"city:Leeds","text":"Meeting on Saturday","pinned":true,"pinRequest":"pending"}')`);
  const m = (await q("select data from chat_messages where id='cm_pin'"))[0].data;
  ok(!m.pinned && m.pinRequest === "pending" && m.pinRequestedAt, "members can ask for a must-see but can't pin directly");
  await q(`insert into chat_messages (id, data) values ('cm_pin2', '{"id":"cm_pin2","room":"city:Leeds","text":"Another"}')`);
  await q(`update chat_messages set data = data || '{"pinRequest":"pending"}' where id='cm_pin2'`);
  ok((await q("select data->>'pinRequest' p from chat_messages where id='cm_pin2'"))[0].p === "pending", "author can ask for a must-see on their own message");
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('chat-media', '${nm.id}/cm_pin/photo.jpg')`)), "members upload chat media into their own folder");
  ok(await fails(`insert into storage.objects (bucket_id, name) values ('chat-media', 'mem_1/x/photo.jpg')`), "members can't upload chat media into someone else's folder");
});
await as(aminata, async () => {
  await q(`update chat_messages set data = data || '{"pinRequest":"pending","pinned":true}' where id='cm_pin2'`);
  const m = (await q("select data from chat_messages where id='cm_pin2'"))[0].data;
  ok(!m.pinned && m.flagged === true, "someone else's must-see attempt counts only as a report");
  ok((await q("select id from storage.objects where bucket_id='chat-media'")).length === 1, "members can see chat media");
});
await as(proKoroma, async () => {
  ok((await q("select id from storage.objects where bucket_id='chat-media'")).length === 0, "professionals can't see community chat media");
});

// ---------------- Profile photos ----------------
await as(newbie, async () => {
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('avatars', '${newbie}/me.jpg')`)), "people upload a photo into their own folder");
  ok(await fails(`insert into storage.objects (bucket_id, name) values ('avatars', '${aminata}/me.jpg')`), "people can't upload a photo into someone else's folder");
  await q(`update members set data = data || '{"photo":"${newbie}/me.jpg"}' where id='${nm.id}'`);
  ok((await q(`select data->>'photo' p from members where id='${nm.id}'`))[0].p === `${newbie}/me.jpg`, "members can set their own photo");
});
await as(aminata, async () => {
  ok((await q("select id from storage.objects where bucket_id='avatars'")).length === 1, "signed-in people can see profile photos");
  ok((await q(`select data->>'photo' p from member_directory() where id='${nm.id}'`))[0].p === `${newbie}/me.jpg`, "member directory includes the photo");
  ok((await q("delete from storage.objects where bucket_id='avatars' returning id")).length === 0, "people can't delete someone else's photo");
});
await as(null, async () => {
  ok((await q("select id from storage.objects where bucket_id='avatars'")).length === 0, "photos are hidden from people who aren't signed in");
}, "anon");
await as(hawa, async () => {
  await q(`update chat_messages set data = data || '{"pinned":true,"pinRequest":"approved"}' where id='cm_pin'`);
  ok((await q("select data->>'pinned' p from chat_messages where id='cm_pin'"))[0].p === "true", "staff approve a must-see");
});

// ---------------- Alerts ----------------
await as(newbie, async () => {
  await q(`insert into alerts (id, data) values ('al_1', '{"id":"al_1","title":"Storm in Leeds","body":"Met Office amber warning","status":"approved","approvedBy":"me","area":{"type":"city","city":"Leeds"}}')`);
  const a = (await q("select data, member_id from alerts where id='al_1'"))[0];
  ok(a.data.status === "pending" && !a.data.approvedBy && a.member_id === nm.id, "a member's alert always starts hidden, as their own");
  await q(`update alerts set data = data || '{"status":"approved"}' where id='al_1'`);
  ok((await q("select data->>'status' s from alerts where id='al_1'"))[0].s === "pending", "members can't approve their own alert");
  ok((await q("select id from alerts where id='al_1'")).length === 1, "members see their own pending alert");
});
await as(aminata, async () => {
  ok((await q("select id from alerts where id='al_1'")).length === 0, "other members can't see an unconfirmed alert");
});
await as(hawa, async () => {
  ok((await q("select id from alerts where id='al_1'")).length === 1, "staff see alerts waiting for checking");
  await q(`update alerts set data = data || '{"status":"approved","approvedBy":"Hawa Sesay"}' where id='al_1'`);
});
await as(aminata, async () => {
  ok((await q("select id from alerts where id='al_1'")).length === 1, "everyone signed in sees a confirmed alert");
});
await as(null, async () => {
  ok((await q("select id from alerts")).length === 0, "alerts are hidden from people who aren't signed in");
}, "anon");

// ---------------- Reminders and expiry dates ----------------
await as(newbie, async () => {
  await q(`update members set data = data || '{"passportExpiry":"2027-01-31","reminders":[{"id":"fake","title":"Fake"}]}' where id='${nm.id}'`);
  const d = (await q(`select data from members where id='${nm.id}'`))[0].data;
  ok(d.passportExpiry === "2027-01-31", "members can record their passport expiry date");
  ok(!(d.reminders || []).some((r) => r.id === "fake"), "members can't forge reminders from the Commission");
});
await as(aminata, async () => {
  const d = (await q(`select data from member_directory() where id='${nm.id}'`))[0].data;
  ok(!("passportExpiry" in d), "expiry dates stay private from other members");
});
await as(hawa, async () => {
  await q(`update members set data = data || '{"reminders":[{"id":"rem_1","title":"Renew your passport"}]}' where id='${nm.id}'`);
  ok((await q(`select data->'reminders'->0->>'id' r from members where id='${nm.id}'`))[0].r === "rem_1", "staff can send a member a reminder");
});

// ---------------- Issued documents ----------------
await as(hawa, async () => {
  await q(`insert into consular_cases (id, data, member_id) values ('case_iss', '{"id":"case_iss","memberId":"mem_1","type":"Police Clearance Certificate","status":"Completed","issuedDocuments":[{"id":"iss_1","name":"certificate.pdf"}]}', 'mem_1')`);
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('documents', 'mem_1/case_iss/issued/certificate.pdf')`)), "Commission can upload a finished document for a member");
});
await as(aminata, async () => {
  ok((await q("select id from storage.objects where name='mem_1/case_iss/issued/certificate.pdf'")).length === 1, "the member can download their finished document");
  await q(`update consular_cases set data = data || '{"issuedDocuments":[]}' where id='case_iss'`);
  ok((await q("select jsonb_array_length(data->'issuedDocuments') n from consular_cases where id='case_iss'"))[0].n === 1, "members can't remove or change issued documents");
  await q(`update consular_cases set data = data || '{"declaration":{"at":"2020-01-01"}}' where id='case_iss'`);
  ok(!(await q("select data from consular_cases where id='case_iss'"))[0].data.declaration, "members can't add or change a signed declaration afterwards");
  ok(await fails(`insert into consular_cases (id, data) values ('case_fake', '{"id":"case_fake","type":"Birth Certificate","issuedDocuments":[{"id":"x"}]}')`) ||
     !(await q("select data from consular_cases where id='case_fake'"))[0]?.data.issuedDocuments, "members can't create an application with issued documents");
});
await as(newbie, async () => {
  ok((await q("select id from storage.objects where name='mem_1/case_iss/issued/certificate.pdf'")).length === 0, "other members can't see someone's issued document");
  ok(await fails(`insert into storage.objects (bucket_id, name) values ('documents', 'mem_1/case_iss/issued/fake.pdf')`), "members can't upload into someone else's issued folder");
});

// ---------------- Job applications ----------------
// mem_2 (Mohamed) posts a job; the newbie applies.
await db.exec(`begin; select set_config('app.trusted', 'on', true); insert into jobs (id, member_id, data) values ('job_apply', 'mem_2', '{"id":"job_apply","title":"Driver","status":"published","postedBy":"mem_2","applicants":[]}') on conflict (id) do nothing; commit;`);
await as(newbie, async () => {
  await q(`insert into job_applications (id, data) values ('japp_1', '{"id":"japp_1","jobId":"job_apply","coverLetter":"Hello","status":"Shortlisted"}')`);
  const a = (await q("select member_id, data from job_applications where id='japp_1'"))[0];
  ok(a.member_id === nm.id && a.data.status === "Submitted", "a job application is always the applicant's own and starts as Submitted");
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('documents', '${nm.id}/jobs/japp_1/cv.pdf')`)), "applicants upload their CV into their own folder");
  await q(`update job_applications set data = data || '{"status":"Shortlisted"}' where id='japp_1'`);
  ok((await q("select data->>'status' s from job_applications where id='japp_1'"))[0].s === "Submitted", "applicants can't change their own application's status");
});
const mohamed = await signup("m.bangura@example.com", { kind: "member" });
{
  await as(mohamed, async () => {
    ok((await q("select id from job_applications where id='japp_1'")).length === 1, "the member who posted the job sees the application");
    ok((await q(`select id from storage.objects where name='${nm.id}/jobs/japp_1/cv.pdf'`)).length === 1, "the job's poster can open the applicant's CV");
    await q(`update job_applications set data = data || '{"status":"Shortlisted","coverLetter":"changed"}' where id='japp_1'`);
    const d = (await q("select data from job_applications where id='japp_1'"))[0].data;
    ok(d.status === "Shortlisted" && d.coverLetter === "Hello", "the poster can change only the status");
  });
}
await as(aminata, async () => {
  ok((await q("select id from job_applications where id='japp_1'")).length === 0, "other members can't see someone's job application");
  ok((await q(`select id from storage.objects where name='${nm.id}/jobs/japp_1/cv.pdf'`)).length === 0, "other members can't open an applicant's CV");
});
await as(hawa, async () => {
  ok((await q("select id from job_applications where id='japp_1'")).length === 1, "staff can see job applications");
});

// ---------------- Business photos ----------------
await as(newbie, async () => {
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('business-photos', '${nm.id}/biz_x/1.jpg')`)), "members upload photos for their own business listing");
  ok(await fails(`insert into storage.objects (bucket_id, name) values ('business-photos', 'mem_1/biz_y/1.jpg')`), "members can't upload into someone else's business folder");
});
await as(aminata, async () => {
  ok((await q("select id from storage.objects where bucket_id='business-photos'")).length === 1, "members can see business photos");
  ok((await q("delete from storage.objects where bucket_id='business-photos' returning id")).length === 0, "members can't delete someone else's business photos");
});

// ---------------- Event flyers ----------------
await as(hawa, async () => {
  ok(!(await fails(`insert into storage.objects (bucket_id, name) values ('event-flyers', 'evt_1/flyer.jpg')`)), "staff can upload an event flyer");
});
await as(newbie, async () => {
  ok(await fails(`insert into storage.objects (bucket_id, name) values ('event-flyers', 'evt_1/fake.jpg')`), "members can't upload event flyers");
  ok((await q("delete from storage.objects where bucket_id='event-flyers' returning id")).length === 0, "members can't delete event flyers");
});
await as(null, async () => {
  ok((await q("select id from storage.objects where bucket_id='event-flyers'")).length === 1, "anyone can see event flyers");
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
