// Advance Khata: money lent to or taken from employees, customers and vendors, kept apart from the trade ledger.
// Give / Take / Return in cash or bank, deduct from salary (from Expenses), or move into the business khata.
import { format } from "date-fns";
import { ArrowDownLeft, ArrowUpRight, Briefcase, HandCoins, LoaderCircle, Plus, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { TheirAccountPicker, kindsFor } from "@/components/party-accounts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";
import { cn, formatCurrency } from "@/lib/utils";

type PartyType = "EMPLOYEE" | "CUSTOMER" | "VENDOR";
type Kind = "GIVE" | "TAKE" | "RETURN" | "BUSINESS";

type Item = {
  partyType: PartyType;
  partyId: string;
  name: string;
  phone: string | null;
  out: number;
  in: number;
  balance: number;
  lastDate: string | null;
};

type Entry = {
  id: string;
  date: string;
  kind: string;
  direction: "OUT" | "IN";
  amount: number;
  balance: number;
  paymentMethod: string | null;
  ourAccount: string | null;
  theirAccount: string | null;
  notes: string | null;
  journalNumber: string | null;
  linkType: string | null;
};

type Statement = {
  partyType: PartyType;
  partyId: string;
  name: string;
  phone: string | null;
  balance: number;
  entries: Entry[];
  theirAccounts: string[];
};

const TYPE_LABEL: Record<PartyType, string> = {
  EMPLOYEE: "Employee",
  CUSTOMER: "Customer",
  VENDOR: "Vendor"
};

function balanceText(balance: number) {
  if (Math.abs(balance) < 0.005) return { text: "Settled", className: "text-muted-foreground" };
  return balance > 0
    ? {
        text: `${formatCurrency(balance)} they owe us`,
        className: "text-amber-600 dark:text-amber-400"
      }
    : {
        text: `${formatCurrency(-balance)} we owe them`,
        className: "text-blue-600 dark:text-blue-400"
      };
}

function kindLabel(entry: Entry) {
  switch (entry.kind) {
    case "GIVE":
      return "Advance given";
    case "TAKE":
      return "Advance taken";
    case "RETURN":
      return entry.direction === "IN" ? "Returned to us" : "Returned to them";
    case "SALARY":
      return "Deducted from salary";
    case "BUSINESS":
      return "Moved to business khata";
    default:
      return entry.kind;
  }
}

async function readJson(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Request failed");
  return data;
}

export default function AdvanceKhataClient() {
  const { mode } = useBusinessMode();
  const [report, setReport] = useState<{
    items: Item[];
    theyOwe: number;
    weOwe: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"ALL" | PartyType>("ALL");
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState<{
    partyType: PartyType;
    partyId: string;
  } | null>(null);
  const [form, setForm] = useState<{
    partyType?: PartyType;
    partyId?: string;
    kind: Kind;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await readJson(await fetch(`/api/advance-khata?mode=${encodeURIComponent(mode)}`)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load Advance Khata");
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => (r.ok ? r.json() : null))
      .then(d => setIsAdmin(d?.user?.role === "ADMIN"))
      .catch(() => undefined);
  }, []);

  const items = (report?.items ?? []).filter(i => filter === "ALL" || i.partyType === filter);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <HandCoins className="h-6 w-6 text-amber-600" /> Advance Khata
          </h1>
          <p className="text-sm text-muted-foreground">
            Advances given to or taken from employees, customers and vendors in {mode}. Kept apart from sales and purchases.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
          {isAdmin && (
            <Button onClick={() => setForm({ kind: "GIVE" })} className="bg-amber-600 hover:bg-amber-700">
              <Plus className="h-4 w-4 mr-2" /> New entry
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border p-4">
          <div className="text-sm text-muted-foreground">They owe us</div>
          <div className="text-2xl font-bold mt-1 text-amber-600">{formatCurrency(report?.theyOwe ?? 0)}</div>
          <div className="text-xs text-muted-foreground mt-1">Advances we gave that are not back yet</div>
        </div>
        <div className="rounded-xl border p-4">
          <div className="text-sm text-muted-foreground">We owe them</div>
          <div className="text-2xl font-bold mt-1 text-blue-600">{formatCurrency(report?.weOwe ?? 0)}</div>
          <div className="text-xs text-muted-foreground mt-1">Advances we took that we still hold</div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">People with an advance</CardTitle>
              <CardDescription>Click a name to see their advance statement and add a return.</CardDescription>
            </div>
            <div className="flex gap-1 rounded-lg border p-1">
              {(["ALL", "EMPLOYEE", "CUSTOMER", "VENDOR"] as const).map(f => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn("rounded-md px-3 py-1 text-sm", filter === f ? "bg-amber-600 text-white" : "text-muted-foreground hover:bg-muted")}
                >
                  {f === "ALL" ? "All" : TYPE_LABEL[f] + "s"}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading && !report ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No advances yet. Use “New entry” to add one.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">We gave</TableHead>
                    <TableHead className="text-right">We got</TableHead>
                    <TableHead className="text-right">Open now</TableHead>
                    <TableHead className="hidden md:table-cell">Last entry</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => {
                    const b = balanceText(item.balance);
                    return (
                      <TableRow
                        key={item.partyType + item.partyId}
                        className="cursor-pointer"
                        onClick={() =>
                          setOpen({
                            partyType: item.partyType,
                            partyId: item.partyId
                          })
                        }
                      >
                        <TableCell className="font-medium text-primary">{item.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{TYPE_LABEL[item.partyType]}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(item.out)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.in)}</TableCell>
                        <TableCell className={cn("text-right font-semibold whitespace-nowrap", b.className)}>{b.text}</TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground">
                          {item.lastDate ? format(new Date(item.lastDate), "dd MMM yyyy") : "-"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <StatementDialog
        target={open}
        mode={mode}
        isAdmin={isAdmin}
        onClose={() => setOpen(null)}
        onAdd={(kind, s) => setForm({ partyType: s.partyType, partyId: s.partyId, kind })}
        onChanged={load}
      />

      <EntryForm
        preset={form}
        mode={mode}
        onClose={() => setForm(null)}
        onSaved={(partyType, partyId) => {
          setForm(null);
          load();
          setOpen({ partyType, partyId });
          window.dispatchEvent(new Event("advance-khata-changed"));
        }}
      />
    </div>
  );
}

function StatementDialog({
  target,
  mode,
  isAdmin,
  onClose,
  onAdd,
  onChanged
}: {
  target: { partyType: PartyType; partyId: string } | null;
  mode: string;
  isAdmin: boolean;
  onClose: () => void;
  onAdd: (kind: Kind, statement: Statement) => void;
  onChanged: () => void;
}) {
  const [data, setData] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!target) return;
    setLoading(true);
    try {
      setData(await readJson(await fetch(`/api/advance-khata/${target.partyType.toLowerCase()}/${target.partyId}?mode=${encodeURIComponent(mode)}`)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load the statement");
    } finally {
      setLoading(false);
    }
  }, [target, mode]);

  useEffect(() => {
    setData(null);
    load();
    const reload = () => load();
    window.addEventListener("advance-khata-changed", reload);
    return () => window.removeEventListener("advance-khata-changed", reload);
  }, [load]);

  const remove = async (entry: Entry) => {
    const extra =
      entry.linkType === "EXPENSE"
        ? " The salary expense itself stays."
        : entry.kind === "BUSINESS"
          ? " It is also removed from their business ledger."
          : "";
    if (!window.confirm(`Delete "${kindLabel(entry)}" of ${formatCurrency(entry.amount)}?${extra}`)) return;
    try {
      await readJson(await fetch(`/api/advance-khata/${entry.id}`, { method: "DELETE" }));
      toast.success("Entry deleted");
      load();
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete");
    }
  };

  const b = data ? balanceText(data.balance) : null;
  return (
    <Dialog open={!!target} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="h-5 w-5 text-amber-600" />
            {data ? `${data.name} · ${TYPE_LABEL[data.partyType]}` : "Advance statement"}
          </DialogTitle>
        </DialogHeader>
        {loading && !data ? (
          <div className="flex justify-center py-10">
            <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : data ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <div>
                <div className="text-xs text-muted-foreground">Open now</div>
                <div className={cn("text-xl font-bold", b?.className)}>{b?.text}</div>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onAdd("GIVE", data)}>
                    <ArrowUpRight className="h-4 w-4 mr-1" /> Give advance
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onAdd("TAKE", data)}>
                    <ArrowDownLeft className="h-4 w-4 mr-1" /> Take advance
                  </Button>
                  {Math.abs(data.balance) >= 0.005 && (
                    <Button size="sm" variant="outline" onClick={() => onAdd("RETURN", data)}>
                      <Undo2 className="h-4 w-4 mr-1" /> {data.balance > 0 ? "They returned" : "We returned"}
                    </Button>
                  )}
                  {data.partyType !== "EMPLOYEE" && Math.abs(data.balance) >= 0.005 && (
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => onAdd("BUSINESS", data)}>
                      <Briefcase className="h-4 w-4 mr-1" /> Use in business
                    </Button>
                  )}
                </div>
              )}
            </div>
            {data.partyType === "EMPLOYEE" && data.balance > 0.005 && (
              <p className="text-xs text-muted-foreground">
                To take it from salary: Expenses → Add → type Salary → this employee → “Deduct from advance”.
              </p>
            )}
            {data.entries.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No entries.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>What</TableHead>
                      <TableHead>Our account</TableHead>
                      <TableHead>Their account</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right">We gave</TableHead>
                      <TableHead className="text-right">We got</TableHead>
                      <TableHead className="text-right">Open</TableHead>
                      {isAdmin && <TableHead />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.entries.map(e => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap">{format(new Date(e.date), "dd MMM yyyy")}</TableCell>
                        <TableCell className="whitespace-nowrap">{kindLabel(e)}</TableCell>
                        <TableCell className="text-xs">{e.ourAccount ?? (e.kind === "BUSINESS" ? "Business khata" : "-")}</TableCell>
                        <TableCell className="text-xs">{e.theirAccount ?? "-"}</TableCell>
                        <TableCell className="text-xs max-w-48">{e.notes}</TableCell>
                        <TableCell className="text-right">{e.direction === "OUT" ? formatCurrency(e.amount) : ""}</TableCell>
                        <TableCell className="text-right">{e.direction === "IN" ? formatCurrency(e.amount) : ""}</TableCell>
                        <TableCell className={cn("text-right font-medium whitespace-nowrap", balanceText(e.balance).className)}>
                          {Math.abs(e.balance) < 0.005 ? "0" : formatCurrency(Math.abs(e.balance))}
                        </TableCell>
                        {isAdmin && (
                          <TableCell>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-600" title="Delete" onClick={() => remove(e)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

type Parties = {
  employees: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  vendors: { id: string; name: string }[];
};

const KIND_TEXT: Record<Kind, { title: string; hint: string }> = {
  GIVE: {
    title: "Give advance",
    hint: "We hand them money. They owe it back to us."
  },
  TAKE: {
    title: "Take advance",
    hint: "They hand us money. We owe it back to them."
  },
  RETURN: {
    title: "Return",
    hint: "Money paid back in cash or bank. It closes the open advance."
  },
  BUSINESS: {
    title: "Use in business",
    hint: "Move the open advance into their sales/purchase khata (no cash moves). E.g. their advance pays for chicken."
  }
};

function EntryForm({
  preset,
  mode,
  onClose,
  onSaved
}: {
  preset: { partyType?: PartyType; partyId?: string; kind: Kind } | null;
  mode: string;
  onClose: () => void;
  onSaved: (partyType: PartyType, partyId: string) => void;
}) {
  const [partyType, setPartyType] = useState<PartyType>("EMPLOYEE");
  const [partyId, setPartyId] = useState("");
  const [kind, setKind] = useState<Kind>("GIVE");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [method, setMethod] = useState("CASH");
  const [accountId, setAccountId] = useState("");
  const [theirAccount, setTheirAccount] = useState("");
  // Switching the method starts "their account" afresh (a wallet picked for Online must not stay for Cash).
  useEffect(() => {
    if (!kindsFor(method).length) setTheirAccount("");
  }, [method]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [parties, setParties] = useState<Parties | null>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [statement, setStatement] = useState<Statement | null>(null);

  useEffect(() => {
    if (!preset) return;
    setPartyType(preset.partyType ?? "EMPLOYEE");
    setPartyId(preset.partyId ?? "");
    setKind(preset.kind);
    setAmount("");
    setNotes("");
    setTheirAccount("");
    setDate(format(new Date(), "yyyy-MM-dd"));
    fetch(`/api/advance-khata/parties?mode=${encodeURIComponent(mode)}`)
      .then(readJson)
      .then(setParties)
      .catch(() => undefined);
    fetch("/api/advances/accounts")
      .then(readJson)
      .then(setAccounts)
      .catch(() => undefined);
  }, [preset, mode]);

  useEffect(() => {
    setStatement(null);
    if (!preset || !partyId) return;
    fetch(`/api/advance-khata/${partyType.toLowerCase()}/${partyId}?mode=${encodeURIComponent(mode)}`)
      .then(readJson)
      .then(setStatement)
      .catch(() => undefined);
  }, [preset, partyType, partyId, mode]);

  const settlement = useMemo(
    () =>
      filterSettlementAccounts(accounts, method, {
        includeSelectedId: accountId
      }),
    [accounts, method, accountId]
  );
  useEffect(() => {
    if (accountId && !settlement.some(a => a.id === accountId)) setAccountId("");
    else if (!accountId && settlement.length === 1) setAccountId(settlement[0].id);
  }, [settlement, accountId]);

  const options =
    (partyType === "EMPLOYEE" ? parties?.employees : partyType === "CUSTOMER" ? parties?.customers : parties?.vendors)?.map(p => ({
      value: p.id,
      label: p.name
    })) ?? [];
  const balance = statement?.balance ?? 0;
  const open = Math.abs(balance);
  const needsCash = kind !== "BUSINESS";
  const kinds: Kind[] = partyType === "EMPLOYEE" ? ["GIVE", "TAKE", "RETURN"] : ["GIVE", "TAKE", "RETURN", "BUSINESS"];

  const save = async () => {
    if (!partyId) return toast.error(`Choose the ${TYPE_LABEL[partyType].toLowerCase()}`);
    const value = Number.parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) return toast.error("Enter the amount");
    if (notes.trim().length < 3) return toast.error("Write a note saying what this is for");
    if (needsCash && !accountId) return toast.error("Choose our cash or bank account");
    if (needsCash && kind === "GIVE" && kindsFor(method).length && !theirAccount.trim())
      return toast.error("Choose or enter their JazzCash / EasyPaisa / bank account");
    setSaving(true);
    try {
      await readJson(
        await fetch("/api/advance-khata", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            partyType,
            partyId,
            kind,
            amount: value,
            date,
            paymentMethod: method,
            accountId,
            theirAccount,
            notes
          })
        })
      );
      toast.success("Saved in Advance Khata");
      onSaved(partyType, partyId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer open={!!preset} onOpenChange={o => !o && onClose()} title={KIND_TEXT[kind].title} description="Advance Khata" maxWidth="md">
      <div className="space-y-4 pb-6">
        {!preset?.partyId && (
          <div className="grid grid-cols-3 gap-2">
            {(["EMPLOYEE", "CUSTOMER", "VENDOR"] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setPartyType(t);
                  setPartyId("");
                  if (t === "EMPLOYEE" && kind === "BUSINESS") setKind("GIVE");
                }}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium",
                  partyType === t ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "hover:bg-muted/50"
                )}
              >
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        )}
        <div className="space-y-2">
          <Label>{TYPE_LABEL[partyType]} *</Label>
          <Command
            value={partyId}
            onValueChange={setPartyId}
            options={options}
            placeholder={`Select ${TYPE_LABEL[partyType].toLowerCase()}`}
            disabled={!!preset?.partyId}
          />
          {statement && <p className={cn("text-xs font-medium", balanceText(balance).className)}>Open now: {balanceText(balance).text}</p>}
        </div>
        <div className="space-y-2">
          <Label>What is this?</Label>
          <div className="grid grid-cols-2 gap-2">
            {kinds.map(k => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-lg border p-2 text-left text-sm",
                  kind === k ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "hover:bg-muted/50"
                )}
              >
                <div className="font-semibold">{KIND_TEXT[k].title}</div>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{KIND_TEXT[kind].hint}</p>
          {(kind === "RETURN" || kind === "BUSINESS") && statement && open < 0.005 && (
            <p className="text-xs text-rose-600">Nothing is open for this {TYPE_LABEL[partyType].toLowerCase()}.</p>
          )}
          {kind === "RETURN" && open >= 0.005 && (
            <p className="text-xs text-blue-700 dark:text-blue-300">
              {balance > 0 ? "They pay us back." : "We pay them back."} Up to {formatCurrency(open)}.
            </p>
          )}
          {kind === "BUSINESS" && open >= 0.005 && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {balance < 0
                ? partyType === "CUSTOMER"
                  ? "Their advance pays their sales bills: what they owe in the business khata goes down."
                  : "We owe this vendor: it is added to what we owe them for purchases."
                : partyType === "CUSTOMER"
                  ? "What they owe here is added to their business khata."
                  : "The advance we gave pays their purchase bills: what we owe them goes down."}{" "}
              Up to {formatCurrency(open)}.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Amount (PKR) *</Label>
              {(kind === "RETURN" || kind === "BUSINESS") && open >= 0.005 && (
                <button type="button" className="text-xs text-emerald-600 hover:underline" onClick={() => setAmount(String(open))}>
                  All {formatCurrency(open)}
                </button>
              )}
            </div>
            <Input type="number" inputMode="decimal" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" />
          </div>
          <div className="space-y-2">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        {needsCash && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Paid by</Label>
                <Command
                  value={method}
                  onValueChange={setMethod}
                  options={[
                    { value: "CASH", label: "Cash" },
                    { value: "BANK", label: "Bank" },
                    { value: "ONLINE", label: "Online" }
                  ]}
                />
              </div>
              <div className="space-y-2">
                <Label>Our account *</Label>
                <Command
                  value={accountId}
                  onValueChange={setAccountId}
                  options={settlement.map(a => ({
                    value: a.id,
                    label: formatAccountLabel(a)
                  }))}
                  placeholder="Cash or bank"
                />
              </div>
            </div>
            {kindsFor(method).length > 0 ? (
              <TheirAccountPicker
                partyType={partyType}
                partyId={partyId}
                method={method}
                onChange={setTheirAccount}
                mode={mode}
                required={kind === "GIVE"}
              />
            ) : (
              <div className="space-y-2">
                <Label>Their account</Label>
                <Input
                  list="advance-their-accounts"
                  value={theirAccount}
                  onChange={e => setTheirAccount(e.target.value)}
                  placeholder="e.g. Cash in hand, JazzCash 0300-1234567, Meezan 0936…"
                />
                <datalist id="advance-their-accounts">
                  {["Cash in hand", ...(statement?.theirAccounts ?? [])].map(a => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>
            )}
          </>
        )}
        <div className="space-y-2">
          <Label>Note *</Label>
          <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="e.g. Advance for wedding, to be cut from salary" />
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1 bg-amber-600 hover:bg-amber-700" onClick={save} disabled={saving}>
            {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
