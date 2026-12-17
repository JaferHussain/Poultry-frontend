// Today's Ledgers: every customer and vendor whose ledger had activity on a day (new, edited or deleted entries),
// so the ledger can be shared with each of them at the end of the day. Shared ones get a tick.
import { format } from "date-fns";
import { BookOpenCheck, CheckCircle2, LoaderCircle, Phone, RefreshCw, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Link from "@/components/link";
import { ShareLedgerDialog } from "@/components/share-ledger-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { cn, formatCurrency } from "@/lib/utils";

type Item = {
  partyType: "CUSTOMER" | "VENDOR";
  partyId: string;
  name: string;
  phones: string[] | null;
  activity: string[];
  balanceLabel: string;
  balance: number;
  sharedAt: string | null;
};

type Report = { mode: string; date: string; items: Item[]; shared: number };

const today = () => format(new Date(), "yyyy-MM-dd");

function balanceText(item: Item) {
  if (Math.abs(item.balance) < 0.005) return "Settled";
  switch (item.balanceLabel) {
    case "Balance due":
      return `${formatCurrency(item.balance)} due`;
    case "Balance payable to you":
      return `${formatCurrency(item.balance)} we owe`;
    case "Your advance with us":
      return `${formatCurrency(item.balance)} their advance`;
    case "Advance paid to you":
      return `${formatCurrency(item.balance)} our advance`;
    default:
      return formatCurrency(item.balance);
  }
}

export default function TodayLedgersClient() {
  const { mode } = useBusinessMode();
  const [date, setDate] = useState(today());
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "SHARED">("ALL");
  const [share, setShare] = useState<Item | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/today-ledgers?mode=${encodeURIComponent(mode)}&date=${encodeURIComponent(date)}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Could not load today's ledgers");
      setReport(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load today's ledgers");
    } finally {
      setLoading(false);
    }
  }, [mode, date]);

  useEffect(() => {
    load();
  }, [load]);

  const mark = useCallback(
    async (item: Item, shared: boolean) => {
      // Show the tick at once; the server keeps it for this day.
      setReport(previous =>
        previous && {
          ...previous,
          items: previous.items.map(i =>
            i.partyType === item.partyType && i.partyId === item.partyId
              ? { ...i, sharedAt: shared ? new Date().toISOString() : null }
              : i
          )
        }
      );
      try {
        const response = await fetch("/api/today-ledgers/shared", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ partyType: item.partyType, partyId: item.partyId, date, shared })
        });
        if (!response.ok) throw new Error();
        window.dispatchEvent(new Event("today-ledgers-changed"));
      } catch {
        toast.error("Could not save the shared mark");
        load();
      }
    },
    [date, load]
  );

  const items = (report?.items ?? []).filter(
    i => filter === "ALL" || (filter === "SHARED" ? !!i.sharedAt : !i.sharedAt)
  );
  const total = report?.items.length ?? 0;
  const sharedCount = report?.items.filter(i => i.sharedAt).length ?? 0;
  const isToday = date === today();

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpenCheck className="h-6 w-6 text-emerald-600" /> Today&apos;s Ledgers
          </h1>
          <p className="text-sm text-muted-foreground">
            Customers and vendors whose ledger changed {isToday ? "today" : `on ${format(new Date(date), "dd MMM yyyy")}`} in{" "}
            {mode}. Share each ledger at the end of the day.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={date}
            max={today()}
            onChange={e => e.target.value && setDate(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Ledgers changed" value={total} hint="Any entry added, edited or deleted" active={filter === "ALL"} onClick={() => setFilter("ALL")} />
        <SummaryCard
          title="Still to share"
          value={total - sharedCount}
          hint="Not shared yet"
          tone="amber"
          active={filter === "PENDING"}
          onClick={() => setFilter(filter === "PENDING" ? "ALL" : "PENDING")}
        />
        <SummaryCard
          title="Shared"
          value={sharedCount}
          hint="Ledger sent or shared"
          tone="emerald"
          active={filter === "SHARED"}
          onClick={() => setFilter(filter === "SHARED" ? "ALL" : "SHARED")}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {filter === "ALL" ? "Everyone" : filter === "PENDING" ? "Still to share" : "Shared"}
          </CardTitle>
          <CardDescription>
            Click Share to send their ledger. It is ticked as shared when you send, copy or download it. Click a name to open the
            ledger.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading && !report ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {total === 0 ? `No ledger changed ${isToday ? "today" : "on this day"} in ${mode}.` : "Nothing here."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>What happened</TableHead>
                    <TableHead className="text-right">Balance now</TableHead>
                    <TableHead className="hidden md:table-cell">Phone</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => {
                    const phone = item.phones?.find(p => p && p.trim());
                    return (
                      <TableRow key={item.partyType + item.partyId} className={cn(item.sharedAt && "bg-emerald-50/40 dark:bg-emerald-950/10")}>
                        <TableCell className="font-medium">
                          <Link
                            href={`/ledger?${item.partyType === "CUSTOMER" ? "customerId" : "vendorId"}=${item.partyId}`}
                            className="text-primary hover:underline"
                            title="Open ledger"
                          >
                            {item.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              item.partyType === "CUSTOMER"
                                ? "border-emerald-300 text-emerald-700 dark:text-emerald-400"
                                : "border-amber-300 text-amber-700 dark:text-amber-400"
                            )}
                          >
                            {item.partyType === "CUSTOMER" ? "Customer" : "Vendor"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{item.activity.join(", ")}</TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap">{balanceText(item)}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          {phone ? (
                            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                              <Phone className="h-3.5 w-3.5" /> {phone}
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">No number</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {item.sharedAt ? (
                              <button
                                type="button"
                                onClick={() => mark(item, false)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                                title={`Shared at ${format(new Date(item.sharedAt), "h:mm a")}. Click to undo.`}
                              >
                                <CheckCircle2 className="h-4 w-4" /> Shared
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => mark(item, true)}
                                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                                title="Mark as shared without sending from here"
                              >
                                Mark shared
                              </button>
                            )}
                            <Button size="sm" variant={item.sharedAt ? "outline" : "default"} onClick={() => setShare(item)}>
                              <Share2 className="h-4 w-4 mr-1.5" /> Share
                            </Button>
                          </div>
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

      <ShareLedgerDialog
        open={!!share}
        onOpenChange={open => !open && setShare(null)}
        partyType={share?.partyType === "VENDOR" ? "vendor" : "customer"}
        partyId={share?.partyId ?? null}
        partyName={share?.name}
        onShared={() => share && !share.sharedAt && mark(share, true)}
      />
    </div>
  );
}

function SummaryCard({
  title,
  value,
  hint,
  tone,
  active,
  onClick
}: {
  title: string;
  value: number;
  hint: string;
  tone?: "amber" | "emerald";
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors hover:bg-muted/50",
        active && "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/20"
      )}
    >
      <div className="text-sm text-muted-foreground">{title}</div>
      <div
        className={cn(
          "text-2xl font-bold mt-1",
          tone === "amber" && value > 0 && "text-amber-600",
          tone === "emerald" && "text-emerald-600"
        )}
      >
        {value}
      </div>
      <div className="text-xs text-muted-foreground mt-1">{hint}</div>
    </button>
  );
}
