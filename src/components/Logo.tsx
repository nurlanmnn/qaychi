export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-accent">
      <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="3.6">
          <circle cx="20" cy="49" r="7.5" />
          <circle cx="44" cy="49" r="7.5" />
        </g>
        <g fill="currentColor">
          <path d="M23.2 43.2 40.8 6C43.6 11.5 43 17 40.6 22L27 45.2Z" />
          <path d="M40.8 43.2 23.2 6C20.4 11.5 21 17 23.4 22L37 45.2Z" />
        </g>
      </svg>
      <span className="font-display text-2xl font-medium leading-none text-ink">Qaychi</span>
    </span>
  );
}
