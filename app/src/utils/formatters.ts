import { formatDistanceToNow, format } from "date-fns";

export function formatUSD(value: number, decimals = 2): string {
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(decimals)}%`;
}

export function formatDate(date: Date): string {
  return format(date, "dd MMM yyyy");
}

export function formatDateShort(date: Date): string {
  return format(date, "dd MMM");
}

export function formatExpiry(date: Date): string {
  return format(date, "MMM dd, yyyy");
}

export function formatTimeToExpiry(date: Date): string {
  return formatDistanceToNow(date, { addSuffix: true });
}

export function formatAddress(address: string): string {
  if (!address) return "";
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

export function formatGreek(value: number, decimals = 4): string {
  return value.toFixed(decimals);
}

export function formatIV(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatVolume(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toString();
}

export function pnlColor(value: number): string {
  if (value > 0) return "text-green-400";
  if (value < 0) return "text-red-400";
  return "text-gray-400";
}

export function pnlPrefix(value: number): string {
  return value >= 0 ? "+" : "";
}
