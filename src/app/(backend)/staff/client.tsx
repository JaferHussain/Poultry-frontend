// Staff & Salary: monthly salary sheet (pays through a normal Salary expense, with an optional Advance Khata cut),
// daily attendance (by the admin or the employee's own phone fingerprint), leave and duty-hour settings.
import { addDays, format } from "date-fns";
import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Fingerprint,
  Link2,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Settings2,
  Smartphone,
  Trash2,
  Undo2,
  Wallet
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { whatsappLink } from "@/lib/messaging";
import { TheirAccountPicker, accountText, kindsFor, type PartyAccount } from "@/components/party-accounts";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";
import { cn, formatCurrency } from "@/lib/utils";

type Tab = "salary" | "attendance" | "leaves" | "settings";

async function readJson(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Request failed");
  return data;
}

function send(url: string, method: string, body?: unknown) {
  return fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  }).then(readJson);
}

const fail = (error: unknown, fallback: string) => toast.error(error instanceof Error ? error.message : fallback);
const thisMonth = () => format(new Date(), "yyyy-MM");
const today = () => format(new Date(), "yyyy-MM-dd");
const hours = (minutes: number | null | undefined) =>
  minutes == null ? "-" : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;
const money = (value: unknown) => formatCurrency(Number(value) || 0);

export default function StaffClient() {
  const { mode } = useBusinessMode();
  const [tab, setTab] = useState<Tab>("salary");
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => (r.ok ? r.json() : null))
      .then(d => setIsAdmin(d?.user?.role === "ADMIN"))
      .catch(() => undefined);
  }, []);

  const tabs: { key: Tab; label: string; icon: ReactNode; admin?: boolean }[] = [
    { key: "salary", label: "Salary Sheet", icon: <Wallet className="h-4 w-4" /> },
    { key: "attendance", label: "Attendance", icon: <CalendarCheck className="h-4 w-4" /> },
    { key: "leaves", label: "Leaves", icon: <CalendarDays className="h-4 w-4" /> },
    { key: "settings", label: "Settings", icon: <Settings2 className="h-4 w-4" />, admin: true }
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CalendarCheck className="h-6 w-6 text-emerald-600" /> Staff &amp; Salary
        </h1>
        <p className="text-sm text-muted-foreground">
          Attendance, leave and monthly salary for employees in {mode}. Salaries paid here also appear in Expenses.
        </p>
      </div>
      <div className="flex flex-wrap gap-1 rounded-lg border p-1 w-fit">
        {tabs
          .filter(t => !t.admin || isAdmin)
          .map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                tab === t.key ? "bg-emerald-600 text-white" : "text-muted-foreground hover:bg-muted"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
      </div>
      {tab === "salary" && <SalaryTab mode={mode} isAdmin={isAdmin} />}
      {tab === "attendance" && <AttendanceTab mode={mode} />}
      {tab === "leaves" && <LeavesTab mode={mode} />}
      {tab === "settings" && isAdmin && <SettingsTab mode={mode} />}
    </div>
  );
}

// ------------------------------------------------------------------ salary sheet

type SheetItem = {
  employeeId: string;
  name: string;
  role: string;
  salaryType: string;
  salaryAmount: number;
  days: number;
  present: number;
  halfDays: number;
  absent: number;
  paidLeave: number;
  unpaidLeave: number;
  off: number;
  marked: number;
  lateDays: number;
  extraPaidLeave: number;
  unpaidDays: number;
  overtimeMinutes: number;
  overtimeRate: number;
  baseAmount: number;
  absentDeduction: number;
  overtimeAmount: number;
  gross: number;
  amount: number;
  advanceBalance: number;
  payableDays: number;
  advancePlan: { startMonth: string; installment: number; notes: string | null } | null;
  advanceRequired: number;
  status: "DUE" | "PAID" | "PAID_EXPENSE";
  payment: {
    gross: number;
    advanceDeduction: number;
    netPaid: number;
    expenseId: string;
    expenseNumber: string;
    paidOn: string;
    paymentMethod: string;
  } | null;
  expensePaid: { amount: number; count: number } | null;
};

type Sheet = {
  month: string;
  label: string;
  days: number;
  quota: number;
  isFuture: boolean;
  items: SheetItem[];
  totals: { amount: number; paid: number; due: number; dueCount: number; paidCount: number };
};

function MonthPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const shift = (delta: number) => {
    const [y, m] = value.split("-").map(Number);
    onChange(format(new Date(y, m - 1 + delta, 1), "yyyy-MM"));
  };
  return (
    <div className="flex items-center gap-1">
      <Button size="icon" variant="outline" onClick={() => shift(-1)} title="Previous month">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Input type="month" value={value} onChange={e => e.target.value && onChange(e.target.value)} className="w-40" />
      <Button size="icon" variant="outline" onClick={() => shift(1)} title="Next month">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

function monthName(key: string) {
  const [y, m] = key.split("-").map(Number);
  return format(new Date(y, m - 1, 1), "MMM yyyy");
}

function planLine(i: SheetItem) {
  if (!i.advancePlan) return null;
  const amount = i.advancePlan.installment > 0 ? `${money(i.advancePlan.installment)}/month` : "full advance";
  return `Cut ${amount} from ${monthName(i.advancePlan.startMonth)}`;
}

function attendanceLine(i: SheetItem) {
  if (i.marked === 0) return "No attendance marked";
  const parts = [`P ${i.present}`];
  if (i.halfDays) parts.push(`½ ${i.halfDays}`);
  if (i.absent) parts.push(`A ${i.absent}`);
  if (i.paidLeave) parts.push(`Leave ${i.paidLeave}`);
  if (i.unpaidLeave) parts.push(`Unpaid ${i.unpaidLeave}`);
  if (i.off) parts.push(`Off ${i.off}`);
  return parts.join(" · ");
}

function SalaryTab({ mode, isAdmin }: { mode: string; isAdmin: boolean }) {
  const [month, setMonth] = useState(thisMonth());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState<SheetItem | null>(null);
  const [payAll, setPayAll] = useState(false);
  const [planFor, setPlanFor] = useState<SheetItem | null>(null);
  const [giveFor, setGiveFor] = useState<SheetItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSheet(await readJson(await fetch(`/api/staff/salary?mode=${encodeURIComponent(mode)}&month=${month}`)));
    } catch (error) {
      fail(error, "Could not load the salary sheet");
    } finally {
      setLoading(false);
    }
  }, [mode, month]);

  useEffect(() => {
    load();
  }, [load]);

  const undo = async (item: SheetItem) => {
    if (!item.payment) return;
    const cut = item.payment.advanceDeduction > 0 ? ` The ${money(item.payment.advanceDeduction)} advance cut is also put back.` : "";
    if (!window.confirm(`Undo ${item.name}'s salary for ${sheet?.label}? Expense ${item.payment.expenseNumber} will be deleted.${cut}`)) return;
    try {
      await send(`/api/expenses/${item.payment.expenseId}?mode=${encodeURIComponent(mode)}`, "DELETE");
      toast.success("Salary payment removed");
      load();
    } catch (error) {
      fail(error, "Could not undo");
    }
  };

  const due = sheet?.items.filter(i => i.status === "DUE") ?? [];
  const future = !!sheet?.isFuture;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
          {due.length > 1 && !future && (
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setPayAll(true)}>
              <Wallet className="h-4 w-4 mr-2" /> Pay all due ({due.length})
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border p-4">
          <div className="text-sm text-muted-foreground">Salary for {sheet?.label ?? month}</div>
          <div className="text-2xl font-bold mt-1">{money(sheet?.totals.amount)}</div>
          <div className="text-xs text-muted-foreground mt-1">{sheet?.items.length ?? 0} employees</div>
        </div>
        <div className="rounded-xl border p-4">
          <div className="text-sm text-muted-foreground">Paid</div>
          <div className="text-2xl font-bold mt-1 text-emerald-600">{money(sheet?.totals.paid)}</div>
          <div className="text-xs text-muted-foreground mt-1">{sheet?.totals.paidCount ?? 0} paid</div>
        </div>
        <div className="rounded-xl border p-4">
          <div className="text-sm text-muted-foreground">Still to pay</div>
          <div className="text-2xl font-bold mt-1 text-amber-600">{money(sheet?.totals.due)}</div>
          <div className="text-xs text-muted-foreground mt-1">{sheet?.totals.dueCount ?? 0} due</div>
        </div>
      </div>

      {future && (
        <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
          {sheet?.label} has not started yet, so its salary cannot be paid. Only this month’s (or an older) salary can be paid. To give
          money now, use “Give advance” on the employee’s row (or the{" "}
          <a href="/advance-khata" className="font-medium underline">
            Advance Khata
          </a>
          ); it can be cut from a later salary.
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading && !sheet ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !sheet || sheet.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No active employees in {mode}. Add them on the Employees page.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead className="text-right">Salary</TableHead>
                    <TableHead className="text-right">Absence cut</TableHead>
                    <TableHead className="text-right">Overtime</TableHead>
                    <TableHead className="text-right">To pay</TableHead>
                    <TableHead className="text-right">Advance open</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sheet.items.map(i => (
                    <TableRow key={i.employeeId}>
                      <TableCell>
                        <div className="font-medium">{i.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {i.role} · {i.salaryType === "MONTHLY" ? "Monthly" : i.salaryType === "DAILY" ? "Daily" : "Weekly"}{" "}
                          {money(i.salaryAmount)}
                        </div>
                        {i.salaryType === "DAILY" && (
                          <div className="text-xs">
                            <div className="text-sky-600">
                              This month: {money(i.salaryAmount)} × {i.payableDays} day(s) = <b>{money(i.baseAmount)}</b>
                            </div>
                            <div className="text-muted-foreground">
                              Full month ({i.days} days) = {money(i.salaryAmount * i.days)}
                            </div>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{attendanceLine(i)}</div>
                        {i.lateDays > 0 && <div className="text-amber-600">Late {i.lateDays} day(s)</div>}
                        {i.extraPaidLeave > 0 && <div className="text-rose-600">{i.extraPaidLeave} leave over the limit</div>}
                      </TableCell>
                      <TableCell className="text-right">{money(i.baseAmount)}</TableCell>
                      <TableCell className="text-right text-rose-600">
                        {i.absentDeduction > 0 ? `−${money(i.absentDeduction)}` : "-"}
                        {i.unpaidDays > 0 && <div className="text-[11px] text-muted-foreground">{i.unpaidDays} day(s)</div>}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600">
                        {i.overtimeAmount > 0 ? `+${money(i.overtimeAmount)}` : "-"}
                        {i.overtimeMinutes > 0 && <div className="text-[11px] text-muted-foreground">{hours(i.overtimeMinutes)}</div>}
                      </TableCell>
                      <TableCell className="text-right font-semibold">{money(i.amount)}</TableCell>
                      <TableCell className={cn("text-right", i.advanceBalance > 0 ? "text-amber-600 font-medium" : "text-muted-foreground")}>
                        {i.advanceBalance > 0 ? money(i.advanceBalance) : "-"}
                        {i.advanceBalance > 0 && (
                          <div className="text-[11px] font-normal">
                            {i.advanceRequired > 0 ? (
                              <span className="text-rose-600">Must cut {money(i.advanceRequired)}</span>
                            ) : (
                              <span className="text-muted-foreground">{planLine(i) ?? "No cut plan"}</span>
                            )}
                            {isAdmin && (
                              <button type="button" className="ml-1 text-sky-600 underline" onClick={() => setPlanFor(i)}>
                                {i.advancePlan ? "Change" : "Set plan"}
                              </button>
                            )}
                          </div>
                        )}
                        <div className="mt-1 flex justify-end gap-2 text-[11px] font-normal">
                          <button type="button" className="text-amber-600 underline" onClick={() => setGiveFor(i)}>
                            Give advance
                          </button>
                          <a href="/advance-khata" className="text-muted-foreground underline">
                            Khata
                          </a>
                        </div>
                      </TableCell>
                      <TableCell>
                        {i.status === "DUE" && future ? (
                          <Badge variant="outline">Not started</Badge>
                        ) : i.status === "DUE" ? (
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setPaying(i)}>
                            Pay
                          </Button>
                        ) : i.status === "PAID" && i.payment ? (
                          <div className="flex items-center gap-1">
                            <div className="text-xs">
                              <Badge className="bg-emerald-600">Paid</Badge>
                              <div className="mt-1 text-muted-foreground whitespace-nowrap">
                                {format(new Date(i.payment.paidOn), "dd MMM")} · {i.payment.expenseNumber}
                              </div>
                              <div className="whitespace-nowrap">
                                In hand {money(i.payment.netPaid)}
                                {Number(i.payment.advanceDeduction) > 0 && (
                                  <span className="text-amber-600"> (advance −{money(i.payment.advanceDeduction)})</span>
                                )}
                              </div>
                            </div>
                            {isAdmin && (
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-600" title="Undo this payment" onClick={() => undo(i)}>
                                <Undo2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs">
                            <Badge variant="outline" className="border-emerald-600 text-emerald-700">
                              Paid in Expenses
                            </Badge>
                            <div className="mt-1 text-muted-foreground">
                              {money(i.expensePaid?.amount)} ({i.expensePaid?.count} entry)
                            </div>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Absence cut = salary ÷ {sheet?.days ?? 30} days × (absent + unpaid leave + ½ for half days + paid leave over {sheet?.quota ?? 2}
        /month). Days with no attendance marked are not cut. Daily wage = daily rate × (present + ½ for half days + paid leave within
        the limit). Every amount can be changed before paying. Future months cannot be paid.
      </p>

      <PayDialog item={paying} month={month} label={sheet?.label ?? month} mode={mode} onClose={() => setPaying(null)} onPaid={load} />
      <GiveAdvanceDialog item={giveFor} month={month} mode={mode} isAdmin={isAdmin} onClose={() => setGiveFor(null)} onSaved={load} />
      <AdvancePlanDialog item={planFor} month={month} mode={mode} onClose={() => setPlanFor(null)} onSaved={load} />
      <PayAllDialog open={payAll} items={due} month={month} label={sheet?.label ?? month} mode={mode} onClose={() => setPayAll(false)} onPaid={load} />
    </div>
  );
}

function useSettlement(open: boolean) {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [method, setMethod] = useState("CASH");
  const [accountId, setAccountId] = useState("");
  useEffect(() => {
    if (open) fetch("/api/advances/accounts").then(readJson).then(setAccounts).catch(() => undefined);
  }, [open]);
  const settlement = useMemo(() => filterSettlementAccounts(accounts, method, { includeSelectedId: accountId }), [accounts, method, accountId]);
  useEffect(() => {
    if (accountId && !settlement.some(a => a.id === accountId)) setAccountId("");
    else if (!accountId && settlement.length === 1) setAccountId(settlement[0].id);
  }, [settlement, accountId]);
  const picker = (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-2">
        <Label>Paid by</Label>
        <Command
          value={method}
          onValueChange={setMethod}
          options={[
            { value: "CASH", label: "Cash" },
            { value: "BANK", label: "Bank transfer" },
            { value: "ONLINE", label: "Online (JazzCash / EasyPaisa)" }
          ]}
        />
      </div>
      <div className="space-y-2">
        <Label>From account *</Label>
        <Command
          value={accountId}
          onValueChange={setAccountId}
          options={settlement.map(a => ({ value: a.id, label: formatAccountLabel(a) }))}
          placeholder="Cash or bank"
        />
      </div>
    </div>
  );
  return { method, accountId, picker };
}

function num(text: string) {
  const v = Number.parseFloat(text);
  return Number.isFinite(v) ? v : 0;
}

function PayDialog({
  item,
  month,
  label,
  mode,
  onClose,
  onPaid
}: {
  item: SheetItem | null;
  month: string;
  label: string;
  mode: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [base, setBase] = useState("");
  const [absent, setAbsent] = useState("");
  const [overtime, setOvertime] = useState("");
  const [cutChoice, setCutChoice] = useState<"yes" | "no" | null>(null);
  const [cut, setCut] = useState("");
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { method, accountId, picker } = useSettlement(!!item);
  const [reference, setReference] = useState("");

  useEffect(() => {
    if (!item) return;
    setBase(String(item.baseAmount));
    setAbsent(String(item.absentDeduction));
    setOvertime(String(item.overtimeAmount));
    setCutChoice(item.advanceRequired > 0 ? "yes" : item.advanceBalance > 0 ? null : "no");
    setCut(String(item.advanceRequired > 0 ? item.advanceRequired : Math.min(item.advanceBalance, item.gross)));
    setDate(today());
    setNotes("");
  }, [item]);

  if (!item) return null;
  const gross = Math.round((num(base) - num(absent) + num(overtime)) * 100) / 100;
  const advanceCut = cutChoice === "yes" ? num(cut) : 0;
  const hand = Math.round((gross - advanceCut) * 100) / 100;
  const hasAdvance = item.advanceBalance > 0;
  const required = item.advanceRequired;

  const pay = async () => {
    if (gross <= 0) return toast.error("Salary to pay must be more than zero");
    if (hasAdvance && cutChoice === null) return toast.error("Choose whether to cut the advance");
    if (advanceCut > item.advanceBalance + 0.005) return toast.error(`Only ${money(item.advanceBalance)} advance is open`);
    if (advanceCut > gross) return toast.error("Advance cut cannot be more than the salary");
    if (advanceCut < required - 0.005) return toast.error(`At least ${money(required)} advance must be cut this month (cut plan)`);
    if (kindsFor(method).length && !reference) return toast.error("Choose or enter the employee's account");
    if (!accountId) return toast.error("Choose the cash or bank account");
    setSaving(true);
    try {
      await send("/api/staff/salary/pay", "POST", {
        mode,
        month,
        employeeId: item.employeeId,
        baseAmount: num(base),
        absentDeduction: num(absent),
        overtimeAmount: num(overtime),
        advanceDeduction: advanceCut,
        paymentMethod: method,
        accountId,
        reference,
        date,
        notes: [notes.trim(), method !== "CASH" && reference ? `Paid to ${reference}` : ""].filter(Boolean).join(" · ")
      });
      toast.success(`${item.name}'s salary paid: ${money(hand)} in hand`);
      onPaid();
      onClose();
    } catch (error) {
      fail(error, "Could not pay the salary");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Pay salary · {item.name} · {label}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">{attendanceLine(item)}</div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Salary</Label>
              <Input type="number" value={base} onChange={e => setBase(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Absence cut</Label>
              <Input type="number" value={absent} onChange={e => setAbsent(e.target.value)} />
              {item.unpaidDays > 0 && <p className="text-[11px] text-muted-foreground">{item.unpaidDays} unpaid day(s)</p>}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Overtime / bonus</Label>
              <Input type="number" value={overtime} onChange={e => setOvertime(e.target.value)} />
              {item.overtimeMinutes > 0 && <p className="text-[11px] text-muted-foreground">{hours(item.overtimeMinutes)} extra</p>}
            </div>
          </div>

          {hasAdvance && (
            <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 space-y-3 dark:bg-amber-950/30">
              <p className="text-sm font-medium">
                {item.name} has {money(item.advanceBalance)} advance open.{" "}
                {required > 0 ? `Cut plan: at least ${money(required)} must be cut this month.` : "Cut it from this salary?"}
              </p>
              {item.advancePlan && <p className="text-[11px] text-muted-foreground">{planLine(item)}</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={cutChoice === "yes" ? "default" : "outline"}
                  className={cn(cutChoice === "yes" && "bg-amber-600 hover:bg-amber-700")}
                  onClick={() => setCutChoice("yes")}
                >
                  Yes, cut advance
                </Button>
                <Button
                  type="button"
                  variant={cutChoice === "no" ? "default" : "outline"}
                  disabled={required > 0}
                  title={required > 0 ? "The cut plan makes this month's cut compulsory" : undefined}
                  onClick={() => setCutChoice("no")}
                >
                  No, pay full salary
                </Button>
              </div>
              {cutChoice === "yes" && (
                <div className="space-y-1">
                  <Label className="text-xs">Cut from advance (PKR)</Label>
                  <Input type="number" value={cut} onChange={e => setCut(e.target.value)} />
                  <p className="text-[11px] text-muted-foreground">
                    Advance left after this: {money(Math.max(0, item.advanceBalance - advanceCut))}
                  </p>
                </div>
              )}
            </div>
          )}

          {picker}
          <TheirAccountPicker partyType="EMPLOYEE" partyId={item.employeeId} method={method} onChange={setReference} mode={mode} required />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Payment date</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Note</Label>
              <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional" />
            </div>
          </div>

          <div className="rounded-lg border p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span>Salary expense</span>
              <span className="font-medium">{money(gross)}</span>
            </div>
            {advanceCut > 0 && (
              <div className="flex justify-between text-amber-700">
                <span>Advance cut</span>
                <span>−{money(advanceCut)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1 text-base font-bold">
              <span>Give in hand</span>
              <span className="text-emerald-600">{money(hand)}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={pay} disabled={saving}>
              {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
              Pay {money(hand)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PayAllDialog({
  open,
  items,
  month,
  label,
  mode,
  onClose,
  onPaid
}: {
  open: boolean;
  items: SheetItem[];
  month: string;
  label: string;
  mode: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [cuts, setCuts] = useState<Record<string, string>>({});
  const [date, setDate] = useState(today());
  const [saving, setSaving] = useState(false);
  const { method, accountId, picker } = useSettlement(open);
  // Online / bank: each employee is paid to their default account of that kind.
  const [their, setTheir] = useState<Record<string, string>>({});
  const itemIds = items.map(i => i.employeeId).join(",");
  useEffect(() => {
    const kinds = kindsFor(method);
    if (!open || !kinds.length) {
      setTheir({});
      return;
    }
    let live = true;
    Promise.all(
      items.map(async i => {
        const list: PartyAccount[] = await fetch(`/api/party-accounts/employee/${i.employeeId}`).then(readJson).catch(() => []);
        const fit = list.filter(a => kinds.includes(a.kind));
        const pick = fit.find(a => a.isDefault) ?? fit[0] ?? list.find(a => a.isDefault) ?? list[0];
        return [i.employeeId, pick ? accountText(pick) : ""] as const;
      })
    ).then(rows => live && setTheir(Object.fromEntries(rows)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, method, itemIds]);

  useEffect(() => {
    if (open) {
      setCuts(Object.fromEntries(items.filter(i => i.advanceRequired > 0).map(i => [i.employeeId, String(i.advanceRequired)])));
      setDate(today());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cutOf = (i: SheetItem) => Math.min(num(cuts[i.employeeId] ?? "0"), i.advanceBalance, i.gross);
  const total = items.reduce((s, i) => s + i.gross, 0);
  const totalCut = items.reduce((s, i) => s + cutOf(i), 0);

  const payAll = async () => {
    if (!accountId) return toast.error("Choose the cash or bank account");
    if (kindsFor(method).length) {
      const missing = items.filter(i => !their[i.employeeId]);
      if (missing.length)
        return toast.error(`No payment account saved for: ${missing.map(i => i.name).join(", ")}. Add it on the Employees page or pay them one by one.`);
    }
    const short = items.find(i => cutOf(i) < i.advanceRequired - 0.005);
    if (short) return toast.error(`${short.name}: at least ${money(short.advanceRequired)} advance must be cut (cut plan)`);
    const withCut = items.filter(i => cutOf(i) > 0);
    const confirmText =
      `Pay ${items.length} salaries for ${label}: ${money(total)}` +
      (withCut.length ? `\nAdvance cut from: ${withCut.map(i => `${i.name} ${money(cutOf(i))}`).join(", ")}` : "\nNo advance will be cut.") +
      `\nIn hand: ${money(total - totalCut)}`;
    if (!window.confirm(confirmText)) return;
    setSaving(true);
    let done = 0;
    for (const i of items) {
      if (i.gross <= 0) continue;
      try {
        await send("/api/staff/salary/pay", "POST", {
          mode,
          month,
          employeeId: i.employeeId,
          baseAmount: i.baseAmount,
          absentDeduction: i.absentDeduction,
          overtimeAmount: i.overtimeAmount,
          advanceDeduction: cutOf(i),
          paymentMethod: method,
          accountId,
          reference: their[i.employeeId] || null,
          notes: their[i.employeeId] ? `Paid to ${their[i.employeeId]}` : undefined,
          date
        });
        done++;
      } catch (error) {
        fail(error, `Could not pay ${i.name}`);
      }
    }
    setSaving(false);
    toast.success(`${done} of ${items.length} salaries paid`);
    onPaid();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && !saving && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pay all due salaries · {label}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="text-right">Salary</TableHead>
                  <TableHead className="text-right">Advance open</TableHead>
                  <TableHead className="w-32">Cut advance</TableHead>
                  <TableHead className="text-right">In hand</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(i => (
                  <TableRow key={i.employeeId}>
                    <TableCell className="font-medium">
                      {i.name}
                      {kindsFor(method).length > 0 && (
                        <div className={cn("text-[11px] font-normal", their[i.employeeId] ? "text-muted-foreground" : "text-rose-600")}>
                          {their[i.employeeId] || "No account saved"}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{money(i.gross)}</TableCell>
                    <TableCell className="text-right text-amber-600">{i.advanceBalance > 0 ? money(i.advanceBalance) : "-"}</TableCell>
                    <TableCell>
                      {i.advanceBalance > 0 ? (
                        <>
                          <Input
                            type="number"
                            className="h-8"
                            value={cuts[i.employeeId] ?? ""}
                            placeholder="0"
                            onChange={e => setCuts(c => ({ ...c, [i.employeeId]: e.target.value }))}
                          />
                          {i.advanceRequired > 0 && <div className="text-[11px] text-rose-600">Min {money(i.advanceRequired)}</div>}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">No advance</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">{money(i.gross - cutOf(i))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            Absence cuts and overtime are taken from the sheet. To change one person’s amounts, close this and use their own Pay button.
          </p>
          {picker}
          <div className="space-y-1 w-48">
            <Label className="text-xs">Payment date</Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3 font-semibold">
            <span>Give in hand</span>
            <span className="text-emerald-600">{money(total - totalCut)}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={payAll} disabled={saving}>
              {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
              Pay {items.length} salaries
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Gives an advance through the Advance Khata (same entry as its "Give advance"), optionally with the cut plan.
function GiveAdvanceDialog({
  item,
  month,
  mode,
  isAdmin,
  onClose,
  onSaved
}: {
  item: SheetItem | null;
  month: string;
  mode: string;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [start, setStart] = useState("");
  const [installment, setInstallment] = useState("");
  const [saving, setSaving] = useState(false);
  const { method, accountId, picker } = useSettlement(!!item);
  const [reference, setReference] = useState("");

  useEffect(() => {
    if (!item) return;
    setAmount("");
    setDate(today());
    setNotes("");
    setStart(item.advancePlan?.startMonth ?? "");
    setInstallment(item.advancePlan && item.advancePlan.installment > 0 ? String(item.advancePlan.installment) : "");
  }, [item]);

  if (!item) return null;
  const value = num(amount);
  const after = item.advanceBalance + value;

  const save = async () => {
    if (value <= 0) return toast.error("Enter the advance amount");
    if (notes.trim().length < 3) return toast.error("Write a note saying what this advance is for");
    if (kindsFor(method).length && !reference) return toast.error("Choose or enter the employee's account");
    if (!accountId) return toast.error("Choose the cash or bank account");
    setSaving(true);
    try {
      await send("/api/advance-khata", "POST", {
        mode,
        partyType: "EMPLOYEE",
        partyId: item.employeeId,
        kind: "GIVE",
        amount: value,
        date,
        paymentMethod: method,
        accountId,
        theirAccount: method === "CASH" ? "Cash in hand" : reference,
        notes
      });
      if (isAdmin && start) {
        try {
          await send(`/api/staff/advance-plan/${item.employeeId}`, "PUT", { mode, startMonth: start, installment: num(installment), notes });
        } catch (error) {
          fail(error, "Advance saved, but the cut plan was not");
        }
      }
      toast.success(`${money(value)} advance given to ${item.name}`);
      onSaved();
      onClose();
    } catch (error) {
      fail(error, "Could not give the advance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Give advance · {item.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Saved in the Advance Khata. Already open: <span className="font-medium text-amber-600">{money(item.advanceBalance)}</span>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Amount (PKR) *</Label>
              <Input type="number" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>
          {picker}
          <TheirAccountPicker partyType="EMPLOYEE" partyId={item.employeeId} method={method} onChange={setReference} mode={mode} required />
          <div className="space-y-1">
            <Label className="text-xs">Note *</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. mother's treatment" />
          </div>
          {isAdmin && (
            <div className="rounded-lg border p-3 space-y-2">
              <p className="text-xs font-medium">Cut from salary (agreed with the employee)</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Start from month</Label>
                  <Input type="month" value={start} min={month} onChange={e => setStart(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Cut per month</Label>
                  <Input type="number" value={installment} onChange={e => setInstallment(e.target.value)} placeholder="Blank = all at once" />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {start
                  ? `From ${monthName(start)} the cut is compulsory on every salary until the advance is cleared.`
                  : "Leave blank to decide at each salary (you are asked every time)."}
              </p>
            </div>
          )}
          <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
            <span>Advance open after this</span>
            <span className="font-bold text-amber-600">{money(after)}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button className="flex-1 bg-amber-600 hover:bg-amber-700" onClick={save} disabled={saving}>
              {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
              Give {money(value)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AdvancePlanDialog({
  item,
  month,
  mode,
  onClose,
  onSaved
}: {
  item: SheetItem | null;
  month: string;
  mode: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start, setStart] = useState(month);
  const [installment, setInstallment] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setStart(item.advancePlan?.startMonth ?? month);
    setInstallment(item.advancePlan && item.advancePlan.installment > 0 ? String(item.advancePlan.installment) : "");
    setNotes(item.advancePlan?.notes ?? "");
  }, [item, month]);

  if (!item) return null;
  const perMonth = num(installment);
  const months = perMonth > 0 ? Math.ceil(item.advanceBalance / perMonth) : 1;

  const save = async (remove = false) => {
    if (!remove && !start) return toast.error("Choose the month the cut starts");
    setSaving(true);
    try {
      await send(`/api/staff/advance-plan/${item.employeeId}`, "PUT", {
        mode,
        startMonth: remove ? "" : start,
        installment: remove ? 0 : perMonth,
        notes
      });
      toast.success(remove ? "Cut plan removed" : "Cut plan saved");
      onSaved();
      onClose();
    } catch (error) {
      fail(error, "Could not save the cut plan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Advance cut plan · {item.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm">
            Open advance: <span className="font-semibold text-amber-600">{money(item.advanceBalance)}</span>. Agree with the employee when the
            cut starts. From that month the cut is compulsory on every salary until the advance is cleared; before it, you are asked each time.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Start cutting from *</Label>
              <Input type="month" value={start} onChange={e => setStart(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cut per month (PKR)</Label>
              <Input type="number" value={installment} onChange={e => setInstallment(e.target.value)} placeholder="Blank = all at once" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Note</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. agreed on phone" />
          </div>
          {start && (
            <div className="rounded-lg border bg-muted/30 p-3 text-xs">
              {perMonth > 0
                ? `${money(Math.min(perMonth, item.advanceBalance))} cut from ${monthName(start)} salary; about ${months} month(s) to clear.`
                : `The whole ${money(item.advanceBalance)} cut from ${monthName(start)} salary (or as much as the salary allows).`}
            </div>
          )}
          <div className="flex gap-2">
            {item.advancePlan && (
              <Button variant="outline" className="text-rose-600" onClick={() => save(true)} disabled={saving}>
                Remove plan
              </Button>
            )}
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => save()} disabled={saving}>
              {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
              Save plan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ attendance

type DayItem = {
  employeeId: string;
  name: string;
  role: string;
  status: string | null;
  leaveType: string | null;
  inTime: string | null;
  outTime: string | null;
  workedMinutes: number | null;
  lateMinutes: number | null;
  overtimeMinutes: number;
  source: string | null;
  inDistance: number | null;
  notes: string | null;
  dutyStart: string;
  dutyEnd: string;
  phoneLinked: boolean;
};

const STATUS: { key: string; short: string; label: string; className: string }[] = [
  { key: "PRESENT", short: "P", label: "Present", className: "bg-emerald-600 text-white border-emerald-600" },
  { key: "HALF_DAY", short: "½", label: "Half day", className: "bg-lime-500 text-white border-lime-500" },
  { key: "ABSENT", short: "A", label: "Absent", className: "bg-rose-600 text-white border-rose-600" },
  { key: "LEAVE", short: "L", label: "Leave", className: "bg-amber-500 text-white border-amber-500" },
  { key: "OFF", short: "Off", label: "Weekly off / holiday", className: "bg-slate-500 text-white border-slate-500" }
];

function AttendanceTab({ mode }: { mode: string }) {
  const [view, setView] = useState<"day" | "month">("day");
  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border p-1 w-fit">
        {(["day", "month"] as const).map(v => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={cn("rounded-md px-3 py-1 text-sm", view === v ? "bg-muted font-medium" : "text-muted-foreground")}
          >
            {v === "day" ? "Daily register" : "Month view"}
          </button>
        ))}
      </div>
      {view === "day" ? <DayRegister mode={mode} /> : <MonthRegister mode={mode} />}
    </div>
  );
}

function DayRegister({ mode }: { mode: string }) {
  const [date, setDate] = useState(today());
  const [data, setData] = useState<{ items: DayItem[]; counts: Record<string, number>; unmarked: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await readJson(await fetch(`/api/staff/attendance?mode=${encodeURIComponent(mode)}&date=${date}`)));
    } catch (error) {
      fail(error, "Could not load attendance");
    } finally {
      setLoading(false);
    }
  }, [mode, date]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (item: DayItem, change: Partial<DayItem>) => {
    const next = { ...item, ...change };
    try {
      await send("/api/staff/attendance", "PUT", {
        mode,
        date,
        employeeId: item.employeeId,
        status: next.status ?? "",
        leaveType: next.status === "LEAVE" ? next.leaveType ?? "PAID" : null,
        inTime: next.inTime ?? "",
        outTime: next.outTime ?? "",
        notes: next.notes ?? ""
      });
      load();
    } catch (error) {
      fail(error, "Could not save");
    }
  };

  const allPresent = async () => {
    if (!data?.unmarked) return;
    if (!window.confirm(`Mark ${data.unmarked} unmarked employee(s) present on ${format(new Date(date), "dd MMM yyyy")}?`)) return;
    try {
      const r = await send("/api/staff/attendance/all-present", "POST", { mode, date });
      toast.success(`${r.count} marked present`);
      load();
    } catch (error) {
      fail(error, "Could not mark");
    }
  };

  const shift = (days: number) => setDate(format(addDays(new Date(date), days), "yyyy-MM-dd"));
  const isFuture = date > today();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => shift(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} className="w-44" />
          <Button size="icon" variant="outline" onClick={() => shift(1)} disabled={date >= today()}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
          {!!data?.unmarked && !isFuture && (
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={allPresent}>
              <Check className="h-4 w-4 mr-2" /> Mark rest present ({data.unmarked})
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {STATUS.map(s => (
          <span key={s.key} className="rounded-full border px-3 py-1">
            {s.label}: <b>{data?.counts?.[s.key] ?? 0}</b>
          </span>
        ))}
        <span className="rounded-full border px-3 py-1 text-muted-foreground">
          Not marked: <b>{data?.unmarked ?? 0}</b>
        </span>
      </div>
      <Card>
        <CardContent className="p-0">
          {loading && !data ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No active employees in {mode}.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Time in</TableHead>
                    <TableHead>Time out</TableHead>
                    <TableHead>Worked</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map(i => (
                    <TableRow key={i.employeeId}>
                      <TableCell>
                        <div className="font-medium flex items-center gap-1">
                          {i.name}
                          {i.phoneLinked && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" aria-label="Phone check-in on" />}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {i.role} · duty {i.dutyStart}–{i.dutyEnd}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {STATUS.map(s => (
                            <button
                              key={s.key}
                              type="button"
                              title={s.label}
                              disabled={isFuture}
                              onClick={() => save(i, { status: i.status === s.key ? null : s.key })}
                              className={cn(
                                "h-8 min-w-8 rounded-md border px-2 text-xs font-semibold",
                                i.status === s.key ? s.className : "text-muted-foreground hover:bg-muted"
                              )}
                            >
                              {s.short}
                            </button>
                          ))}
                        </div>
                        {i.status === "LEAVE" && (
                          <div className="mt-1 flex gap-1">
                            {(["PAID", "UNPAID"] as const).map(t => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => save(i, { leaveType: t })}
                                className={cn(
                                  "rounded border px-2 py-0.5 text-[11px]",
                                  i.leaveType === t ? "border-amber-500 bg-amber-50 font-medium dark:bg-amber-950/30" : "text-muted-foreground"
                                )}
                              >
                                {t === "PAID" ? "Paid leave" : "Unpaid leave"}
                              </button>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {i.status === "PRESENT" || i.status === "HALF_DAY" ? (
                          <div>
                            <Input
                              type="time"
                              className="h-8 w-28"
                              defaultValue={i.inTime ?? ""}
                              key={`in-${i.employeeId}-${i.inTime}`}
                              onBlur={e => e.target.value !== (i.inTime ?? "") && save(i, { inTime: e.target.value || null })}
                            />
                            <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                              {i.source === "PHONE" && (
                                <span className="flex items-center gap-0.5 text-emerald-600">
                                  <Smartphone className="h-3 w-3" /> Phone
                                  {i.inDistance != null && (
                                    <>
                                      <MapPin className="h-3 w-3" />
                                      {i.inDistance} m
                                    </>
                                  )}
                                </span>
                              )}
                              {!!i.lateMinutes && <span className="text-amber-600">Late {hours(i.lateMinutes)}</span>}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {i.status === "PRESENT" || i.status === "HALF_DAY" ? (
                          <Input
                            type="time"
                            className="h-8 w-28"
                            defaultValue={i.outTime ?? ""}
                            key={`out-${i.employeeId}-${i.outTime}`}
                            onBlur={e => e.target.value !== (i.outTime ?? "") && save(i, { outTime: e.target.value || null })}
                          />
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {hours(i.workedMinutes)}
                        {i.overtimeMinutes > 0 && <div className="text-[11px] text-emerald-600">+{hours(i.overtimeMinutes)} extra</div>}
                      </TableCell>
                      <TableCell>
                        {i.status ? (
                          <Input
                            className="h-8 w-40"
                            defaultValue={i.notes ?? ""}
                            key={`note-${i.employeeId}-${i.notes}`}
                            placeholder="Note"
                            onBlur={e => e.target.value !== (i.notes ?? "") && save(i, { notes: e.target.value })}
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Click a letter to mark, click it again to clear. P = present, ½ = half day, A = absent, L = leave, Off = weekly off or holiday (paid).
      </p>
    </div>
  );
}

function MonthRegister({ mode }: { mode: string }) {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<{
    label: string;
    days: number;
    employees: { id: string; name: string; role: string }[];
    marks: { employeeId: string; day: number; status: string; leaveType: string | null; source: string }[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/staff/attendance/month?mode=${encodeURIComponent(mode)}&month=${month}`)
      .then(readJson)
      .then(setData)
      .catch(error => fail(error, "Could not load the month"));
  }, [mode, month]);

  const byKey = useMemo(() => new Map((data?.marks ?? []).map(m => [`${m.employeeId}:${m.day}`, m])), [data]);
  const days = Array.from({ length: data?.days ?? 0 }, (_, i) => i + 1);
  const [y, m] = month.split("-").map(Number);
  return (
    <div className="space-y-3">
      <MonthPicker value={month} onChange={setMonth} />
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b">
                <th className="sticky left-0 bg-background p-2 text-left font-medium">Employee</th>
                {days.map(d => {
                  const sunday = new Date(y, m - 1, d).getDay() === 0;
                  return (
                    <th key={d} className={cn("p-1 text-center font-normal w-7", sunday && "text-rose-500")}>
                      {d}
                    </th>
                  );
                })}
                <th className="p-2 text-center">P</th>
                <th className="p-2 text-center">A</th>
                <th className="p-2 text-center">L</th>
              </tr>
            </thead>
            <tbody>
              {(data?.employees ?? []).map(e => {
                const marks = days.map(d => byKey.get(`${e.id}:${d}`));
                const count = (s: string) => marks.filter(x => x?.status === s).length;
                return (
                  <tr key={e.id} className="border-b">
                    <td className="sticky left-0 bg-background p-2 font-medium whitespace-nowrap">{e.name}</td>
                    {marks.map((x, idx) => {
                      const s = STATUS.find(st => st.key === x?.status);
                      return (
                        <td key={idx} className="p-0.5 text-center">
                          {s ? (
                            <span
                              title={`${s.label}${x?.leaveType ? ` (${x.leaveType.toLowerCase()})` : ""}${x?.source === "PHONE" ? " · phone" : ""}`}
                              className={cn("inline-block w-6 rounded py-0.5 text-[10px] font-semibold", s.className)}
                            >
                              {x?.status === "LEAVE" && x.leaveType === "UNPAID" ? "U" : s.short === "Off" ? "O" : s.short}
                            </span>
                          ) : (
                            <span className="text-muted-foreground/40">·</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-2 text-center font-semibold text-emerald-600">{count("PRESENT")}</td>
                    <td className="p-2 text-center font-semibold text-rose-600">{count("ABSENT")}</td>
                    <td className="p-2 text-center font-semibold text-amber-600">{count("LEAVE")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">P present · ½ half day · A absent · L paid leave · U unpaid leave · O off. Sundays in red.</p>
    </div>
  );
}

// ------------------------------------------------------------------ leaves

function LeavesTab({ mode }: { mode: string }) {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<{
    quota: number;
    items: { id: string; employeeId: string; name: string; date: string; leaveType: string; reason: string | null }[];
    summary: { employeeId: string; name: string; paid: number; unpaid: number; quota: number; overQuota: number }[];
  } | null>(null);
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ employeeId: "", from: today(), to: today(), leaveType: "PAID", reason: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/staff/leaves?mode=${encodeURIComponent(mode)}&month=${month}`)
      .then(readJson)
      .then(setData)
      .catch(error => fail(error, "Could not load leaves"));
  }, [mode, month]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch(`/api/staff/config?mode=${encodeURIComponent(mode)}`)
      .then(readJson)
      .then(d => setEmployees(d.employees))
      .catch(() => undefined);
  }, [mode]);

  const add = async () => {
    if (!form.employeeId) return toast.error("Choose the employee");
    setSaving(true);
    try {
      const r = await send("/api/staff/leaves", "POST", { mode, ...form, to: form.to || form.from });
      toast.success(`${r.days} day(s) of leave added`);
      setForm(f => ({ ...f, reason: "" }));
      load();
    } catch (error) {
      fail(error, "Could not add leave");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: { employeeId: string; name: string; date: string }) => {
    if (!window.confirm(`Remove ${item.name}'s leave on ${format(new Date(item.date), "dd MMM yyyy")}?`)) return;
    try {
      await send("/api/staff/attendance", "PUT", { mode, employeeId: item.employeeId, date: item.date, status: "" });
      load();
    } catch (error) {
      fail(error, "Could not remove. Future days can only be removed on their day.");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Add leave</CardTitle>
          <CardDescription>
            Paid leave is not cut from salary (up to {data?.quota ?? 2} days a month). Unpaid leave is cut like an absent day.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-6 items-end">
            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs">Employee</Label>
              <Command
                value={form.employeeId}
                onValueChange={v => setForm(f => ({ ...f, employeeId: v }))}
                options={employees.map(e => ({ value: e.id, label: e.name }))}
                placeholder="Select employee"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input type="date" value={form.from} onChange={e => setForm(f => ({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input type="date" value={form.to} min={form.from} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Type</Label>
              <Command
                value={form.leaveType}
                onValueChange={v => setForm(f => ({ ...f, leaveType: v }))}
                options={[
                  { value: "PAID", label: "Paid leave" },
                  { value: "UNPAID", label: "Unpaid leave" }
                ]}
              />
            </div>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={add} disabled={saving}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
            <div className="space-y-1 md:col-span-6">
              <Input value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} placeholder="Reason (optional), e.g. sick, family wedding" />
            </div>
          </div>
        </CardContent>
      </Card>

      <MonthPicker value={month} onChange={setMonth} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Leave this month</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!data?.summary.length ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No leave this month.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Unpaid</TableHead>
                    <TableHead>Limit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.summary.map(s => (
                    <TableRow key={s.employeeId}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-right">{s.paid}</TableCell>
                      <TableCell className="text-right">{s.unpaid}</TableCell>
                      <TableCell className="text-xs">
                        {s.overQuota > 0 ? (
                          <span className="text-rose-600">{s.overQuota} over the limit (cut from salary)</span>
                        ) : (
                          <span className="text-muted-foreground">{Math.max(0, s.quota - s.paid)} paid day(s) left</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Leave days</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!data?.items.length ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nothing yet.</p>
            ) : (
              <Table>
                <TableBody>
                  {data.items.map(i => (
                    <TableRow key={i.id}>
                      <TableCell className="whitespace-nowrap">{format(new Date(i.date), "EEE dd MMM")}</TableCell>
                      <TableCell className="font-medium">{i.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={i.leaveType === "UNPAID" ? "border-rose-500 text-rose-600" : "border-amber-500 text-amber-600"}>
                          {i.leaveType === "UNPAID" ? "Unpaid" : "Paid"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{i.reason}</TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-600" onClick={() => remove(i)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ settings

type StaffEmployee = {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  dutyStart: string | null;
  dutyEnd: string | null;
  overtimeRate: number;
  token: string | null;
  phoneLinked: boolean;
};

function waPhone(phone: string | null) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return "92" + digits.slice(1);
  return digits.length === 10 ? "92" + digits : digits;
}

function SettingsTab({ mode }: { mode: string }) {
  const [config, setConfig] = useState<any>(null);
  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/staff/config?mode=${encodeURIComponent(mode)}`)
      .then(readJson)
      .then(d => {
        setConfig(d.config);
        setEmployees(d.employees);
      })
      .catch(error => fail(error, "Could not load settings"));
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async () => {
    setSaving(true);
    try {
      await send("/api/staff/config", "PUT", { ...config, mode });
      toast.success("Settings saved");
      load();
    } catch (error) {
      fail(error, "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const useHere = () => {
    if (!navigator.geolocation) return toast.error("This browser cannot read location");
    toast.message("Reading location… stand at the work place");
    navigator.geolocation.getCurrentPosition(
      p => {
        setConfig((c: any) => ({ ...c, lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) }));
        toast.success(`Location found (±${Math.round(p.coords.accuracy)} m). Press Save.`);
      },
      () => toast.error("Location not allowed or not found. Use https and allow location."),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  if (!config) return <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />;
  const set = (key: string, value: unknown) => setConfig((c: any) => ({ ...c, [key]: value }));
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Duty and leave rules</CardTitle>
          <CardDescription>Used for late marks, overtime and salary cuts. Each employee can have their own duty time below.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs">Duty starts</Label>
              <Input type="time" value={config.dutyStart} onChange={e => set("dutyStart", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Duty ends</Label>
              <Input type="time" value={config.dutyEnd} onChange={e => set("dutyEnd", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Late after (minutes)</Label>
              <Input type="number" value={config.graceMinutes} onChange={e => set("graceMinutes", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Paid leaves per month</Label>
              <Input type="number" value={config.paidLeaves} onChange={e => set("paidLeaves", e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Work place location (for phone check-in)
          </CardTitle>
          <CardDescription>Stand at the shop/farm and press “Use my location”. Phone check-ins then show how far away the employee was.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <Button variant="outline" onClick={useHere}>
              <MapPin className="h-4 w-4 mr-2" /> Use my location
            </Button>
            <div className="text-sm">
              {config.lat != null ? (
                <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${config.lat},${config.lng}`}>
                  {config.lat}, {config.lng}
                </a>
              ) : (
                <span className="text-muted-foreground">Not set</span>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Allowed distance (m)</Label>
              <Input type="number" className="w-28" value={config.radiusM} onChange={e => set("radiusM", e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!config.requireLocation}
                disabled={config.lat == null}
                onChange={e => set("requireLocation", e.target.checked)}
              />
              Only allow check-in at the work place
            </label>
            {config.lat != null && (
              <Button variant="ghost" size="sm" onClick={() => setConfig((c: any) => ({ ...c, lat: null, lng: null, requireLocation: false }))}>
                Clear
              </Button>
            )}
          </div>
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={saveConfig} disabled={saving}>
            {saving && <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Fingerprint className="h-4 w-4" /> Employees: duty time, overtime and phone check-in
          </CardTitle>
          <CardDescription>
            Send each employee their check-in link on WhatsApp. They open it on their own phone, link it once with their fingerprint, then
            tap Check In / Check Out every day. The link only works on the phone that was linked.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Own duty time</TableHead>
                <TableHead>Overtime per hour</TableHead>
                <TableHead>Check-in link</TableHead>
                <TableHead>Phone</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map(e => (
                <EmployeeSettingRow key={e.id} employee={e} mode={mode} config={config} onChanged={load} />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function EmployeeSettingRow({ employee, mode, config, onChanged }: { employee: StaffEmployee; mode: string; config: any; onChanged: () => void }) {
  const [start, setStart] = useState(employee.dutyStart ?? "");
  const [end, setEnd] = useState(employee.dutyEnd ?? "");
  const [rate, setRate] = useState(String(employee.overtimeRate || ""));
  const dirty = start !== (employee.dutyStart ?? "") || end !== (employee.dutyEnd ?? "") || num(rate) !== Number(employee.overtimeRate || 0);
  const link = employee.token ? `${window.location.origin}/a/${employee.token}` : null;

  const save = async () => {
    try {
      await send(`/api/staff/employee/${employee.id}`, "PUT", { mode, dutyStart: start, dutyEnd: end, overtimeRate: num(rate) });
      toast.success(`${employee.name} saved`);
      onChanged();
    } catch (error) {
      fail(error, "Could not save");
    }
  };

  const makeLink = async () => {
    if (employee.token && !window.confirm("Make a new link? The old link will stop working (the linked phone stays linked).")) return;
    try {
      await send(`/api/staff/employee/${employee.id}/link`, "POST", { mode });
      onChanged();
    } catch (error) {
      fail(error, "Could not make the link");
    }
  };

  const resetPhone = async () => {
    if (!window.confirm(`Unlink ${employee.name}'s phone? They must open their link and link the new phone again.`)) return;
    try {
      await send(`/api/staff/employee/${employee.id}/phone?mode=${encodeURIComponent(mode)}`, "DELETE");
      toast.success("Phone unlinked");
      onChanged();
    } catch (error) {
      fail(error, "Could not reset");
    }
  };

  const message = link
    ? `السلام علیکم ${employee.name}،\nحاضری لگانے کے لیے یہ لنک اپنے فون میں کھولیں:\n${link}\nپہلی بار "Link this phone" دبا کر اپنا فنگر پرنٹ لگائیں۔ پھر روز ڈیوٹی پر "Check In" اور جاتے وقت "Check Out" دبائیں۔`
    : "";
  const phone = waPhone(employee.phone);
  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">{employee.name}</div>
        <div className="text-xs text-muted-foreground">{employee.role}</div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Input type="time" className="h-8 w-28" value={start} onChange={e => setStart(e.target.value)} title={`Default ${config.dutyStart}`} />
          <span>–</span>
          <Input type="time" className="h-8 w-28" value={end} onChange={e => setEnd(e.target.value)} title={`Default ${config.dutyEnd}`} />
        </div>
        {!start && !end && <div className="text-[11px] text-muted-foreground">Uses {config.dutyStart}–{config.dutyEnd}</div>}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Input type="number" className="h-8 w-24" value={rate} placeholder="0 = none" onChange={e => setRate(e.target.value)} />
          {dirty && (
            <Button size="sm" onClick={save}>
              Save
            </Button>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant="outline" onClick={makeLink}>
            <Link2 className="h-3.5 w-3.5 mr-1" /> {link ? "New link" : "Make link"}
          </Button>
          {link && (
            <>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                title="Copy link"
                onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"))}
              >
                <Copy className="h-4 w-4" />
              </Button>
              {phone && (
                <a href={whatsappLink(phone, message)} target="_blank" rel="noreferrer" title="Send on WhatsApp">
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600">
                    <MessageCircle className="h-4 w-4" />
                  </Button>
                </a>
              )}
            </>
          )}
        </div>
      </TableCell>
      <TableCell>
        {employee.phoneLinked ? (
          <div className="flex items-center gap-1">
            <Badge className="bg-emerald-600">
              <Fingerprint className="h-3 w-3 mr-1" /> Linked
            </Badge>
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={resetPhone}>
              Reset
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Not linked</span>
        )}
      </TableCell>
    </TableRow>
  );
}
