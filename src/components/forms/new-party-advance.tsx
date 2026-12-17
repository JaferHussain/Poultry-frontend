// "Add advance now" on a new customer or vendor: money paid today before any goods, saved together with the account.
import { Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDateForInput } from "@/lib/date-format";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";

export type NewPartyAdvanceValue = {
  on: boolean;
  amount: string;
  paymentMethod: "CASH" | "BANK" | "ONLINE";
  accountId: string;
  notes: string;
};

export const EMPTY_NEW_PARTY_ADVANCE: NewPartyAdvanceValue = {
  on: false,
  amount: "",
  paymentMethod: "CASH",
  accountId: "",
  notes: ""
};

/** Problem with the advance part of the form, or null when it is fine (or not used). */
export function newPartyAdvanceError(value: NewPartyAdvanceValue): string | null {
  if (!value.on) return null;
  const amount = parseFloat(value.amount || "0");
  if (!Number.isFinite(amount) || amount <= 0) return "Enter the advance amount";
  if (!value.accountId) return value.paymentMethod === "CASH" ? "Choose the cash account for the advance" : "Choose the bank account for the advance";
  if (value.notes.trim().length < 3) return "Write a note for the advance, e.g. Advance for Friday order";
  return null;
}

/** The "advance" part of the create request, or undefined when not used. */
export function newPartyAdvancePayload(value: NewPartyAdvanceValue) {
  if (!value.on) return undefined;
  return {
    amount: Math.round(parseFloat(value.amount) * 100) / 100,
    paymentMethod: value.paymentMethod,
    accountId: value.accountId,
    notes: value.notes.trim(),
    date: formatDateForInput(new Date())
  };
}

type Account = { id: string; code: string; name: string; accountSubType: string; isActive: boolean };

export function NewPartyAdvance({
  partyType,
  value,
  onChange
}: {
  partyType: "customer" | "vendor";
  value: NewPartyAdvanceValue;
  onChange: (value: NewPartyAdvanceValue) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => {
    if (!value.on || accounts.length > 0) return;
    fetch("/api/advances/accounts", { credentials: "include" })
      .then(r => (r.ok ? r.json() : []))
      .then(setAccounts)
      .catch(() => setAccounts([]));
  }, [value.on, accounts.length]);

  const choices = useMemo(
    () => filterSettlementAccounts(accounts as any[], value.paymentMethod, { includeSelectedId: value.accountId }),
    [accounts, value.paymentMethod, value.accountId]
  );

  // One cash account (the usual case): pick it by itself.
  useEffect(() => {
    if (!value.on) return;
    if (value.accountId && !choices.some(a => a.id === value.accountId)) onChange({ ...value, accountId: "" });
    else if (!value.accountId && choices.length === 1) onChange({ ...value, accountId: choices[0].id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choices, value.on]);

  const set = (patch: Partial<NewPartyAdvanceValue>) => onChange({ ...value, ...patch });
  const customer = partyType === "customer";

  return (
    <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/20 p-3 space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
        <input
          type="checkbox"
          className="h-4 w-4 accent-blue-600"
          checked={value.on}
          onChange={e => set({ on: e.target.checked })}
        />
        <Wallet className="h-4 w-4 text-blue-600" />
        Add advance now
        <span className="text-xs font-normal text-muted-foreground">
          {customer ? "Customer pays today, takes goods later" : "You pay the vendor today, goods come later"}
        </span>
      </label>
      {value.on && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Advance amount (PKR) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                value={value.amount}
                onChange={e => set({ amount: e.target.value })}
                placeholder="0.00"
                className="h-10 bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Paid by</Label>
              <Select value={value.paymentMethod} onValueChange={v => set({ paymentMethod: v as NewPartyAdvanceValue["paymentMethod"], accountId: "" })}>
                <SelectTrigger className="h-10 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK">Bank Transfer</SelectItem>
                  <SelectItem value="ONLINE">Online Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">
              {customer ? "Received in" : "Paid from"} {value.paymentMethod === "CASH" ? "(cash account)" : "(bank account)"} *
            </Label>
            <Select value={value.accountId} onValueChange={v => set({ accountId: v })}>
              <SelectTrigger className="h-10 bg-background">
                <SelectValue placeholder="Choose account" />
              </SelectTrigger>
              <SelectContent>
                {choices.map(a => (
                  <SelectItem key={a.id} value={a.id}>
                    {formatAccountLabel(a)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Note * (what is the advance for?)</Label>
            <Textarea
              value={value.notes}
              onChange={e => set({ notes: e.target.value })}
              placeholder={customer ? "e.g. Advance for Friday order" : "e.g. Advance for next load"}
              rows={2}
              className="resize-none bg-background"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Saved together with the {partyType}: their ledger starts with this advance and your {value.paymentMethod === "CASH" ? "cash" : "bank"}{" "}
            {customer ? "goes up" : "goes down"}. Use it later with &ldquo;Use advance&rdquo; on a {customer ? "sale" : "purchase"}.
            {!customer && " Only an admin can pay an advance."}
          </p>
        </div>
      )}
    </div>
  );
}
