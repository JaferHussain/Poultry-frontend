// The ledger a customer or vendor opens from the link in their SMS/WhatsApp message (/l/<token>). No login.
import { format, startOfMonth, startOfYear, subMonths } from "date-fns";
import { Download, LoaderCircle, Share2, Phone } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  balanceText,
  buildLedgerPdf,
  canSharePdfFiles,
  ledgerFileName,
  rupees,
  sharePdfFile,
  type PublicLedger
} from "@/lib/messaging";
import { cn } from "@/lib/utils";

type Period = "month" | "3months" | "year" | "all";

const PERIODS: { key: Period; label: string }[] = [
  { key: "month", label: "This month" },
  { key: "3months", label: "3 months" },
  { key: "year", label: "This year" },
  { key: "all", label: "All" }
];

function rangeFor(period: Period) {
  const ymd = (d: Date) => format(d, "yyyy-MM-dd");
  const now = new Date();
  switch (period) {
    case "month":
      return { fromDate: ymd(startOfMonth(now)), toDate: ymd(now) };
    case "3months":
      return { fromDate: ymd(startOfMonth(subMonths(now, 2))), toDate: ymd(now) };
    case "year":
      return { fromDate: ymd(startOfYear(now)), toDate: ymd(now) };
    default:
      return { fromDate: "", toDate: "" };
  }
}

