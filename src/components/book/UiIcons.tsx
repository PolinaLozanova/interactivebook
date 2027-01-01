import type { ReactNode } from "react";

type IconProps = { className?: string };

function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg className={className ?? "ui-icon"} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function JournalIcon() {
  return (
    <Icon>
      <path d="M7 4.5h10.2a1.3 1.3 0 0 1 1.3 1.3V19a1 1 0 0 1-1 1H7" {...stroke} />
      <path d="M7 4.5v15.5" {...stroke} />
      <path d="M7 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h1" {...stroke} />
      <path d="M11 9h4.5M11 12.5h4.5" {...stroke} />
    </Icon>
  );
}

export function PackIcon() {
  return (
    <Icon>
      <path d="M9 8.2V6.8a3 3 0 0 1 6 0v1.4" {...stroke} />
      <rect x="5" y="8.2" width="14" height="11" rx="2" {...stroke} />
      <path d="M5 13.2h14" {...stroke} />
    </Icon>
  );
}

export function CheckIcon() {
  return (
    <Icon className="ui-icon type-check-icon">
      <path d="M5 12.2 9.2 16.4 19 7.2" {...stroke} />
    </Icon>
  );
}

export function MapIcon() {
  return (
    <Icon>
      <path d="m4.500 6.500 5-2 5 2 5-2v13l-5 2-5-2-5 2ZM9.500 4.500v13M14.500 6.500v13" {...stroke} />
    </Icon>
  );
}

export function GalleryIcon() {
  return (
    <Icon>
      <rect x="4.500" y="5.500" width="15" height="13" rx="1.500" {...stroke} />
      <path d="m4.800 16 4.200-4.300 3.300 3.300 2.400-2.300 4.600 4.300" {...stroke} />
      <circle cx="15" cy="9.300" r="1.200" {...stroke} />
    </Icon>
  );
}

export function CupIcon() {
  return (
    <Icon>
      <path d="M8 4.500h8v5.300a4 4 0 0 1-8 0ZM12 13.800v3.700M8.500 19.500h7M9.800 19.500c0-1.200.9-2 2.200-2s2.200.8 2.200 2" {...stroke} />
      <path d="M8 6.300H5.300c0 2.700 1 4.200 3 4.600M16 6.300h2.700c0 2.700-1 4.200-3 4.600" {...stroke} />
    </Icon>
  );
}

export function RulesIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" {...stroke} />
      <path d="M9.4 9.5a2.65 2.65 0 1 1 3.9 2.35c-.85.45-1.3.95-1.3 1.85v.3M12 16.9v.1" {...stroke} />
    </Icon>
  );
}

export function MenuIcon() {
  return (
    <Icon>
      <path d="M5 7.5h14M5 12h14M5 16.5h14" {...stroke} />
    </Icon>
  );
}

export function ChevronIcon({ left = false }: { left?: boolean }) {
  return (
    <Icon>
      <path d={left ? "M14.5 5.5 8 12l6.5 6.5" : "M9.5 5.5 16 12l-6.5 6.5"} {...stroke} />
    </Icon>
  );
}

