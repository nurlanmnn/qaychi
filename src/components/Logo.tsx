export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-black tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="11" fill="#6a4ce0" />
        <g fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
          <circle cx="10.5" cy="21.5" r="3.4" />
          <circle cx="21.5" cy="21.5" r="3.4" />
          <path d="M12.8 19 22.5 7.5M19.2 19 9.5 7.5" />
        </g>
      </svg>
      <span className="text-xl">Qaychi</span>
    </span>
  );
}
