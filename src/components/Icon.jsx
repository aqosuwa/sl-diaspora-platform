// A small hand-picked line-icon set so the app has one coherent icon
// language instead of emoji. Stroke-based, inherits color via currentColor.

const PATHS = {
  passport: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <circle cx="12" cy="10" r="2.6" />
      <path d="M9.4 15.5c.6-1.4 1.6-2 2.6-2s2 .6 2.6 2" />
      <path d="M8.5 6.5h7" />
    </>
  ),
  shieldCheck: (
    <>
      <path d="M12 3.5 5 6v6c0 4.2 3 7 7 8.5 4-1.5 7-4.3 7-8.5V6l-7-2.5Z" />
      <path d="M9 12.2l2 2 4-4.2" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="8" width="17" height="11" rx="1.8" />
      <path d="M8.5 8V6.2A1.8 1.8 0 0 1 10.3 4.4h3.4A1.8 1.8 0 0 1 15.5 6.2V8" />
      <path d="M3.5 13h17" />
    </>
  ),
  storefront: (
    <>
      <path d="M4 10 5.3 4.5h13.4L20 10" />
      <path d="M4 10v9.2h16V10" />
      <path d="M4 10c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s1-1.3 1-3" />
      <path d="M9.5 19.2V14h5v5.2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="1.8" />
      <path d="M8 3.5v4M16 3.5v4M4 10h16" />
      <path d="M8.5 14h1.2M12.4 14h1.2M16.3 14h0" />
    </>
  ),
  leaf: (
    <>
      <path d="M6 18c-2.2-5.4.6-11 8.3-13 2.7 6.9 1 12-4.3 14.3" />
      <path d="M6.3 17.7c1.8-3.6 4.7-6 8.2-7.6" />
    </>
  ),
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="1.8" />
      <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
    </>
  ),
  shield: (
    <path d="M12 3.5 5 6v6c0 4.2 3 7 7 8.5 4-1.5 7-4.3 7-8.5V6l-7-2.5Z" />
  ),
  home: <path d="M4 11l8-7 8 7M6 10v10h12V10" />,
  alert: (
    <>
      <path d="M12 4.5 3.5 19h17L12 4.5Z" />
      <path d="M12 10v4M12 16.6v.4" />
    </>
  ),
  medical: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </>
  ),
  car: (
    <>
      <path d="M5 16.5V12l1.8-4.2A2 2 0 0 1 8.6 6.5h6.8a2 2 0 0 1 1.8 1.3L19 12v4.5" />
      <path d="M4 12h16v4.5H4z" />
      <circle cx="7.5" cy="14.3" r=".9" />
      <circle cx="16.5" cy="14.3" r=".9" />
      <path d="M6.5 16.5v1.5M17.5 16.5v1.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" />
      <circle cx="12" cy="12.5" r="3.3" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c.4-3.4 3-5.2 6-5.2s5.6 1.8 6 5.2" />
      <path d="M16 5.2a3 3 0 010 5.6M18 14.8c1.8.6 3 2.2 3.2 5" />
    </>
  ),
  idcard: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="8.5" cy="11" r="2" />
      <path d="M5.8 16c.5-1.3 1.600-1.900 2.700-1.900s2.200.6 2.700 1.900M14 9.500h4M14 13h4" />
    </>
  ),
  chat: <path d="M4 5h16v11H9l-5 4V5z" />,
  flag: <path d="M6 21V4M6 5h12l-2 4 2 4H6" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />,
  megaphone: <path d="M4 10v4h3l8 4V6L7 10H4zM18 9a4 4 0 010 6" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9M16 7l3 3M14 9l2 2" />
    </>
  ),
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  check: <path d="M5 12.500l4.500 4.500L19 7" />,
  arrowRight: <path d="M4 12h16M14 6l6 6-6 6" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  logout: <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />,
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.6-3.6 3.400-5.5 7-5.5s6.4 1.9 7 5.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.500 3.500 5.300 3.500 8.500s-1.100 6-3.500 8.500c-2.400-2.500-3.500-5.300-3.500-8.500s1.100-6 3.500-8.500z" />
    </>
  ),
  paperclip: <path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.4-8.4a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />,
  file: (
    <>
      <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5l-5-5Z" />
      <path d="M14 3.5v5h5M9 13h6M9 16.5h4" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-5-5" />
    </>
  ),
};

export default function Icon({ name, size = 22, strokeWidth = 1.6, className = "" }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}
