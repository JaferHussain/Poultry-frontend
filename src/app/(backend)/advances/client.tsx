// Advances: customers who paid ahead (money we hold for them) and vendors we paid ahead (money they hold for us),
// in the current mode. Used later with "Use advance" on a sale or purchase.
import { format } from "date-fns";
import { LoaderCircle, Phone, RefreshCw, Share2, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Link from "@/components/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShareLedgerDialog } from "@/components/share-ledger-dialog";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { cn, formatCurrency } from "@/lib/utils";

type Item = {
  partyType: "CUSTOMER" | "VENDOR";
  partyId: string;
  name: string;
  phones: string[] | null;
  amount: number;
  lastDate: string | null;
};

type Report = { mode: string; items: Item[]; totalFromCustomers: number; totalToVendors: number };

export default function AdvancesClient() {
  const { mode } = useBusinessMode();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "CUSTOMER" | "VENDOR">("ALL");
  const [share, setShare] = useState<Item | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/advances?mode=${encodeURIComponent(mode)}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Could not load advances");
      setReport(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load advances");
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const items = (report?.items ?? []).filter(i => filter === "ALL" || i.partyType === filter);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="h-6 w-6 text-blue-600" /> Advances
          </h1>
          <p className="text-sm text-muted-foreground">
            Money paid ahead in {mode}. Use it on the next sale or purchase with &ldquo;Use advance&rdquo;.
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Advances from customers"
          hint="Customers paid us ahead: we owe them goods"
          amount={report?.totalFromCustomers ?? 0}
          active={filter === "CUSTOMER"}
          onClick={() => setFilter(filter === "CUSTOMER" ? "ALL" : "CUSTOMER")}
        />
        <SummaryCard
          title="Advances to vendors"
          hint="We paid vendors ahead: they owe us goods"
          amount={report?.totalToVendors ?? 0}
          active={filter === "VENDOR"}
          onClick={() => setFilter(filter === "VENDOR" ? "ALL" : "VENDOR")}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {filter === "ALL" ? "Everyone with an advance" : filter === "CUSTOMER" ? "Customers" : "Vendors"}
          </CardTitle>
          <CardDescription>Highest first. Share their ledger or call them from here.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading && !report ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No advances in {mode}.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Advance</TableHead>
                    <TableHead className="hidden md:table-cell">Last entry</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => {
                    const phone = item.phones?.find(p => p && p.trim());
                    return (
                      <TableRow key={item.partyType + item.partyId}>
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
                            {item.partyType === "CUSTOMER" ? "From customer" : "To vendor"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-blue-700 dark:text-blue-400">
                          {formatCurrency(item.amount)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground">
                          {item.lastDate ? format(new Date(item.lastDate), "dd MMM yyyy") : "-"}
                        </TableCell>
                        <TableCell>
                          {phone ? (
                            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                              <Phone className="h-3.5 w-3.5" /> {phone}
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">No number</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-emerald-600 hover:text-emerald-700"
                            onClick={() => setShare(item)}
                            title="Share ledger"
                          >
                            <Share2 className="h-4 w-4" />
                          </Button>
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
      />
    </div>
  );
}

function SummaryCard({
  title,
  hint,
  amount,
  active,
  onClick
}: {
  title: string;
  hint: string;
  amount: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors hover:bg-muted/50",
        active && "border-blue-400 bg-blue-50/60 dark:bg-blue-950/20"
      )}
    >
      <div className="text-sm text-muted-foreground">{title}</div>
      <div className="text-2xl font-bold mt-1">{formatCurrency(amount)}</div>
      <div className="text-xs text-muted-foreground mt-1">{hint}</div>
    </button>
  );
}
