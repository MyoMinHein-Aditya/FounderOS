export default function PageHeader({ title, description, children }) {
  return (
    <header className="mb-8 pb-6 border-b border-border flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mb-2 break-words">{title}</h1>
        {description && <p className="text-muted-foreground text-sm md:text-base">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
