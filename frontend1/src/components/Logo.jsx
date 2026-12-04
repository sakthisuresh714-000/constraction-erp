// Mark: rising building blocks on a ground line, in champagne gold
export default function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="erp-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F4DC8A" />
          <stop offset="1" stopColor="#C9971A" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#erp-gold)" />
      <path d="M9 30V19h6v11zM17 30V10h6v20zM25 30V22h6v8z" fill="#0A2142" />
      <rect x="8" y="31.5" width="24" height="1.8" rx=".9" fill="#0A2142" />
    </svg>
  );
}
