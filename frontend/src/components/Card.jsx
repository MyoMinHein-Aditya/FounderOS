export default function Card({ title, value, subtext }) {
  return (
    <div className="minimal-card p-5 sm:p-6">
      <p className="eyebrow mb-3">{title}</p>
      <p className="text-3xl font-semibold font-heading break-words">{value}</p>
      {subtext && <p className="text-xs text-muted-foreground mt-2">{subtext}</p>}
    </div>
  );
}
