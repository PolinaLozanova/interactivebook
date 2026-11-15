import type { ItemId } from "@/engine/types";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function ItemIcon({ id }: { id: ItemId }) {
  return (
    <svg className="eq-item-icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths(id)}
    </svg>
  );
}

function paths(id: ItemId) {
  switch (id) {
    case "herbal_kit":
      return (
        <>
          <path d="M8 9.2h8l1 10.2H7L8 9.2z" {...stroke} />
          <path d="M9.2 9.2V7.4a2.8 2.8 0 0 1 5.6 0v1.8" {...stroke} />
          <path d="M12 12.2v4.4M9.8 14.4h4.4" {...stroke} />
        </>
      );
    case "antidote":
      return (
        <>
          <path d="M10 3.2h4V6l1.6 2.4v9.2a2 2 0 0 1-2 2h-3.2a2 2 0 0 1-2-2V8.4L10 6V3.2z" {...stroke} />
          <path d="M9.2 13.6h5.6" {...stroke} />
        </>
      );
    case "smoke_vial":
      return (
        <>
          <path d="M10.4 10.2h3.2l.7 8.6h-4.6z" {...stroke} />
          <path d="M11 10.2V8h2v2.2" {...stroke} />
          <path d="M8.2 7.2c.8-1.6 1.6-.8 1.8-2.6" {...stroke} />
          <path d="M13.2 6.4c.7-1.4 1.6-.6 2-2.4" {...stroke} />
        </>
      );
    case "fire_mix":
      return (
        <path
          d="M12 3.2c.6 2.4 3.6 3.4 3.6 7.2a3.6 3.6 0 0 1-7.2 0c0-1.8 1-2.8 1.8-4.4.1 1.2.6 1.8 1.1 2.2-.2-1.6 0-3.2.7-5z"
          {...stroke}
        />
      );
    case "rope_hook":
      return (
        <>
          <path d="M7 19.5c3.6 0 5.2-2 5.2-5.4V6.2" {...stroke} />
          <path d="M12.2 6.2h5.2v3.6" {...stroke} />
        </>
      );
    case "lockpicks":
      return (
        <>
          <path d="M5 18.2 15.2 8" {...stroke} />
          <path d="M13.4 6.2h4.2v3.2" {...stroke} />
          <path d="M8.2 18.6 17.6 10.4" {...stroke} />
          <path d="M16.2 8.8h2.8" {...stroke} />
        </>
      );
    case "leg_trap":
      return (
        <>
          <path d="M4.2 15.2c1.6-5.2 5.2-5.6 7.8-.4" {...stroke} />
          <path d="M19.8 15.2c-1.6-5.2-5.2-5.6-7.8-.4" {...stroke} />
          <path d="M12 15.2v4.6M7.2 12.2l2.2 2.2M16.8 12.2l-2.2 2.2" {...stroke} />
        </>
      );
    case "steel_mirror":
      return (
        <>
          <rect x="6.2" y="3.6" width="11.6" height="16.8" rx="1.6" {...stroke} />
          <path d="M9.2 7.4 11.4 10" {...stroke} />
        </>
      );
    case "trail_food":
      return (
        <>
          <path d="M5 14.2c0-3.2 2.8-5.8 7-5.8s7 2.6 7 5.8v2.6H5z" {...stroke} />
          <path d="M8.2 13.6c.5-1.2 1.6-2 2.8-2" {...stroke} />
        </>
      );
    case "signal_flare":
      return (
        <>
          <path d="M12 3.2v2.6M12 18.2v2.6M3.2 12h2.6M18.2 12h2.6" {...stroke} />
          <path d="M6.2 6.2 8.2 8.2M15.8 15.8l2 2M17.8 6.2 15.8 8.2M8.2 15.8l-2 2" {...stroke} />
          <circle cx="12" cy="12" r="2.1" {...stroke} />
        </>
      );
    default:
      return <circle cx="12" cy="12" r="3" {...stroke} />;
  }
}
