// Mark: rising building blocks on a ground line, in champagne gold
export default function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="drop-shadow-[0_4px_10px_rgba(217,175,53,0.28)]">
      <defs>
        <linearGradient id="erp-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F8E7A6" />
          <stop offset="0.52" stopColor="#DFB63F" />
          <stop offset="1" stopColor="#B88714" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#erp-gold)" />
      <rect x="1.25" y="1.25" width="37.5" height="37.5" rx="9.75" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <path d="M9 30V19h6v11zM17 30V10h6v20zM25 30V22h6v8z" fill="#071730" />
      <rect x="8" y="31.5" width="24" height="1.9" rx=".95" fill="#071730" />
    </svg>
  );
}
