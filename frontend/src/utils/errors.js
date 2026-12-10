// Turns an axios/FastAPI error into a sentence a person can act on.
export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (!err?.response) {
    return err?.request ? "Cannot reach the server. Check your connection and try again." : fallback;
  }
  const { status, data } = err.response;
  const detail = data?.detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((d) => {
      const field = (d.loc || []).filter((p) => p !== "body" && p !== "query").join(".");
      return field ? `${field}: ${d.msg}` : d.msg;
    });
    if (parts.length) return parts.join("; ");
  }
  if (typeof detail === "string" && detail) return detail;
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  return fallback;
}
