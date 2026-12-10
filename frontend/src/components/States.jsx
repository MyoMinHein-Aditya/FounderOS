import { Link } from "react-router-dom";
import { getErrorMessage } from "../utils/errors";

export function Spinner({ label = "Loading..." }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
      <div className="w-8 h-8 border-2 border-border border-t-accent rounded-full animate-spin" aria-hidden="true"></div>
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorNotice({ error, message, onRetry }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 flex flex-col items-start gap-3">
      <p className="text-sm font-semibold text-destructive">{message || getErrorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn-secondary text-xs" onClick={() => onRetry()}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-10 rounded-xl border border-dashed border-border text-muted-foreground text-sm">
      <p className="font-semibold text-foreground mb-1">{title}</p>
      {children}
    </div>
  );
}

export function NoStartups() {
  return (
    <Empty title="You have no startups yet">
      <p className="mb-4">This page is organised by startup.</p>
      <Link to="/startup" className="btn-primary">Create a startup</Link>
    </Empty>
  );
}
