interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** The app mark: accent tile with a check and a small amber dot. */
export function LogoMark({ size = 28, className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 52 52"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        className="logo-tile"
        x="2"
        y="2"
        width="48"
        height="48"
        rx="15"
        fill="#4C63D2"
      />
      <path
        d="M15 27l7 7 15-16"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="39" cy="13" r="4" fill="#F2B45A" />
    </svg>
  );
}

/** Logo mark plus the lowercase wordmark. */
export default function Logo({ size = 28, className }: LogoMarkProps) {
  return (
    <span className={`logo${className ? ` ${className}` : ""}`}>
      <LogoMark size={size} />
      <span className="logo-wordmark">spacetodo</span>
    </span>
  );
}
