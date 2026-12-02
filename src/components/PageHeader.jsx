import Icon from "./Icon";
import { PHOTOS } from "../data/photos";

// Dark green banner at the top of each member page, matching the dashboard.
export default function PageHeader({ icon, eyebrow, title, sub, action, actions, children, photo }) {
  const pic = photo && PHOTOS[photo];
  return (
    <div className="night rounded-[1.6rem] px-5 py-6 text-white sm:px-8 sm:py-8">
      {pic && (
        <>
          <img src={pic.src} alt="" style={{ objectPosition: pic.pos }} className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06301f] via-[#06301f]/80 to-[#06301f]/20" aria-hidden="true" />
        </>
      )}
      <div
        className="glow-ring pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-50 sm:opacity-80"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          {icon && (
            <span className="hidden h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-white/10 text-gold ring-1 ring-white/15 sm:flex">
              <Icon name={icon} size={22} />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">{eyebrow}</span>}
            <h1 className="mt-1 text-[1.75rem] leading-tight sm:text-[2.1rem]">{title}</h1>
            {sub && <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/70">{sub}</p>}
          </div>
        </div>
        {(action || actions) && (
          <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
            {actions}
            {action && (
              <button onClick={action.onClick} className="btn-gold flex-shrink-0">
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}
