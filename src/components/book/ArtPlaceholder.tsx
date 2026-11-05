import { UI } from "@/content/ui";

export function ArtPlaceholder({ alt }: { alt: string }) {
  return (
    <figure className="book-art">
      <div className="book-art-frame" role="img" aria-label={alt}>
        <svg className="book-art-gate" viewBox="0 0 120 140" aria-hidden="true">
          <path
            d="M18 132 V58 C18 22 102 22 102 58 V132"
            fill="none"
            stroke="#3a2a18"
            strokeWidth="5"
          />
          <path d="M18 70 H102" stroke="#3a2a18" strokeWidth="3" />
          <circle cx="86" cy="88" r="3.5" fill="#3a2a18" />
          <path d="M8 20 l8 18 M28 8 l4 16 M58 4 l2 14 M90 10 l-4 16 M112 22 l-8 14" stroke="#3a2a18" strokeWidth="2" />
        </svg>
      </div>
      <figcaption className="book-caption">{UI.artPending}</figcaption>
    </figure>
  );
}
