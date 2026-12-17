// Saved payment accounts (JazzCash / EasyPaisa / bank with IBAN) of employees, customers and vendors.
// PartyAccountsEditor goes on the profile form; TheirAccountPicker goes on payment forms and turns the chosen
// account into text for the payment's existing field (online reference, "their account" or the note).
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getErrorMessage, getErrorMessageFromResponse } from "@/lib/api-error";
import { cn } from "@/lib/utils";

export type PartyType = "EMPLOYEE" | "CUSTOMER" | "VENDOR";
export type AccountKind = "JAZZCASH" | "EASYPAISA" | "BANK";

export type PartyAccount = {
  id: string;
  kind: AccountKind;
  title: string | null;
  number: string;
  iban: string | null;
  bankName: string | null;
  isDefault: boolean;
  readOnly?: boolean;
};

export type AccountDraft = {
  kind: AccountKind;
  title: string;
  number: string;
  iban: string;
  bankName: string;
  isDefault: boolean;
};

export const KIND_LABEL: Record<AccountKind, string> = { JAZZCASH: "JazzCash", EASYPAISA: "EasyPaisa", BANK: "Bank" };
const BANKS = ["Meezan Bank", "HBL", "UBL", "MCB", "Allied Bank", "Bank Alfalah", "Bank Al Habib", "National Bank", "Askari Bank", "Faysal Bank", "JS Bank", "Standard Chartered"];

const emptyDraft = (kind: AccountKind = "JAZZCASH"): AccountDraft => ({ kind, title: "", number: "", iban: "", bankName: "", isDefault: false });

/** Account kinds that fit a payment method: Online = wallets, Bank = bank accounts, Cash/Cheque = none. */
export function kindsFor(method: string | null | undefined): AccountKind[] {
  const m = (method || "").toUpperCase();
  if (m === "ONLINE") return ["JAZZCASH", "EASYPAISA"];
  if (m === "BANK") return ["BANK"];
  return [];
}

/** One line for a payment record, e.g. "JazzCash · Ali Khan · 03001234567". */
export function accountText(a: Pick<PartyAccount, "kind" | "title" | "number" | "iban" | "bankName">) {
  const parts = [a.kind === "BANK" ? a.bankName || "Bank" : KIND_LABEL[a.kind], a.title?.trim()];
  if (a.kind === "BANK") {
    if (a.number && a.number !== a.iban) parts.push(`A/C ${a.number}`);
    if (a.iban) parts.push(`IBAN ${a.iban}`);
  } else parts.push(a.number);
  return parts.filter(Boolean).join(" · ");
}

/** Light check on the screen; the server checks again. */
export function draftError(d: AccountDraft) {
  const digits = d.number.replace(/\D/g, "");
  if (d.kind !== "BANK") {
    const local = digits.startsWith("92") && digits.length === 12 ? "0" + digits.slice(2) : digits;
    return /^03\d{9}$/.test(local) ? null : "Wallet number must be 11 digits starting with 03";
  }
  if (!d.bankName.trim()) return "Enter the bank name";
  const iban = d.iban.replace(/[\s-]/g, "").toUpperCase();
  if (iban && !/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(iban)) return "IBAN must be 24 characters starting with PK";
  if (!d.number.trim() && !iban) return "Enter the account number or IBAN";
  return null;
}

async function api(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!response.ok) throw Error(await getErrorMessageFromResponse(response, "Request failed"));
  return response.json();
}

export function usePartyAccounts(partyType: PartyType, partyId: string | null | undefined) {
  const [accounts, setAccounts] = useState<PartyAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!partyId) {
      setAccounts([]);
      return;
    }
    setLoading(true);
    try {
      setAccounts(await api(`/api/party-accounts/${partyType.toLowerCase()}/${partyId}`));
    } catch {
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, [partyType, partyId]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { accounts, loading, reload };
}

/** Saves the accounts typed on a "new person" form once the person exists. */
export async function saveDraftAccounts(partyType: PartyType, partyId: string, drafts: AccountDraft[], mode?: string) {
  for (const d of drafts) {
    try {
      await api(`/api/party-accounts/${partyType.toLowerCase()}/${partyId}`, "POST", { ...d, mode });
    } catch (error) {
      toast.error(getErrorMessage(error, "A payment account was not saved"));
    }
  }
}

