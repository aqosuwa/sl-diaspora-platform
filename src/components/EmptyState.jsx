export default function EmptyState({ title, body, action }) {
  return (
    <div className="rounded-[1.4rem] bg-white px-6 py-12 text-center ring-1 ring-green-dark/[0.04]">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-green" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <path d="M8.5 12h7M12 8.5v7" />
        </svg>
      </span>
      <p className="mt-4 font-serif text-lg font-semibold text-charcoal">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
