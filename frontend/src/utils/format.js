export const NOT_PROVIDED = "Not provided";

export function hasValue(value) {
  return value !== null && value !== undefined && value !== "";
}

export function text(value) {
  return hasValue(value) ? String(value) : NOT_PROVIDED;
}

export function money(value, symbol = "₹") {
  if (!hasValue(value) || Number.isNaN(Number(value))) return NOT_PROVIDED;
  return `${symbol}${Number(value).toLocaleString()}`;
}

// The API stores UTC timestamps; a value without an offset must not be read as local time.
export function parseServerDate(value) {
  if (!value) return null;
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dateTime(value) {
  const date = parseServerDate(value);
  return date ? date.toLocaleString() : NOT_PROVIDED;
}

// Only http(s) links from user-supplied data are ever rendered as href/src.
export function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