function AccountFields({ value, onChange, kinds }: { value: AccountDraft; onChange: (d: AccountDraft) => void; kinds?: AccountKind[] }) {
  const allowed = kinds && kinds.length ? kinds : (["JAZZCASH", "EASYPAISA", "BANK"] as AccountKind[]);
  const set = (patch: Partial<AccountDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {allowed.map(k => (
          <button
            key={k}
            type="button"
            onClick={() => set({ kind: k })}
            className={cn(
              "rounded-md border px-3 py-1 text-xs",
              value.kind === k ? "border-emerald-600 bg-emerald-600 text-white" : "text-muted-foreground hover:bg-muted"
            )}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input value={value.title} onChange={e => set({ title: e.target.value })} placeholder="Account title (optional)" className="h-9" />
        {value.kind === "BANK" ? (
          <>
            <Input list="party-account-banks" value={value.bankName} onChange={e => set({ bankName: e.target.value })} placeholder="Bank name *" className="h-9" />
            <datalist id="party-account-banks">
              {BANKS.map(b => (
                <option key={b} value={b} />
              ))}
            </datalist>
            <Input value={value.number} onChange={e => set({ number: e.target.value })} placeholder="Account number (or IBAN) *" className="h-9" />
            <Input value={value.iban} onChange={e => set({ iban: e.target.value.toUpperCase() })} placeholder="IBAN (or account number) *" className="h-9" />
          </>
        ) : (
          <Input value={value.number} onChange={e => set({ number: e.target.value })} placeholder="Wallet number 03xx… *" inputMode="tel" className="h-9" />
        )}
      </div>
      {value.kind === "BANK" && (
        <p className="text-[11px] text-muted-foreground">Bank name is required. Give the account number or the IBAN (one is enough, both is fine).</p>
      )}
    </div>
  );
}

function AccountRow({
  account,
  onDefault,
  onEdit,
  onDelete
}: {
  account: PartyAccount | AccountDraft;
  onDefault?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold text-white", account.kind === "BANK" ? "bg-sky-600" : account.kind === "JAZZCASH" ? "bg-red-600" : "bg-emerald-600")}>
        {KIND_LABEL[account.kind]}
      </span>
      <span className="flex-1 truncate">{accountText({ ...account, iban: account.iban || null, title: account.title || null, bankName: account.bankName || null })}</span>
      {account.isDefault ? (
        <span className="text-[11px] text-amber-600">Default</span>
      ) : (
        onDefault && (
          <button type="button" title="Make default" onClick={onDefault} className="text-muted-foreground hover:text-amber-600">
            <Star className="h-4 w-4" />
          </button>
        )
      )}
      {onEdit && (
        <button type="button" title="Edit" onClick={onEdit} className="text-muted-foreground hover:text-foreground">
          <Pencil className="h-4 w-4" />
        </button>
      )}
      {onDelete && (
        <button type="button" title="Remove" onClick={onDelete} className="text-muted-foreground hover:text-rose-600">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/**
 * The "Payment accounts" section of an employee / customer / vendor form. With partyId every change is saved at once;
 * without it (a new person) the accounts are kept in `drafts` and the form saves them with saveDraftAccounts after create.
 */
export function PartyAccountsEditor({
  partyType,
  partyId,
  drafts,
  onDraftsChange,
  mode
}: {
  partyType: PartyType;
  partyId?: string | null;
  drafts?: AccountDraft[];
  onDraftsChange?: (d: AccountDraft[]) => void;
  mode?: string;
}) {
  const live = !!partyId;
  const { accounts, reload } = usePartyAccounts(partyType, partyId);
  const [form, setForm] = useState<AccountDraft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const list = live ? accounts : drafts ?? [];

  const save = async () => {
    if (!form) return;
    const error = draftError(form);
    if (error) return toast.error(error);
    if (!live) {
      const next = [...(drafts ?? [])];
      if (form.isDefault || next.length === 0) next.forEach(d => (d.isDefault = false));
      next.push({ ...form, isDefault: form.isDefault || next.length === 0 });
      onDraftsChange?.(next);
      setForm(null);
      return;
    }
    setSaving(true);
    try {
      if (editingId) await api(`/api/party-accounts/${editingId}`, "PUT", { ...form, mode });
      else await api(`/api/party-accounts/${partyType.toLowerCase()}/${partyId}`, "POST", { ...form, mode });
      toast.success("Payment account saved");
      setForm(null);
      setEditingId(null);
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the account"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (index: number) => {
    const a = list[index];
    if (!live) {
      const next = (drafts ?? []).filter((_, i) => i !== index);
      if (next.length && !next.some(d => d.isDefault)) next[0] = { ...next[0], isDefault: true };
      onDraftsChange?.(next);
      return;
    }
    const acc = a as PartyAccount;
    if (!window.confirm(`Remove ${accountText(acc)}?`)) return;
    try {
      await api(`/api/party-accounts/${acc.id}?mode=${encodeURIComponent(mode ?? "")}`, "DELETE");
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not remove the account"));
    }
  };

  const makeDefault = async (index: number) => {
    if (!live) {
      onDraftsChange?.((drafts ?? []).map((d, i) => ({ ...d, isDefault: i === index })));
      return;
    }
    const acc = list[index] as PartyAccount;
    try {
      await api(`/api/party-accounts/${acc.id}`, "PUT", { ...acc, iban: acc.iban ?? "", isDefault: true, mode });
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not change the default"));
    }
  };

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between">
        <div>
          <Label>Payment accounts</Label>
          <p className="text-[11px] text-muted-foreground">JazzCash, EasyPaisa or bank. Picked automatically when paying online or by bank.</p>
        </div>
        {!form && (
          <Button type="button" size="sm" variant="outline" onClick={() => (setEditingId(null), setForm(emptyDraft()))}>
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        )}
      </div>
      {list.length === 0 && !form && <p className="text-xs text-muted-foreground">No account added (optional).</p>}
      {list.map((a, i) => {
        const readOnly = (a as PartyAccount).readOnly;
        return (
          <AccountRow
            key={(a as PartyAccount).id ?? i}
            account={a}
            onDefault={readOnly ? undefined : () => makeDefault(i)}
            onEdit={
              live && !readOnly
                ? () => {
                    const acc = a as PartyAccount;
                    setEditingId(acc.id);
                    setForm({ kind: acc.kind, title: acc.title ?? "", number: acc.number, iban: acc.iban ?? "", bankName: acc.bankName ?? "", isDefault: acc.isDefault });
                  }
                : undefined
            }
            onDelete={readOnly ? undefined : () => remove(i)}
          />
        );
      })}
      {list.some(a => (a as PartyAccount).readOnly) && (
        <p className="text-[11px] text-muted-foreground">The bank account from the vendor's bank fields above is listed too.</p>
      )}
      {form && (
        <div className="space-y-2 rounded-md border border-dashed p-2">
          <AccountFields value={form} onChange={setForm} />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.isDefault} onChange={e => setForm({ ...form, isDefault: e.target.checked })} />
            Default account
          </label>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => (setForm(null), setEditingId(null))}>
              Cancel
            </Button>
            <Button type="button" size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={save}>
              {live ? "Save account" : "Add account"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const OTHER = "__other__";

/**
 * On a payment form: when the method is Online or Bank, offers the person's saved accounts of that kind (default
 * pre-selected) or another one typed in (optionally saved to their profile), plus a transaction ID. Reports the
 * chosen account as one line of text ("" for cash / cheque or nothing chosen).
 */
export function TheirAccountPicker({
  partyType,
  partyId,
  method,
  onChange,
  mode,
  label,
  required
}: {
  partyType: PartyType;
  partyId: string | null | undefined;
  method: string;
  onChange: (text: string) => void;
  mode?: string;
  label?: string;
  required?: boolean;
}) {
  const kinds = useMemo(() => kindsFor(method), [method]);
  const { accounts, reload } = usePartyAccounts(partyType, kinds.length ? partyId : null);
  // All their accounts (we may pay from our bank into their wallet); the ones matching the method come first.
  const fitting = useMemo(
    () => [...accounts].sort((a, b) => Number(kinds.includes(b.kind)) - Number(kinds.includes(a.kind)) || Number(b.isDefault) - Number(a.isDefault)),
    [accounts, kinds]
  );
  const [selected, setSelected] = useState("");
  const [other, setOther] = useState<AccountDraft>(emptyDraft());
  const [tid, setTid] = useState("");
  const [saving, setSaving] = useState(false);

  // Pick the default (or only) fitting account whenever the person or method changes.
  useEffect(() => {
    if (!kinds.length) return;
    const pick =
      fitting.find(a => kinds.includes(a.kind) && a.isDefault) ??
      fitting.find(a => kinds.includes(a.kind)) ??
      fitting.find(a => a.isDefault) ??
      fitting[0];
    setSelected(pick ? pick.id : OTHER);
    setOther(emptyDraft(kinds[0]));
  }, [fitting, kinds]);

  const chosen = fitting.find(a => a.id === selected);
  const otherFilled = selected === OTHER && !draftError(other);
  const base = !kinds.length ? "" : chosen ? accountText(chosen) : otherFilled ? accountText({ ...other, title: other.title || null, iban: other.iban.replace(/[\s-]/g, "") || null, bankName: other.bankName || null }) : "";
  const text = base ? base + (tid.trim() ? ` · TID ${tid.trim()}` : "") : "";

  useEffect(() => {
    onChange(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!kinds.length) return null;

  const saveToProfile = async () => {
    const error = draftError(other);
    if (error) return toast.error(error);
    if (!partyId) return toast.error("Choose the person first");
    setSaving(true);
    try {
      const saved = await api(`/api/party-accounts/${partyType.toLowerCase()}/${partyId}`, "POST", { ...other, mode });
      toast.success("Saved to their profile");
      await reload();
      setSelected(saved.id);
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not save the account"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label>
        {label ?? "Their account (JazzCash / EasyPaisa / bank)"}
        {required ? " *" : ""}
      </Label>
      {!partyId ? (
        <p className="text-xs text-muted-foreground">Choose the person first.</p>
      ) : (
        <>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Choose account" />
            </SelectTrigger>
            <SelectContent>
              {fitting.map(a => (
                <SelectItem key={a.id} value={a.id}>
                  {accountText(a)}
                  {a.isDefault ? " (default)" : ""}
                </SelectItem>
              ))}
              <SelectItem value={OTHER}>Use another account…</SelectItem>
            </SelectContent>
          </Select>
          {selected === OTHER && (
            <div className="space-y-2 rounded-md border border-dashed p-2">
              <AccountFields value={other} onChange={setOther} />
              <Button type="button" size="sm" variant="outline" disabled={saving || !otherFilled} onClick={saveToProfile}>
                Save to their profile
              </Button>
            </div>
          )}
          <Input value={tid} onChange={e => setTid(e.target.value)} placeholder="Transaction ID / TID (optional)" className="h-9" />
        </>
      )}
    </div>
  );
}
