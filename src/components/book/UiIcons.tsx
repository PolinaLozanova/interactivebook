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

export function BookIcon() {
  return (
    <Icon>
      <path d="M4.5 5.5h6.2A3.3 3.3 0 0 1 14 8.8V19H7.2A2.7 2.7 0 0 0 4.5 16.3Z" {...stroke} />
      <path d="M19.5 5.5h-6.2A3.3 3.3 0 0 0 10 8.8V19h6.8a2.7 2.7 0 0 0 2.7-2.7Z" {...stroke} />
    </Icon>
  );
}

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

export function SpeakerIcon({ on = false }: { on?: boolean }) {
  return (
    <Icon>
      <path d="M4.5 9.5v5h3.2L13 18.2V5.8L7.7 9.5H4.5Z" {...stroke} />
      {on ? (
        <path d="M16 9.2a3.2 3.2 0 0 1 0 5.6M17.8 7a6 6 0 0 1 0 10" {...stroke} />
      ) : (
        <path d="M5.8 17.4 18.4 6.4" {...stroke} />
      )}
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

export function CaretIcon() {
  return (
    <Icon className="ui-icon menu-caret">
      <path d="M7.2 10.2 12 14.6l4.8-4.4" {...stroke} />
    </Icon>
  );
}
