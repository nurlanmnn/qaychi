export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#b4532a" />
        <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="10" cy="22" r="3.5" />
          <circle cx="22" cy="22" r="3.5" />
          <path d="M12.5 19.5 23 7M19.5 19.5 9 7" />
        </g>
      </svg>
      <span className="text-lg">Qaychi</span>
    </span>
  );
}
