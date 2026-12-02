import Icon from "./Icon";
import { initials } from "../lib/referrals";
import { usePhotoUrl } from "../lib/photo";

const FACE = ["#0a4d36", "#e3b341", "#0f6aa6", "#14a6a0", "#c98a2e", "#7b2d8e"];
const LIGHT = ["#e3b341", "#f1f5f3", "#c98a2e"];
const faceFor = (id) => FACE[[...(id || "x")].reduce((n, c) => n + c.charCodeAt(0), 0) % FACE.length];

// A round profile picture: the person's photo if they've added one, otherwise their initials.
export function Avatar({ id, name, photo, size = 48, className = "", bg: bgOverride, text }) {
  const url = usePhotoUrl(photo);
  const bg = bgOverride || faceFor(id);
  return (
    <span
      className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold ${className}`}
      style={{ width: size, height: size, background: bg, color: LIGHT.includes(bg) ? "#06301f" : "#fff", fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : text ?? initials(name)}
    </span>
  );
}

// A professional's public profile, as members see it when searching.
export default function ProfessionalCard({ pro, proBonoPerYear, onRequest }) {
  const saving = pro.standardFee && pro.platformFee ? Math.round((1 - pro.platformFee / pro.standardFee) * 100) : 0;
  const proBonoLeft = Math.max(0, (pro.proBonoPerYear ?? proBonoPerYear ?? 5) - (pro.proBonoUsed ?? 0));
  return (
    <div className="flex flex-col rounded-[1.4rem] bg-white p-5 ring-1 ring-green-dark/[0.06]">
      <div className="flex items-start gap-3.5">
        <Avatar id={pro.id} name={pro.fullName} photo={pro.photo} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-[15px] font-semibold text-charcoal">{pro.fullName}</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-semibold text-green" title="Checked by the High Commission">
              <Icon name="check" size={10} strokeWidth={2.6} /> Verified
            </span>
          </div>
          <p className="text-[13px] text-charcoal/80">{pro.category}{pro.firm ? ` · ${pro.firm}` : ""}</p>
          <p className="mt-0.5 text-xs text-muted">
            {pro.city}, {pro.country}
            {pro.yearsExperience ? ` · ${pro.yearsExperience} years` : ""}
            {pro.regulator ? ` · ${pro.regulator}` : ""}
          </p>
        </div>
      </div>

      {pro.bio && <p className="mt-3 text-[13px] leading-relaxed text-muted">{pro.bio}</p>}

      {pro.specialisms?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {pro.specialisms.slice(0, 4).map((s) => (
            <span key={s} className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-charcoal/80">{s}</span>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-green-dark/10 pt-4">
        <div>
          {pro.platformFee ? (
            <>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">On Diaspora Connect</p>
              <p className="mt-0.5 flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold tracking-tight text-green-dark">£{pro.platformFee}</span>
                {pro.standardFee > pro.platformFee && (
                  <span className="text-xs text-muted line-through">£{pro.standardFee}</span>
                )}
                {saving > 0 && <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-dark">Save {saving}%</span>}
              </p>
              <p className="text-[11px] text-muted">{pro.feeUnit || "per consultation"}</p>
            </>
          ) : (
            <p className="text-xs text-muted">Price agreed with you</p>
          )}
        </div>
        <div className="text-right">
          {pro.languages?.length > 0 && <p className="text-[11px] text-muted">Speaks {pro.languages.join(", ")}</p>}
          <p className={`mt-0.5 text-[11px] font-semibold ${proBonoLeft > 0 ? "text-green" : "text-muted"}`}>
            {proBonoLeft > 0 ? "Pro bono places available" : "No pro bono places left this year"}
          </p>
          {pro.availability === "limited" && <p className="text-[11px] font-medium text-gold-dark">Limited availability</p>}
        </div>
      </div>

      {onRequest && (
        <button onClick={() => onRequest(pro)} className="btn-secondary mt-4 !w-full !py-2.5 text-[13px]">
          <Icon name="lock" size={14} /> Request confidentially
        </button>
      )}
    </div>
  );
}
