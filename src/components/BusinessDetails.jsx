import { useState } from "react";
import Modal from "./Modal";
import Icon from "./Icon";
import ReportButton from "./ReportButton";
import { businessPhotoUrl, businessLocation, mapEmbedUrl, directionsUrl } from "../lib/businessPhotos";

export const categoryOf = (b) => (b.category === "Other" && b.categoryOther ? b.categoryOther : b.category);

// The first photo, used on directory cards.
export function BusinessCover({ business, className = "h-40" }) {
  const url = businessPhotoUrl(business.photos?.[0]);
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-green-50 to-[#f3f7f5] text-green/40 ${className}`}>
        <Icon name="storefront" size={34} />
      </div>
    );
  }
  return <img src={url} alt="" loading="lazy" className={`w-full object-cover ${className}`} />;
}

// Full business page: gallery, details, map and directions.
export default function BusinessDetails({ business: b, onClose }) {
  const [big, setBig] = useState(null);
  const photos = (b.photos || []).map(businessPhotoUrl).filter(Boolean);
  const website = b.website && (/^https?:\/\//i.test(b.website) ? b.website : `https://${b.website}`);
  return (
    <Modal open onClose={onClose} title={b.name} wide>
      <p className="-mt-2 text-sm text-muted">{categoryOf(b)} · {b.city}</p>

      {photos.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setBig(url)}
              className={`overflow-hidden rounded-xl bg-cream ${i === 0 ? "col-span-3 h-48 sm:col-span-2 sm:row-span-2 sm:h-full" : "h-24"}`}
              aria-label={`Open photo ${i + 1}`}
            >
              <img src={url} alt="" className="h-full w-full object-cover transition hover:scale-105" />
            </button>
          ))}
        </div>
      )}

      {b.description && <p className="mt-4 text-sm leading-relaxed text-charcoal">{b.description}</p>}

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {b.phone && (
          <a href={`tel:${b.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 font-semibold text-green hover:bg-green-50">
            {b.phone}
          </a>
        )}
        {website && (
          <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 font-semibold text-green hover:bg-green-50">
            <Icon name="globe" size={12} /> Website
          </a>
        )}
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl ring-1 ring-green-dark/10">
        <iframe title={`Map showing ${b.name}`} src={mapEmbedUrl(b)} className="h-56 w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        <div className="flex flex-wrap items-center gap-3 bg-white px-4 py-3">
          <span className="min-w-0 flex-1 text-sm text-charcoal">{businessLocation(b).replace(/, UK$/, "")}</span>
          <a href={directionsUrl(b)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-green-dark px-4 py-2 text-xs font-semibold text-white hover:bg-green">
            <Icon name="arrowRight" size={13} /> Get directions
          </a>
        </div>
      </div>
      {!b.address && !b.postcode && <p className="mt-2 text-xs text-muted">Exact address not given: the map shows the area.</p>}

      <div className="mt-4"><ReportButton kind="business" targetId={b.id} /></div>

      {big && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" onClick={() => setBig(null)}>
          <img src={big} alt="" className="max-h-[85vh] max-w-full rounded-xl" />
          <button type="button" onClick={() => setBig(null)} aria-label="Close photo" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-charcoal">✕</button>
        </div>
      )}
    </Modal>
  );
}
