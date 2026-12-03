// Loading from and saving to Supabase.
//
// The app keeps working with one in-memory state object. After every change we
// compare it with the last saved copy and send only the records that changed.
// The database's access rules decide what each person may read and write.

import { supabase } from "./supabase";
import { TABLES, TABLE_BY_NAME, toRow } from "./tables";

const DOC_BUCKET = "documents";

export async function fetchIdentity() {
  const { data, error } = await supabase.rpc("my_identity");
  if (error) throw error;
  return data || {};
}

async function selectAll(table, order) {
  const { data, error } = await supabase
    .from(table)
    .select("id, data")
    .order("created_at", { ascending: order === "asc" });
  if (error) throw error;
  return (data || []).map((r) => r.data);
}

async function fetchSettings() {
  const { data, error } = await supabase.from("site_settings").select("data").eq("id", "site").maybeSingle();
  if (error) throw error;
  return data?.data || null;
}

async function rpcRows(fn) {
  const { data, error } = await supabase.rpc(fn);
  if (error) throw error;
  return (data || []).map((r) => r.data);
}

async function rpcJson(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

// A professional's view of referrals: requests they can answer plus their clients.
export async function fetchProfessionalReferrals() {
  const [requests, clients] = await Promise.all([rpcJson("professional_requests"), rpcJson("my_clients")]);
  return [...(clients || []), ...(requests || [])];
}

// Loads everything the current person is allowed to see.
// identity: result of my_identity(), or null when nobody is signed in.
// Each collection loads on its own, so one failure doesn't blank the whole site;
// failures are listed in out._errors.
export async function loadCollections(identity) {
  const out = { _errors: [] };
  const isStaff = !!identity?.staffId;
  const isMember = !!identity?.memberId && !isStaff;
  const isPro = !!identity?.professionalId && !isStaff && !isMember;

  const publicOnly = new Set(["events", "news"]);
  async function load(t) {
    if (!isStaff && !isMember && !isPro) return publicOnly.has(t.key) ? selectAll(t.table, t.order) : [];
    if (isPro) {
      // Professionals get public listings, their own profile and their requests.
      if (t.key === "professionals") return selectAll("professionals", "asc");
      if (t.key === "referrals") return fetchProfessionalReferrals();
      return publicOnly.has(t.key) ? selectAll(t.table, t.order) : [];
    }
    if (isMember && t.key === "members") {
      // Members get their own full record plus names of everyone else.
      const [own, dir] = await Promise.all([selectAll("members", "asc"), rpcRows("member_directory")]);
      const ownIds = new Set(own.map((m) => m.id));
      return [...own, ...dir.filter((m) => !ownIds.has(m.id))];
    }
    if (isMember && t.key === "professionals") return rpcRows("professional_directory");
    if (isMember && (t.key === "staff" || t.key === "auditLog")) return [];
    return selectAll(t.table, t.order);
  }

  await Promise.all(
    TABLES.map(async (t) => {
      try {
        out[t.key] = await load(t);
      } catch (e) {
        console.warn(`Could not load ${t.table}`, e);
        out[t.key] = [];
        out._errors.push(t.table);
      }
    })
  );
  try {
    const settings = await fetchSettings();
    if (settings) out.siteSettings = settings;
  } catch (e) {
    console.warn("Could not load site settings", e);
    out._errors.push("site_settings");
  }
  return out;
}

// ---------- referral actions (run inside the database) ----------

export const referralRpc = {
  offer: (id, price, proBono, note, hours, rate) =>
    rpcJson("offer_referral", { p_referral: id, p_price: price, p_pro_bono: !!proBono, p_note: note || "", p_hours: hours || null, p_rate: rate || null }),
  decline: (id) => rpcJson("decline_referral", { p_referral: id }),
  choose: (id, professionalId, payment) =>
    rpcJson("choose_offer", { p_referral: id, p_professional: professionalId, p_payment: payment || null }),
  complete: (id) => rpcJson("complete_referral", { p_referral: id }),
};

// ---------- documents ----------

const uploaded = new Map(); // doc id -> storage path, so a file is sent once

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

async function uploadDocs(caseItem) {
  if (!caseItem.documents?.some((d) => d.dataUrl)) return caseItem;
  const docs = await Promise.all(
    caseItem.documents.map(async (d) => {
      if (!d.dataUrl) return d;
      let path = uploaded.get(d.id);
      if (!path) {
        const safe = (d.name || "document").replace(/[^\w.-]+/g, "_").slice(-80);
        path = `${caseItem.memberId}/${caseItem.id}/${d.id}-${safe}`;
        const blob = await dataUrlToBlob(d.dataUrl);
        const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, blob, {
          contentType: d.type || blob.type,
          upsert: true,
        });
        if (error) throw error;
        uploaded.set(d.id, path);
      }
      // eslint-disable-next-line no-unused-vars
      const { dataUrl, ...rest } = d;
      return { ...rest, storagePath: path };
    })
  );
  return { ...caseItem, documents: docs };
}

