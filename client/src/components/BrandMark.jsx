export default function BrandMark({ size = 34 }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-label="Scan & Go logo"
    >
      <defs>
        <linearGradient id="sg-ice" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E7EA0" />
          <stop offset="100%" stopColor="#104E6F" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="9" fill="url(#sg-ice)" />
      <rect x="1" y="1" width="34" height="34" rx="8" stroke="#A9E4F7" strokeOpacity="0.45" strokeWidth="1" />
      <path
        d="M7.5 11V8A1.5 1.5 0 0 1 9 6.5h3M24 6.5h3A1.5 1.5 0 0 1 28.5 8v3M28.5 25v3a1.5 1.5 0 0 1-1.5 1.5h-3M12 29.5H9A1.5 1.5 0 0 1 7.5 28v-3"
        stroke="#A9E4F7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        fill="#FFFFFF"
        d="M10.5 11h2v14h-2zm3.5 0h1.2v14H14zm2.8 0h2.8v14h-2.8zm4.4 0h1.2v14h-1.2zm2.8 0h1.5v14H24z"
      />
      <line x1="8" y1="18" x2="28" y2="18" stroke="#4DB6D6" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
