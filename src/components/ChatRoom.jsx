import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import { REPORT_REASONS } from "../data/master";
import { CHAT_ACCEPT, MAX_ATTACHMENTS, prepareAttachment, formatBytes, splitLinks } from "../lib/media";
import Modal from "./Modal";
import Icon from "./Icon";
import { Avatar } from "./ProfessionalCard";
import { Field, Input, Select } from "./FormField";

// Resolves where an attachment can be viewed: a preview in this browser, or a
// short-lived link to the stored copy.
function useMediaUrl(att, download) {
  const { backendEnabled } = useApp();
  const local = download ? null : att.dataUrl || att.localUrl;
  const [url, setUrl] = useState(local || (download && att.localUrl) || null);
  useEffect(() => {
    if (local || !att.storagePath || !backendEnabled) return undefined;
    let alive = true;
    import("../lib/remote")
      .then((m) => m.signedMediaUrl(att.storagePath, download ? att.name : undefined))
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(null));
    return () => {
      alive = false;
    };
  }, [att.storagePath, att.name, local, download, backendEnabled]);
  return url;
}

function Attachment({ att, mine }) {
  const url = useMediaUrl(att);
  const dl = useMediaUrl(att, att.kind === "file");
  if (att.kind === "image") {
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl">
        <img src={url} alt={att.name} loading="lazy" className="max-h-64 w-auto max-w-full rounded-xl object-cover" />
      </a>
    ) : (
      <div className="flex h-24 w-40 items-center justify-center rounded-xl bg-black/5 text-xs text-muted">Photo unavailable</div>
    );
  }
  if (att.kind === "video") {
    return url ? (
      <video src={url} controls preload="metadata" playsInline className="max-h-72 w-full max-w-sm rounded-xl bg-black" />
    ) : (
      <div className="flex h-24 w-40 items-center justify-center rounded-xl bg-black/5 text-xs text-muted">Video unavailable</div>
    );
  }
  return (
    <a
      href={dl || url || undefined}
      download={att.name}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex max-w-xs items-center gap-3 rounded-xl px-3 py-2.5 ring-1 transition ${mine ? "bg-white/10 ring-white/20 hover:bg-white/15" : "bg-white ring-green-dark/10 hover:bg-green-50"}`}
    >
      <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${mine ? "bg-white/15" : "bg-green-50 text-green"}`}>
        <Icon name="file" size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{att.name}</span>
        <span className={`block text-[11px] ${mine ? "text-white/70" : "text-muted"}`}>{formatBytes(att.size || 0)} · Download</span>
      </span>
      <Icon name="download" size={15} />
    </a>
  );
}

function MessageText({ text, mine }) {
  return splitLinks(text).map((p, i) =>
    p.href ? (
      <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className={`break-all underline ${mine ? "text-gold" : "text-green"}`}>
        {p.text}
      </a>
    ) : (
      <span key={i}>{p.text}</span>
    )
  );
}

