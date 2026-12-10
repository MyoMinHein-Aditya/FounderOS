export default function Pagination({ currentPage, totalPages, hasNext, onPageChange }) {
  const next = hasNext ?? currentPage < totalPages;
  if (currentPage <= 1 && !next) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-8">
      <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1} className="btn-secondary text-xs">
        Previous
      </button>
      <span className="text-xs font-semibold text-muted-foreground">
        Page {currentPage}{totalPages ? ` of ${totalPages}` : ""}
      </span>
      <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={!next} className="btn-secondary text-xs">
        Next
      </button>
    </nav>
  );
}
