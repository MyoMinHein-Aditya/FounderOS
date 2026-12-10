const typeStyles = {
  success: "border-l-accent",
  error: "border-l-destructive",
  warning: "border-l-accent-strong",
  info: "border-l-foreground"
};

export default function Toast({ message, type, onClose }) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`minimal-card border-l-4 p-3 pl-4 flex items-center justify-between gap-3 pointer-events-auto w-full max-w-sm shadow-lg ${typeStyles[type] || typeStyles.info}`}
    >
      <span className="text-sm font-semibold break-words min-w-0">{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss message" className="icon-button shrink-0 text-xs">
        ✕
      </button>
    </div>
  );
}
