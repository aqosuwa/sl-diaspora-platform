// Applications a member has started but not submitted, saved on this device so
// they can continue later or cancel. Uploaded files are kept when there's room;
// if the browser runs out of space the draft is saved without them.
import { makeId } from "./id";

const key = (memberId) => `dc-drafts:${memberId}`;

export function listDrafts(memberId) {
  try {
    const list = JSON.parse(localStorage.getItem(key(memberId)) || "[]");
    return Array.isArray(list) ? list.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt)) : [];
  } catch {
    return [];
  }
}

function write(memberId, list) {
  localStorage.setItem(key(memberId), JSON.stringify(list));
  window.dispatchEvent(new Event("dc-drafts"));
}

// Saves (or updates) a draft and returns its id.
export function saveDraft(memberId, draft) {
  const id = draft.id || makeId("draft");
  const entry = { ...draft, id, savedAt: new Date().toISOString() };
  const others = listDrafts(memberId).filter((d) => d.id !== id);
  try {
    write(memberId, [entry, ...others]);
  } catch {
    // Not enough room for the files: keep the answers, ask for files again later.
    try {
      write(memberId, [{ ...entry, docs: {}, extras: [], filesDropped: true }, ...others]);
    } catch {
      // Storage unavailable (private browsing): nothing we can do here.
    }
  }
  return id;
}

export function removeDraft(memberId, id) {
  try {
    write(memberId, listDrafts(memberId).filter((d) => d.id !== id));
  } catch {
    // ignore
  }
}

// True when the person has entered anything worth keeping.
export function hasContent({ details, docs, extras, notes }) {
  return (
    Object.values(details || {}).some((v) => v !== "" && v !== false && v != null) ||
    Object.keys(docs || {}).length > 0 ||
    (extras || []).length > 0 ||
    !!(notes || "").trim()
  );
}
