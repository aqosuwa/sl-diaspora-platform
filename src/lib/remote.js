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

// Loads everything the current person is allowed to see.
// identity: result of my_identity(), or null when nobody is signed in.
export async function loadCollections(identity) {
  const out = {};
  const signedIn = !!identity && (identity.memberId || identity.staffId);
  const isStaff = !!identity?.staffId;

  const publicOnly = new Set(["events", "news"]);
  await Promise.all(
    TABLES.map(async (t) => {
      if (!signedIn && !publicOnly.has(t.key)) {
        out[t.key] = [];
        return;
      }
      if (t.key === "members" && !isStaff) {
        // Members get their own full record plus names of everyone else.
        const [own, dir] = await Promise.all([
          selectAll("members", "asc"),
          supabase.rpc("member_directory").then(({ data, error }) => {
            if (error) throw error;
            return (data || []).map((r) => r.data);
          }),
        ]);
        const ownIds = new Set(own.map((m) => m.id));
        out.members = [...own, ...dir.filter((m) => !ownIds.has(m.id))];
        return;
      }
      if ((t.key === "staff" || t.key === "auditLog") && !isStaff) {
        out[t.key] = [];
        return;
      }
      out[t.key] = await selectAll(t.table, t.order);
    })
  );
  const settings = await fetchSettings();
  if (settings) out.siteSettings = settings;
  return out;
}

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

// ---------- saving ----------

// prev, next: { [collectionKey]: array, siteSettings }
// ctx: { memberId, isStaff }
export async function pushChanges(prev, next, ctx) {
  const jobs = [];
  for (const t of TABLES) {
    const a = prev[t.key] || [];
    const b = next[t.key] || [];
    if (a === b) continue;
    const before = new Map(a.map((x) => [x.id, x]));
    let changed = b.filter((x) => before.get(x.id) !== x);
    const kept = new Set(b.map((x) => x.id));
    let removed = t.appendOnly ? [] : a.filter((x) => !kept.has(x.id)).map((x) => x.id);

    if (t.key === "members" && !ctx.isStaff) {
      // Members only ever hold a short directory entry for other people.
      changed = changed.filter((m) => m.id === ctx.memberId);
      removed = [];
    }
    if (changed.length) {
      // New records are inserted and existing ones updated, never "upserted":
      // an upsert runs the database's insert guards even for existing rows,
      // which would undo things like withdrawing a case.
      jobs.push(
        (async () => {
          const items = t.key === "consularCases" ? await Promise.all(changed.map(uploadDocs)) : changed;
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
    copy[i] = { ...arr[i], ...change.item, documents: mergeDocs(arr[i].documents, change.item.documents) };
    if (!copy[i].documents) delete copy[i].documents;
    return copy;
  }
  return change.order === "asc" ? [...arr, change.item] : [change.item, ...arr];
}

function mergeDocs(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const byId = new Map(local.map((d) => [d.id, d]));
  return remote.map((d) => (byId.get(d.id)?.dataUrl ? { ...d, dataUrl: byId.get(d.id).dataUrl } : d));
}