// bare: sits inside another card (the Community page) and fills its height.
export default function ChatRoom({ room, title, blurb, icon, memberCount, bare = false }) {
  const { state, actions, currentMember } = useApp();
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [mustSee, setMustSee] = useState(false);
  const [reporting, setReporting] = useState(null);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [reasonOther, setReasonOther] = useState("");
  const [thanks, setThanks] = useState(false);
  const [askNote, setAskNote] = useState("");
  const boxRef = useRef(null);
  const fileRef = useRef(null);

  const messages = (state.chatMessages || [])
    .filter((m) => m.room === room)
    .sort((a, b) => new Date(a.at) - new Date(b.at));
  const pinned = messages
    .filter((m) => m.pinned && m.modStatus !== "removed")
    .sort((a, b) => new Date(b.pinnedAt || b.at) - new Date(a.pinnedAt || a.at));
  const muted = !!currentMember.chatMuted;

  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, room]);

  useEffect(() => {
    setFiles([]);
    setFileError("");
    setMustSee(false);
  }, [room]);

  const nameFor = (id) => state.members.find((m) => m.id === id)?.fullName || "Member";
  const photoFor = (id) => state.members.find((m) => m.id === id)?.photo;

  async function addFiles(list) {
    setFileError("");
    const picked = [...list].slice(0, MAX_ATTACHMENTS - files.length);
    if (list.length > picked.length) setFileError(`You can attach up to ${MAX_ATTACHMENTS} files to a message.`);
    setPreparing(true);
    const ready = [];
    for (const f of picked) {
      try {
        ready.push(await prepareAttachment(f));
      } catch (e) {
        setFileError(e.message);
      }
    }
    setPreparing(false);
    setFiles((cur) => [...cur, ...ready]);
  }

  function send(e) {
    e.preventDefault();
    if ((!text.trim() && !files.length) || muted || preparing) return;
    actions.postChatMessage(currentMember.id, room, text, { attachments: files, mustSee });
    setText("");
    setFiles([]);
    setMustSee(false);
    setFileError("");
  }

  function jumpTo(id) {
    const el = boxRef.current?.querySelector(`[data-msg="${id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-gold", "rounded-2xl");
      setTimeout(() => el.classList.remove("ring-2", "ring-gold", "rounded-2xl"), 1800);
    }
  }

  function sendReport(e) {
    e.preventDefault();
    if (reason === "Other" && !reasonOther.trim()) return;
    actions.reportChatMessage(reporting.id, currentMember.id, reason === "Other" ? `Other: ${reasonOther.trim()}` : reason);
    setReasonOther("");
    setThanks(true);
  }

  return (
    <div className={bare ? "flex min-h-0 flex-col bg-white" : "flex min-h-[30rem] flex-col overflow-hidden rounded-[1.6rem] bg-white shadow-[0_1px_2px_rgba(6,48,31,.04),0_20px_40px_-28px_rgba(6,48,31,.35)] ring-1 ring-green-dark/[0.06]"}>
      <div className="flex items-center gap-3 border-b border-green-dark/[0.07] px-4 py-3.5 sm:px-5">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-green-dark text-[13px] font-semibold text-gold">
          {icon || <Icon name="chat" size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold text-charcoal">{title}</h2>
          <p className="truncate text-xs text-muted">{blurb}</p>
        </div>
        {memberCount > 0 && (
          <span className="hidden flex-shrink-0 items-center gap-1.5 rounded-full bg-[#f3f7f5] px-3 py-1.5 text-xs font-medium text-charcoal sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1eb53a]" /> {memberCount} member{memberCount === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {pinned.length > 0 && (
        <div className="border-b border-gold/30 bg-gold/10 px-4 py-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-gold-dark">
            <Icon name="star" size={12} /> Must see
          </p>
          <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {pinned.map((m) => (
              <button
                key={m.id}
                onClick={() => jumpTo(m.id)}
                className="max-w-[16rem] flex-shrink-0 rounded-xl bg-white px-3 py-2 text-left text-xs text-charcoal ring-1 ring-gold/30 hover:bg-gold/5"
              >
                <span className="block font-semibold">{nameFor(m.memberId)}</span>
                <span className="line-clamp-2">{m.text || (m.attachments?.length ? `${m.attachments.length} attachment${m.attachments.length > 1 ? "s" : ""}` : "")}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={boxRef}
        className={`flex-1 space-y-3 overflow-y-auto bg-[#f6f9f7] px-4 py-5 sm:px-6 ${bare ? "max-h-[28rem] min-h-[18rem] md:max-h-none md:min-h-0" : "max-h-[30rem] min-h-[16rem]"}`}
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="flex h-full min-h-[14rem] flex-col items-center justify-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-green shadow-[0_1px_2px_rgba(6,48,31,.06)] ring-1 ring-green-dark/[0.06]">
              <Icon name="chat" size={24} />
            </span>
            <p className="mt-4 text-[15px] font-semibold text-charcoal">No messages yet</p>
            <p className="mt-1 max-w-xs text-sm text-muted">Be the first to say hello in {title}.</p>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.memberId === currentMember.id;
          const removed = m.modStatus === "removed";
          return (
            <div key={m.id} data-msg={m.id} className={`flex flex-col p-0.5 transition ${mine ? "items-end" : "items-start"}`}>
              <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
                {m.pinned && !removed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-dark">
                    <Icon name="star" size={10} /> Must see
                  </span>
                )}
                {!mine && <Avatar id={m.memberId} name={nameFor(m.memberId)} photo={photoFor(m.memberId)} size={20} />}
                {mine ? "You" : nameFor(m.memberId)} · {new Date(m.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
              {removed ? (
                <p className="mt-1 rounded-2xl bg-slate-100 px-3.5 py-2 text-sm italic text-slate-500">Message removed by a moderator</p>
              ) : (
                <div className={`mt-1 flex max-w-[85%] flex-col gap-2 rounded-[1.15rem] px-3.5 py-2.5 text-sm leading-relaxed ${m.pinned ? "ring-2 ring-gold/60" : ""} ${mine ? "rounded-br-md bg-green-dark text-white" : "rounded-bl-md bg-white text-charcoal shadow-[0_1px_2px_rgba(6,48,31,.06)] ring-1 ring-green-dark/[0.05]"}`}>
                  {m.text && <p className="whitespace-pre-wrap break-words"><MessageText text={m.text} mine={mine} /></p>}
                  {m.attachments?.map((a) => (
                    <Attachment key={a.id} att={a} mine={mine} />
                  ))}
                </div>
              )}
              {!removed && (
                <span className="mt-0.5 flex gap-3 text-xs text-muted">
                  {mine && !m.pinned && m.pinRequest !== "pending" && m.pinRequest !== "rejected" && (
                    <button onClick={() => { actions.requestMustSee(m.id); setAskNote("Sent to the moderators. If they agree, everyone in this chat gets a must-see alert."); }} className="underline-offset-2 hover:text-gold-dark hover:underline">
                      Ask for must-see
                    </button>
                  )}
                  {mine && m.pinRequest === "pending" && <span className="text-gold-dark">Must-see requested</span>}
                  {!mine && (
                    <button
                      onClick={() => {
                        setReporting(m);
                        setThanks(false);
                        setReason(REPORT_REASONS[0]);
                      }}
                      className="underline-offset-2 hover:text-red-600 hover:underline"
                    >
                      {m.reportedBy === currentMember.id ? "Reported" : "Report"}
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {askNote && (
        <p role="status" className="flex items-start justify-between gap-3 border-t border-gold/30 bg-gold/10 px-5 py-2 text-xs text-charcoal">
          {askNote}
          <button onClick={() => setAskNote("")} className="font-semibold text-gold-dark">OK</button>
        </p>
      )}

      {muted ? (
        <p className="border-t border-green-dark/10 bg-red-50 px-5 py-3 text-sm text-red-700">
          You can read messages but cannot post right now. Contact the High Commission if you think this is a mistake.
        </p>
      ) : (
        <form onSubmit={send} className="border-t border-green-dark/[0.07] bg-white p-3 sm:px-4">
          {(files.length > 0 || fileError || preparing) && (
            <div className="mb-2 space-y-2">
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {files.map((f) => (
                    <span key={f.id} className="inline-flex max-w-[14rem] items-center gap-2 rounded-xl bg-cream px-2.5 py-1.5 text-xs text-charcoal ring-1 ring-green-dark/10">
                      {f.kind === "image" ? (
                        <img src={f.dataUrl} alt="" className="h-8 w-8 rounded-md object-cover" />
                      ) : (
                        <Icon name={f.kind === "video" ? "chat" : "file"} size={15} />
                      )}
                      <span className="truncate">{f.kind === "video" ? `Video · ${f.duration}s` : f.name}</span>
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))} className="text-muted hover:text-red-600">
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {preparing && <p className="text-xs text-muted">Preparing files…</p>}
              {fileError && <p className="text-xs text-red-600">{fileError}</p>}
            </div>
          )}
          <div className="flex items-center gap-1.5 rounded-full bg-[#f3f7f5] p-1.5 ring-1 ring-green-dark/[0.06] transition focus-within:ring-green/40">
            <input ref={fileRef} type="file" multiple accept={CHAT_ACCEPT} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={files.length >= MAX_ATTACHMENTS}
              aria-label="Attach photos, a video up to 1 minute, or files"
              title="Attach photos, a video up to 1 minute, or files"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-green transition hover:bg-white disabled:opacity-40"
            >
              <Icon name="paperclip" size={17} />
            </button>
            <label className="sr-only" htmlFor={`chat-input-${room}`}>Message</label>
            <input
              id={`chat-input-${room}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Message ${title}`}
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted/70"
            />
            <button
              type="button"
              onClick={() => setMustSee((v) => !v)}
              aria-pressed={mustSee}
              aria-label="Ask moderators to make this a must-see for everyone"
              title="Ask moderators to make this a must-see for everyone"
              className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition ${mustSee ? "bg-gold text-green-dark" : "text-gold-dark hover:bg-white"}`}
            >
              <Icon name="star" size={17} />
            </button>
            <button
              type="submit"
              disabled={(!text.trim() && !files.length) || preparing}
              aria-label="Send"
              className="flex h-9 flex-shrink-0 items-center gap-1.5 rounded-full bg-green-dark px-4 text-sm font-semibold text-white transition hover:bg-green disabled:opacity-40"
            >
              <span className="hidden sm:inline">Send</span> <Icon name="arrowRight" size={15} />
            </button>
          </div>
          {mustSee && (
            <p className="mt-2 text-xs text-gold-dark">
              Moderators will review this. If approved, it's pinned and everyone in this chat gets a must-see alert.
            </p>
          )}
        </form>
      )}

      <Modal open={!!reporting} onClose={() => setReporting(null)} title={thanks ? "Report sent" : "Report this message"}>
        {thanks ? (
          <div>
            <p className="text-sm text-charcoal">Thank you. A moderator will review the message.</p>
            <button onClick={() => setReporting(null)} className="btn-primary mt-5 w-full">Close</button>
          </div>
        ) : (
          <form onSubmit={sendReport} className="space-y-4">
            <p className="rounded-xl bg-cream p-3 text-sm text-charcoal">&ldquo;{reporting?.text || "Attachment"}&rdquo;</p>
            <Field label="What is wrong?">
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REPORT_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            {reason === "Other" && (
              <Field label="Please say what's wrong">
                <Input value={reasonOther} onChange={(e) => setReasonOther(e.target.value)} />
              </Field>
            )}
            <button type="submit" disabled={reason === "Other" && !reasonOther.trim()} className="btn-primary w-full disabled:opacity-50">Send report</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