export async function signedDocumentUrl(path, download) {
  const { data, error } = await supabase.storage
    .from(DOC_BUCKET)
    .createSignedUrl(path, 120, download ? { download } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

// ---------- chat photos, videos and files ----------

const MEDIA_BUCKET = "chat-media";
const mediaUploaded = new Map(); // attachment id -> storage path

async function uploadMedia(msg) {
  if (!msg.attachments?.some((a) => (a.file || a.dataUrl) && !a.storagePath)) return msg;
  const attachments = await Promise.all(
    msg.attachments.map(async (a) => {
      if (a.storagePath || !(a.file || a.dataUrl)) return a;
      let path = mediaUploaded.get(a.id);
      if (!path) {
        const safe = (a.name || "file").replace(/[^\w.-]+/g, "_").slice(-80);
        path = `${msg.memberId}/${msg.id}/${a.id}-${safe}`;
        const body = a.file || (await dataUrlToBlob(a.dataUrl));
        const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, body, {
          contentType: a.type || body.type,
          upsert: true,
        });
        if (error) throw error;
        mediaUploaded.set(a.id, path);
      }
      // eslint-disable-next-line no-unused-vars
      const { file, dataUrl, localUrl, ...rest } = a;
      return { ...rest, storagePath: path };
    })
  );
  return { ...msg, attachments };
}

const signedCache = new Map(); // path -> { url, expires }
export async function signedMediaUrl(path, download) {
  const key = `${path}|${download || ""}`;
  const hit = signedCache.get(key);
  if (hit && hit.expires > Date.now() + 60000) return hit.url;
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error) throw error;
  signedCache.set(key, { url: data.signedUrl, expires: Date.now() + 3600 * 1000 });
  return data.signedUrl;
}

// ---------- saving ----------

