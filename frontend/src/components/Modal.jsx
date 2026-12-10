import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Dialog (centered) or drawer (right edge) with Escape, focus trap and focus restore.
export default function Modal({ title, subtitle, onClose, drawer = false, wide = false, children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement;
    const panel = panelRef.current;
    panel.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e) {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab") return;
      const items = panel.querySelectorAll(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[60] bg-foreground/40 flex ${drawer ? "justify-end" : "items-center justify-center p-3 sm:p-6"}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-card border-border flex flex-col shadow-xl outline-none ${
          drawer ? "w-full max-w-md h-full border-l" : `w-full ${wide ? "max-w-3xl" : "max-w-xl"} max-h-[92dvh] rounded-xl border`
        }`}
      >
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-border">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-semibold break-words">{title}</h2>
            {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-button -mr-2 -mt-2 shrink-0">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
