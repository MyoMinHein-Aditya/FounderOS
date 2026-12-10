export default function StartupSelect({ startups, value, onChange }) {
  if (!startups.length) return null;
  return (
    <select
      aria-label="Startup"
      className="minimal-input w-full sm:w-auto sm:max-w-64 cursor-pointer"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {startups.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}
