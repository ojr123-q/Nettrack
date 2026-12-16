/** The Nettrack logo: the icon (same drawing as src/app/icon.svg) plus the name. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="nt-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#nt-g)" />
      <path d="M23 14h18a10 10 0 0 1 10 10v9a10 10 0 0 1-10 10H29l-9 7.5V42.6A10 10 0 0 1 13 33v-9a10 10 0 0 1 10-10z" fill="#fff" />
      <path d="M23.5 29l6 6 11-11.5" fill="none" stroke="#6d28d9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight text-[#1f1147] ${className}`}>
      <LogoMark size={size} />
      <span>Net<span className="text-brand-700">track</span></span>
    </span>
  );
}
