import { useRef, useState } from "react";
import Modal from "./Modal";
import Icon from "./Icon";
import { FLYER_ACCEPT, prepareFlyer, flyerUrl, isPdfFlyer } from "../lib/flyer";

// Opens a flyer in a new tab. Flyers kept in the page (offline mode) are turned
// into a temporary link first, because browsers block opening those directly.
async function openFlyer(url) {
  if (!url.startsWith("data:")) {
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (!w) window.location.href = url;
    return;
  }
  const w = window.open("", "_blank");
  const blobUrl = URL.createObjectURL(await (await fetch(url)).blob());
  if (w) w.location.href = blobUrl;
  else window.location.href = blobUrl;
}

// A small flyer preview. Tapping it shows the flyer full size (PDFs open in a new tab).
export function FlyerThumb({ flyer, title, className = "h-28 w-20" }) {
  const [open, setOpen] = useState(false);
  const url = flyerUrl(flyer);
  if (!url) return null;
  const pdf = isPdfFlyer(flyer);
  return (
    <>
      <button
        type="button"
        onClick={() => (pdf ? openFlyer(url) : setOpen(true))}
        className={`group relative flex-shrink-0 overflow-hidden rounded-xl bg-cream ring-1 ring-green-dark/10 transition hover:ring-green/40 ${className}`}
        aria-label={`View the flyer for ${title}`}
      >
        {pdf ? (
          <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-green">
            <Icon name="file" size={22} />
            <span className="text-[10px] font-semibold uppercase tracking-wide">PDF flyer</span>
          </span>
        ) : (
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        )}
      </button>
      {!pdf && (
        <Modal open={open} onClose={() => setOpen(false)} title={title} wide>
          <img src={url} alt={`Flyer for ${title}`} className="mx-auto max-h-[70vh] w-auto rounded-xl" />
          <button type="button" onClick={() => openFlyer(url)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-green hover:underline">
            Open full size <Icon name="arrowRight" size={13} />
          </button>
        </Modal>
      )}
    </>
  );
}

// "View flyer" link for event cards.
export function FlyerLink({ flyer, title }) {
  const [open, setOpen] = useState(false);
  const url = flyerUrl(flyer);
  if (!url) return null;
  const pdf = isPdfFlyer(flyer);
  return (
    <>
      <button
        type="button"
        onClick={() => (pdf ? openFlyer(url) : setOpen(true))}
        className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green transition hover:bg-green hover:text-white"
      >
        <Icon name="file" size={12} /> View flyer
      </button>
      {!pdf && (
        <Modal open={open} onClose={() => setOpen(false)} title={title} wide>
          <img src={url} alt={`Flyer for ${title}`} className="mx-auto max-h-[70vh] w-auto rounded-xl" />
        </Modal>
      )}
    </>
  );
}

// File picker used by staff. `value` is a prepared flyer or a saved one.
export function FlyerPicker({ value, onChange, busy = false, compact = false }) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setReading(true);
    try {
      await onChange(await prepareFlyer(file));
    } catch (err) {
      setError(err.message || "That flyer couldn't be added. Please try again.");
    } finally {
      setReading(false);
    }
  }

  const working = busy || reading;
  const label = working ? "Saving…" : value ? "Change flyer" : compact ? "Add flyer" : "Choose a flyer";
  return (
    <div>
      <input ref={input} type="file" accept={FLYER_ACCEPT} className="hidden" onChange={pick} />
      <div className="flex flex-wrap items-center gap-3">
        {value && !compact && <FlyerThumb flyer={value} title="Flyer" className="h-20 w-14" />}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={working}
          className={
            compact
              ? "text-xs font-medium text-green hover:underline disabled:opacity-60"
              : "inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-green-dark ring-1 ring-green-dark/15 transition hover:bg-green-50 disabled:opacity-60"
          }
        >
          {!compact && <Icon name="paperclip" size={13} />} {label}
        </button>
        {value && !working && (
          <button type="button" onClick={() => onChange(null)} className="text-xs font-medium text-muted hover:text-red-700 hover:underline">
            Remove flyer
          </button>
        )}
        {!value && !compact && <span className="text-xs text-muted">Optional. JPG, PNG, WebP or PDF.</span>}
      </div>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