// prev, next: { [collectionKey]: array, siteSettings }
// ctx: { memberId, isStaff, professionalId }
export async function pushChanges(prev, next, ctx) {
  const jobs = [];
  for (const t of TABLES) {
    const a = prev[t.key] || [];
    const b = next[t.key] || [];
    if (a === b) continue;
    // Professionals only ever save their own profile; everything else they do
    // goes through the referral functions.
    if (ctx.professionalId && !ctx.isStaff && !ctx.memberId && t.key !== "professionals") continue;
    // Members hold a contact-free directory of professionals, never saved back.
    if (ctx.memberId && !ctx.isStaff && t.key === "professionals") continue;
    const before = new Map(a.map((x) => [x.id, x]));
    let changed = b.filter((x) => before.get(x.id) !== x);
    const kept = new Set(b.map((x) => x.id));
    let removed = t.appendOnly ? [] : a.filter((x) => !kept.has(x.id)).map((x) => x.id);

    if (t.key === "members" && !ctx.isStaff) {
      // Members only ever hold a short directory entry for other people.
      changed = changed.filter((m) => m.id === ctx.memberId);
      removed = [];
    }
    if (t.key === "professionals" && ctx.professionalId && !ctx.isStaff) {
      changed = changed.filter((p) => p.id === ctx.professionalId);
      removed = [];
    }
    if (changed.length) {
      // New records are inserted and existing ones updated, never "upserted":
      // an upsert runs the database's insert guards even for existing rows,
      // which would undo things like withdrawing a case.
      jobs.push(
        (async () => {
          const items =
            t.key === "consularCases"
              ? await Promise.all(changed.map(uploadDocs))
              : t.key === "chatMessages"
              ? await Promise.all(changed.map(uploadMedia))
              : changed;
          const fresh = items.filter((i) => !before.has(i.id));
          const existing = items.filter((i) => before.has(i.id));
          if (fresh.length) {
            const { error } = await supabase.from(t.table).insert(fresh.map((i) => toRow(t, i)));
            if (error) throw error;
          }
          await Promise.all(
            existing.map(async (i) => {
              const { data, member_id } = toRow(t, i);
              const patch = t.key === "members" ? { data } : { data, member_id };
              const { error } = await supabase.from(t.table).update(patch).eq("id", i.id);
              if (error) throw error;
            })
          );
        })()
      );
    }
    if (removed.length) {
      jobs.push(
        supabase
          .from(t.table)
          .delete()
          .in("id", removed)
          .then(({ error }) => {
            if (error) throw error;
          })
      );
    }
  }
  if (prev.siteSettings !== next.siteSettings && ctx.isStaff) {
    jobs.push(
      supabase
        .from("site_settings")
        .upsert({ id: "site", data: next.siteSettings }, { onConflict: "id" })
        .then(({ error }) => {
          if (error) throw error;
        })
    );
  }
  const results = await Promise.allSettled(jobs);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

// ---------- live updates ----------

// onChange(key, { type: "upsert" | "delete", item | id, order })
export function subscribe(onChange) {
  const channel = supabase.channel("app-changes");
  channel.on("postgres_changes", { event: "*", schema: "public" }, (payload) => {
    if (payload.table === "site_settings") {
      if (payload.new?.data) onChange("siteSettings", { type: "settings", item: payload.new.data });
      return;
    }
    const t = TABLE_BY_NAME[payload.table];
    if (!t) return;
    if (payload.eventType === "DELETE") onChange(t.key, { type: "delete", id: payload.old?.id, order: t.order });
    else if (payload.new?.data) onChange(t.key, { type: "upsert", item: payload.new.data, order: t.order });
  });
  channel.subscribe();
  return () => supabase.removeChannel(channel);
}

// Applies a live change to a list, keeping the list's order convention.
export function applyChange(list, change) {
  const arr = list || [];
  if (change.type === "delete") return arr.filter((x) => x.id !== change.id);
  const i = arr.findIndex((x) => x.id === change.item.id);
  if (i >= 0) {
    // Keep the local copy if it is the same record (avoids replacing a file
    // that is still being uploaded with its stored version mid-flight).
    const copy = arr.slice();
    copy[i] = {
      ...arr[i],
      ...change.item,
      documents: mergeDocs(arr[i].documents, change.item.documents),
      attachments: mergeAttachments(arr[i].attachments, change.item.attachments),
    };
    if (!copy[i].documents) delete copy[i].documents;
    if (!copy[i].attachments) delete copy[i].attachments;
    return copy;
  }
  return change.order === "asc" ? [...arr, change.item] : [change.item, ...arr];
}

// Keep in-browser previews of files that were just sent, so they don't flicker.
function mergeAttachments(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const byId = new Map(local.map((a) => [a.id, a]));
  return remote.map((a) => {
    const l = byId.get(a.id);
    return l && (l.localUrl || l.dataUrl) ? { ...a, localUrl: l.localUrl, dataUrl: l.dataUrl } : a;
  });
}

function mergeDocs(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const byId = new Map(local.map((d) => [d.id, d]));
  return remote.map((d) => (byId.get(d.id)?.dataUrl ? { ...d, dataUrl: byId.get(d.id).dataUrl } : d));
}

// ---------- profile photos ----------

const AVATAR_BUCKET = "avatars";

// Uploads a profile photo (a data URL) into the signed-in person's folder and
// returns its storage path. The previous photo, if any, is removed.
export async function uploadAvatar(dataUrl, previousPath) {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth?.user?.id;
  if (!uid) throw new Error("Please sign in again to change your photo.");
  const path = `${uid}/${Date.now().toString(36)}.jpg`;
  const body = await dataUrlToBlob(dataUrl);
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, { contentType: "image/jpeg" });
  if (error) throw error;
  if (previousPath && !previousPath.startsWith("data:")) removeAvatar(previousPath);
  return path;
}

