// Plain-language helpers for the activity log: which device/browser an action came from, and what changed.
import { format } from "date-fns";
import { formatCurrency } from "@/lib/utils";

export type DeviceInfo = { kind: "mobile" | "tablet" | "desktop"; os: string; browser: string; model: string | null };

/** "Mozilla/5.0 (Linux; Android 13; SM-A515F) ... Chrome/120" -> mobile, Android, Chrome, SM-A515F. */
export function parseDevice(ua?: string | null): DeviceInfo | null {
  if (!ua) return null;
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone/i.test(ua)
      ? "iPhone"
      : /iPad/i.test(ua)
        ? "iPad"
        : /Windows/i.test(ua)
          ? "Windows"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Macintosh|Mac OS X/i.test(ua)
              ? "Mac"
              : /Linux/i.test(ua)
                ? "Linux"
                : "Other";
  const browser = /Edg(A|iOS)?\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS/.test(ua)
          ? "Firefox"
          : /CriOS|Chrome\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : /python|curl|okhttp|PostmanRuntime|axios/i.test(ua)
                ? "Script / app"
                : "Browser";
  const kind: DeviceInfo["kind"] =
    /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))
      ? "tablet"
      : /Mobi|iPhone|Android/i.test(ua)
        ? "mobile"
        : "desktop";
  // Newer Chrome hides the phone model ("Android 10; K"); show it only when the browser gives it.
  const model = ua.match(/Android [\d.]+; ([^;)]+)\)/)?.[1]?.trim() ?? null;
  return { kind, os, browser, model: model && model !== "K" && !/^wv$/.test(model) ? model.replace(/ Build\/.*/, "") : null };
}

export function deviceLabel(device: DeviceInfo | null) {
  if (!device) return null;
  const kind = device.kind === "mobile" ? "Mobile" : device.kind === "tablet" ? "Tablet" : "Computer";
  return `${kind} · ${device.os}${device.model ? ` (${device.model})` : ""} · ${device.browser}`;
}

const SKIP = new Set(["id", "createdAt", "updatedAt", "createdById", "mode", "entryDate", "approvedAt", "postedAt"]);

const LABELS: Record<string, string> = {
  saleNumber: "Bill",
  purchaseNumber: "Purchase",
  paymentNumber: "Ref",
  journalNumber: "Ref",
  expenseNumber: "Expense",
  name: "Name",
  personName: "Name",
  companyName: "Company",
  amount: "Amount",
  totalAmount: "Total",
  totalCost: "Total",
  weightKg: "Weight",
  ratePerKg: "Rate",
  receivedAmount: "Received",
  paidAmount: "Paid",
  phones: "Phone",
  city: "City",
  area: "Area",
  type: "Type",
  notes: "Note",
  creditLimit: "Credit limit",
  openingBalance: "Opening balance",
  isActive: "Active",
  isArchived: "Deleted",
  date: "Date",
  saleDate: "Date",
  purchaseDate: "Date",
  paymentMethod: "Paid by",
  role: "Role",
  email: "Email"
};

const MONEY = new Set(["amount", "totalAmount", "totalCost", "receivedAmount", "paidAmount", "creditLimit", "openingBalance", "ratePerKg"]);

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }
  return typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function labelOf(key: string) {
  return LABELS[key] ?? key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
}

export function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  if (MONEY.has(key) && Number.isFinite(Number(value))) return formatCurrency(Number(value));
  if (key === "weightKg" && Number.isFinite(Number(value))) return `${Number(value)} kg`;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return format(d, "dd MMM yyyy");
  }
  return String(value);
}

export type Change = { key: string; label: string; from: string; to: string };

/** Fields that differ between the old and new value, ids and timestamps left out. */
export function changesOf(log: { oldValue?: unknown; newValue?: unknown }): Change[] {
  const before = asObject(log.oldValue);
  const after = asObject(log.newValue);
  if (!before || !after) return [];
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return keys
    .filter(k => !SKIP.has(k) && !/Id$/.test(k))
    .filter(k => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .map(k => ({ key: k, label: labelOf(k), from: formatValue(k, before[k]), to: formatValue(k, after[k]) }))
    .filter(c => c.from !== c.to);
}

const NUMBER_KEYS = ["saleNumber", "purchaseNumber", "paymentNumber", "journalNumber", "expenseNumber"];
const NAME_KEYS = ["name", "personName", "companyName"];
const AMOUNT_KEYS = ["totalAmount", "totalCost", "amount"];

/** One line for the Details column, e.g. "INV-2026-00004 · Rs 16,000 · 40 kg" or "Rate: Rs 400 → Rs 420". */
export function describeLog(log: { action: string; entity: string; oldValue?: unknown; newValue?: unknown }, entityLabel: string) {
  if (log.entity === "Session") return log.action === "LOGOUT" ? "Signed out" : "Signed in";
  if (log.action === "UPDATE") {
    const changes = changesOf(log);
    if (changes.length > 0) {
      const shown = changes.slice(0, 2).map(c => `${c.label}: ${c.from} → ${c.to}`);
      return shown.join(" · ") + (changes.length > 2 ? ` · +${changes.length - 2} more` : "");
    }
  }
  const value = asObject(log.newValue) ?? asObject(log.oldValue);
  const parts: string[] = [];
  if (value) {
    const number = NUMBER_KEYS.find(k => value[k]);
    if (number) parts.push(String(value[number]));
    const name = NAME_KEYS.find(k => value[k]);
    if (name) parts.push(String(value[name]));
    const amount = AMOUNT_KEYS.find(k => value[k] !== undefined && value[k] !== null && value[k] !== "");
    if (amount) parts.push(formatValue("amount", value[amount]));
    if (value.weightKg) parts.push(formatValue("weightKg", value.weightKg));
  }
  const prefix = log.action === "ARCHIVE" ? "Deleted" : log.action === "RESTORE" ? "Restored" : log.action === "UPDATE" ? "Saved" : "New";
  return parts.length ? `${prefix}: ${parts.join(" · ")}` : `${prefix} ${entityLabel.toLowerCase()}`;
}