export default function PublicLedgerPage({ token }: { token: string }) {
  const [period, setPeriod] = useState<Period>("3months");
  const [ledger, setLedger] = useState<PublicLedger | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const canShare = useMemo(() => canSharePdfFiles(), []);

  const load = useCallback(async () => {
    setLoading(true);
    const { fromDate, toDate } = rangeFor(period);
    const query = new URLSearchParams();
    if (fromDate) query.set("fromDate", fromDate);
    if (toDate) query.set("toDate", toDate);
    try {
      const response = await fetch(`/api/public/ledger/${encodeURIComponent(token)}?${query}`, { cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Could not load the ledger. Please try again.");
      setLedger(data);
      setError(null);
      document.title = `${data.party.name} – ${data.company.name}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [period, token]);

  useEffect(() => {
    load();
  }, [load]);

  const download = () => {
    if (ledger) buildLedgerPdf(ledger).save(ledgerFileName(ledger));
  };

  const share = async () => {
    if (!ledger) return;
    try {
      const shared = await sharePdfFile(buildLedgerPdf(ledger), ledgerFileName(ledger), `${ledger.company.name} – account statement`);
      if (!shared) download();
    } catch {
      // share sheet closed
    }
  };

  if (error && !ledger) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-2">
            <h1 className="text-xl font-semibold">Link not available</h1>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!ledger) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const customer = ledger.party.type === "CUSTOMER";
  const current = ledger.currentBalance;
  // Amber when the customer has an amount to pay; green for advances and amounts owed to a vendor.
  const owes = current.amount > 0 && current.label === "Balance due";

  return (
    <div className="min-h-screen bg-muted/30 pb-10">
      <header className="bg-linear-to-r from-emerald-600 to-teal-600 text-white">
        <div className="max-w-4xl mx-auto px-4 py-5">
          <h1 className="text-xl font-bold">{ledger.company.name}</h1>
          {(ledger.company.phone || ledger.company.address) && (
            <p className="text-sm text-white/85 mt-0.5 flex flex-wrap gap-x-3">
              {ledger.company.phone && (
                <a href={`tel:${ledger.company.phone}`} className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
                  <Phone className="h-3.5 w-3.5" />
                  {ledger.company.phone}
                </a>
              )}
              {ledger.company.address && <span>{ledger.company.address}</span>}
            </p>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 -mt-1 space-y-4">
        <Card className="mt-4">
          <CardContent className="p-5 space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">{customer ? "Customer" : "Vendor"} account statement</p>
              <h2 className="text-2xl font-bold">{ledger.party.name}</h2>
              {ledger.showMode && <p className="text-sm text-muted-foreground">{ledger.modeLabel}</p>}
            </div>
            <div
              className={cn(
                "rounded-xl p-4",
                current.amount === 0
                  ? "bg-muted"
                  : owes
                    ? "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                    : "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
              )}
            >
              <p className="text-sm font-medium">{current.amount === 0 ? "Balance" : current.label}</p>
              <p className="text-3xl font-bold tracking-tight">{current.amount === 0 ? "Settled" : rupees(current.amount)}</p>
              <p className="text-xs opacity-75 mt-1">As of {format(new Date(ledger.generatedAt), "dd MMM yyyy, hh:mm a")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={download} className="h-11 flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700">
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </Button>
              {canShare && (
                <Button variant="outline" onClick={share} className="h-11 flex-1 sm:flex-none">
                  <Share2 className="h-4 w-4 mr-2" />
                  Share PDF
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {PERIODS.map(p => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium border whitespace-nowrap transition-colors",
                period === p.key ? "bg-emerald-600 text-white border-emerald-600" : "bg-background hover:bg-muted"
              )}
            >
              {p.label}
            </button>
          ))}
          {loading && <LoaderCircle className="h-5 w-5 animate-spin text-emerald-600 self-center ml-1" />}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Summary label="Total bills" value={rupees(ledger.totals.bill)} />
          <Summary label={customer ? "Total paid" : "Paid to you"} value={rupees(ledger.totals.paid)} />
          <Summary label="Weight" value={`${ledger.totals.weightKg.toLocaleString("en-PK", { maximumFractionDigits: 3 })} kg`} />
        </div>

        {ledger.fromDate && (
          <div className="flex justify-between text-sm px-1">
            <span className="text-muted-foreground">Opening balance</span>
            <span className="font-medium">{balanceText(ledger, ledger.openingBalance)}</span>
          </div>
        )}

        {ledger.entries.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">No transactions in this period.</CardContent>
          </Card>
        ) : (
          <>
            {/* Phones: one card per entry */}
            <div className="space-y-2 md:hidden">
              {[...ledger.entries].reverse().map(e => (
                <Card key={e.id}>
                  <CardContent className="p-3">
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-medium">{e.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(e.date + "T12:00:00"), "dd MMM yyyy")}
                          {e.number ? ` · ${e.number}` : ""}
                        </p>
                        {e.weightKg != null && (
                          <p className="text-xs text-muted-foreground">
                            {e.weightKg.toLocaleString("en-PK", { maximumFractionDigits: 3 })} kg
                            {e.ratePerKg != null ? ` × ${rupees(e.ratePerKg)}` : ""}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        {e.bill > 0 && <p className="font-semibold">{rupees(e.bill)}</p>}
                        {e.paid > 0 && <p className="font-semibold text-emerald-600">− {rupees(e.paid)}</p>}
                        <p className="text-xs text-muted-foreground">Bal: {balanceText(ledger, e.balance)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {/* Larger screens: table */}
            <Card className="hidden md:block overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Details</th>
                    <th className="p-3">Ref</th>
                    <th className="p-3 text-right">Weight</th>
                    <th className="p-3 text-right">Rate</th>
                    <th className="p-3 text-right">Bill</th>
                    <th className="p-3 text-right">{customer ? "Paid" : "Paid to you"}</th>
                    <th className="p-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.entries.map(e => (
                    <tr key={e.id} className="border-t">
                      <td className="p-3 whitespace-nowrap">{format(new Date(e.date + "T12:00:00"), "dd MMM yyyy")}</td>
                      <td className="p-3">{e.description}</td>
                      <td className="p-3 text-muted-foreground">{e.number}</td>
                      <td className="p-3 text-right">
                        {e.weightKg != null ? e.weightKg.toLocaleString("en-PK", { maximumFractionDigits: 3 }) : ""}
                      </td>
                      <td className="p-3 text-right">{e.ratePerKg != null ? e.ratePerKg.toLocaleString("en-PK") : ""}</td>
                      <td className="p-3 text-right">{e.bill ? rupees(e.bill) : ""}</td>
                      <td className="p-3 text-right text-emerald-600">{e.paid ? rupees(e.paid) : ""}</td>
                      <td className="p-3 text-right font-medium whitespace-nowrap">{balanceText(ledger, e.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        )}
        {ledger.truncated && (
          <p className="text-xs text-muted-foreground text-center">Only the first 3,000 entries are shown. Choose a shorter period.</p>
        )}
        <p className="text-xs text-muted-foreground text-center pt-2">
          This statement is private to you. Please contact {ledger.company.name} if anything looks wrong.
        </p>
      </main>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-3">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-sm font-semibold mt-0.5 break-words">{value}</p>
      </CardContent>
    </Card>
  );
}
