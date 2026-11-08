export function HeraldicShield({
  kind,
}: {
  kind: "lion" | "tower";
}) {
  return (
    <svg
      className="heraldic-shield"
      viewBox="0 0 48 56"
      aria-hidden="true"
    >
      <path
        className="heraldic-shield-fill"
        d="M24 2C16 2 8 4 6 6v18c0 14 8 24 18 28 10-4 18-14 18-28V6C40 4 32 2 24 2z"
      />
      <path
        className="heraldic-shield-stroke"
        d="M24 2C16 2 8 4 6 6v18c0 14 8 24 18 28 10-4 18-14 18-28V6C40 4 32 2 24 2z"
        fill="none"
      />
      {kind === "lion" ? (
        <path
          className="heraldic-charge"
          d="M20 18c2-3 6-4 8-2 1 2 0 4-2 5 4 1 8 5 8 10 0 3-2 5-5 6v3h-8v-3c-4-1-7-4-7-8 0-4 2-7 6-9-1-1-1-2 0-2zm-1 20h10l2 6H17z"
        />
      ) : (
        <path
          className="heraldic-charge"
          d="M15 18h4v-4h3v4h4v-4h3v4h4v5h-3v14h-16V23h-3zm8 9h5v10h-5z"
        />
      )}
    </svg>
  );
}

export function CornerFlourish({
  className,
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        d="M6 30c0-12 8-20 22-22M10 38c2-10 10-18 24-20M18 42c2-8 8-14 18-16"
      />
      <circle cx="28" cy="10" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function DiamondMark() {
  return (
    <svg className="parchment-diamond" viewBox="0 0 18 18" aria-hidden="true">
      <rect
        x="9"
        y="1.5"
        width="11"
        height="11"
        transform="rotate(45 9 9)"
        fill="#f3ead8"
        stroke="#b8893d"
        strokeWidth="1.2"
      />
    </svg>
  );
}
