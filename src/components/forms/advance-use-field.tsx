import { Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

export type AdvanceUse = { use: boolean; amount: string };

export const NO_ADVANCE: AdvanceUse = { use: false, amount: "" };

/** The advance amount to send with the sale/purchase (0 when not used). */
export function advanceAmount(value: AdvanceUse): number {
  const amount = value.use ? parseFloat(value.amount || "0") : 0;
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
}

/**
 * "Use advance" on a sale or purchase: settles part of the invoice from money the customer paid earlier (or money paid
 * to the vendor earlier). No cash moves; the invoice just shows as paid. Shown only when the party has an advance, or
 * the invoice being edited already uses one.
 */
export function AdvanceUseField({
  kind,
  documentId,
  originalPartyId,
  partyId,
  partyBalance,
  total,
  paid,
  value,
  onChange
}: {
  kind: "sale" | "purchase";
  /** The saved sale/purchase when editing. */
  documentId?: string | null;
  /** Its customer/vendor as saved. */
  originalPartyId?: string | null;
  partyId?: string | null;
  /** The party's balance as the form shows it: negative = advance. */
  partyBalance: number | null;
  total: number;
  /** Cash received/paid in this form. */
  paid: number;
  value: AdvanceUse;
  onChange: (value: AdvanceUse) => void;
}) {
  const [saved, setSaved] = useState<{ used: number; available: number } | null>(null);
  const editingSameParty = !!documentId && !!partyId && partyId === originalPartyId;

  // Editing: what the invoice already uses and what it could use (its own balance already includes the invoice).
  useEffect(() => {
    setSaved(null);
    if (!documentId) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/advances/${kind}/${documentId}`);
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled) return;
        const used = Number(data.used || 0);
        setSaved({ used, available: Number(data.available || 0) });
        onChange(used > 0 ? { use: true, amount: String(used) } : NO_ADVANCE);
      } catch {
        // The box just stays hidden.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, documentId]);

  const pool = editingSameParty
    ? saved?.available ?? 0
    : partyBalance !== null && partyBalance < 0
      ? -partyBalance
      : 0;
  const unpaid = Math.max(0, Math.round((total - paid) * 100) / 100);
  const max = Math.max(0, Math.min(unpaid, pool));
  const amount = advanceAmount(value);
  const remaining = Math.max(0, unpaid - amount);
  const noun = kind === "sale" ? "sale" : "purchase";

  if (pool < 0.005 && !value.use) return null;

  return (
    <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/20 p-3 space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
        <input
          type="checkbox"
          className="h-4 w-4 accent-blue-600"
          checked={value.use}
          onChange={e =>
            onChange(e.target.checked ? { use: true, amount: max > 0 ? String(Math.round(max * 100) / 100) : "" } : NO_ADVANCE)
          }
        />
        <Wallet className="h-4 w-4 text-blue-600" />
        Use advance
        <span className="text-xs font-normal text-muted-foreground">
          {formatCurrency(pool)} {kind === "sale" ? "paid ahead by this customer" : "paid ahead to this vendor"}
        </span>
      </label>
      {value.use && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <Input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={value.amount}
            onChange={e => onChange({ use: true, amount: e.target.value })}
            className="h-10 bg-background"
            placeholder="0.00"
          />
          <div className="text-sm">
            Remaining on this {noun}: <span className="font-semibold">{formatCurrency(remaining)}</span>
          </div>
          {amount > max + 0.01 && (
            <p className="text-xs text-destructive sm:col-span-2">
              Only {formatCurrency(max)} of advance can be used on this {noun}.
            </p>
          )}
          <p className="text-xs text-muted-foreground sm:col-span-2">
            No cash moves: the advance already in the account settles this {noun}.
          </p>
        </div>
      )}
    </div>
  );
}
