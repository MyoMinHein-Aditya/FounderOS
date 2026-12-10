// Minimal renderer for AI output. Text is rendered as React nodes, never as HTML.
function inline(text) {
  return text.split(/\*\*([^*]+)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-bold">{part}</strong> : part
  );
}

export default function Markdown({ text }) {
  if (!text) return null;
  return (
    <div className="leading-relaxed text-sm break-words">
      {text.split("\n").map((line, i) => {
        const t = line.trim();
        const heading = t.match(/^#{1,3}\s+(.*)/);
        if (heading) return <p key={i} className="font-heading font-semibold text-base mt-4 mb-2">{inline(heading[1])}</p>;
        const bullet = t.match(/^[-*]\s+(.*)/);
        if (bullet) return <ul key={i} className="list-disc pl-5 mb-1"><li>{inline(bullet[1])}</li></ul>;
        const numbered = t.match(/^(\d+)\.\s+(.*)/);
        if (numbered) return <ol key={i} start={Number(numbered[1])} className="list-decimal pl-5 mb-1"><li>{inline(numbered[2])}</li></ol>;
        if (!t) return <div key={i} className="h-2"></div>;
        return <p key={i} className="mb-2">{inline(line)}</p>;
      })}
    </div>
  );
}
