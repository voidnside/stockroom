/** Display helpers shared by server and client components. */

export function formatQuantity(value: { toString(): string } | number): string {
  const n = typeof value === "number" ? value : Number(value.toString());
  if (Number.isNaN(n)) return String(value);
  return n.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function formatSigned(value: { toString(): string } | number): string {
  const n = typeof value === "number" ? value : Number(value.toString());
  if (Number.isNaN(n)) return String(value);
  const formatted = Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 3 });
  return n > 0 ? `+${formatted}` : `-${formatted}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function formatDateTime(value: Date | string): string {
  return dateTimeFormatter.format(new Date(value));
}

export function formatDate(value: Date | string): string {
  return dateFormatter.format(new Date(value));
}

export function timeAgo(value: Date | string): string {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}
