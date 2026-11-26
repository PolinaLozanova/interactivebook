import { UI } from "@/content/ui";

export function DialogCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="modal-close" aria-label={UI.close} onClick={onClose}>
      <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false" fill="currentColor">
        <path d="M5.2 5.7c.4-.7 1-.8 1.7-.3 5.1 3.6 10.8 10.9 15.9 16.2.8.9.6 1.6-.1 1.9-.4.2-1-.1-1.5-.5C16 18.6 9.7 11.3 5.6 7.2c-.5-.5-.7-1-.4-1.5Z" />
        <path d="M22.9 5.3c.9-.6 1.5.2 1 1.1-3.7 5.3-11.1 12.8-16.8 17-.8.6-1.9.1-1.6-.8.1-.4.6-.8 1-1.2C12.4 16 17.3 10 22.9 5.3Z" />
      </svg>
    </button>
  );
}
