export default function EmptyState({ title, description, actionText, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-10 rounded-xl border border-dashed border-border text-muted-foreground w-full">
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm mb-6 max-w-sm">{description}</p>
      {actionText && onAction && (
        <button type="button" onClick={onAction} className="btn-primary">{actionText}</button>
      )}
    </div>
  );
}