export async function removeAvatar(path) {
  if (!path || path.startsWith("data:")) return;
  await supabase.storage.from(AVATAR_BUCKET).remove([path]).catch(() => {});
}

// Signed links for photos, requested in batches and cached for an hour.
const avatarCache = new Map(); // path -> { url, expires } | Promise
let avatarQueue = null;
export function signedAvatarUrl(path) {
  const hit = avatarCache.get(path);
  if (hit && !(hit instanceof Promise) && hit.expires > Date.now() + 60000) return Promise.resolve(hit.url);
  if (hit instanceof Promise) return hit;
  if (!avatarQueue) {
    avatarQueue = { paths: new Map() };
    const batch = avatarQueue;
    setTimeout(async () => {
      avatarQueue = null;
      const paths = [...batch.paths.keys()];
      const { data } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrls(paths, 3600);
      const urls = new Map((data || []).map((d) => [d.path, d.signedUrl]));
      for (const [p, resolve] of batch.paths) {
        const url = urls.get(p) || null;
        if (url) avatarCache.set(p, { url, expires: Date.now() + 3600 * 1000 });
        else avatarCache.delete(p);
        resolve(url);
      }
    }, 20);
  }
  const promise = new Promise((resolve) => avatarQueue.paths.set(path, resolve));
  avatarCache.set(path, promise);
  return promise;
}

// ---------- event flyers ----------

const FLYER_BUCKET = "event-flyers";

export async function uploadFlyer(eventId, dataUrl, type, name) {
  const ext = type === "application/pdf" ? "pdf" : "jpg";
  const path = `${eventId}/${Date.now().toString(36)}.${ext}`;
  const body = await dataUrlToBlob(dataUrl);
  const { error } = await supabase.storage.from(FLYER_BUCKET).upload(path, body, { contentType: type });
  if (error) throw error;
  return { path, type, name };
}

export async function removeFlyer(path) {
  if (!path) return;
  await supabase.storage.from(FLYER_BUCKET).remove([path]).catch(() => {});
}

// ---------- documents the Commission issues (certificates, letters) ----------

export async function uploadIssuedDocument(caseItem, doc) {
  const safe = (doc.name || "document").replace(/[^\w.-]+/g, "_").slice(-80);
  const path = `${caseItem.memberId}/${caseItem.id}/issued/${doc.id}-${safe}`;
  const blob = await dataUrlToBlob(doc.dataUrl);
  const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, blob, { contentType: doc.type || blob.type, upsert: true });
  if (error) throw error;
  // eslint-disable-next-line no-unused-vars
  const { dataUrl, ...rest } = doc;
  return { ...rest, storagePath: path };
}

export async function removeIssuedDocument(path) {
  if (!path) return;
  await supabase.storage.from(DOC_BUCKET).remove([path]).catch(() => {});
}

// ---------- CVs sent with job applications ----------

export async function uploadJobCv(memberId, applicationId, doc) {
  const safe = (doc.name || "cv").replace(/[^\w.-]+/g, "_").slice(-80);
  const path = `${memberId}/jobs/${applicationId}/${safe}`;
  const blob = await dataUrlToBlob(doc.dataUrl);
  const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, blob, { contentType: doc.type || blob.type, upsert: true });
  if (error) throw error;
  // eslint-disable-next-line no-unused-vars
  const { dataUrl, ...rest } = doc;
  return { ...rest, storagePath: path };
}
