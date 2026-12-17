import { format } from "date-fns";
import { Download, Printer, TrendingUp, TrendingDown, LoaderCircle } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/contexts/settings-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeDisplayLabel, getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { usePathname } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { cn, formatCurrency } from "@/lib/utils";
function Spinner({ className, ...props }: { className?: string; [key: string]: any }) {
  return (
    <LoaderCircle role="status" aria-label="Loading" className={cn("size-4 animate-spin", className)} {...props} />
  );
}
function filtersFromQuery({ date, fromDate, toDate }) {
  if (fromDate || toDate) {
    return {
      dateMode: "range",
      date: null,
      fromDate: fromDate ?? null,
      toDate: toDate ?? null
    };
  } else if (date) {
    return {
      dateMode: "single",
      date,
      fromDate: null,
      toDate: null
    };
  } else {
    return {
      dateMode: "lifetime",
      date: null,
      fromDate: null,
      toDate: null
    };
  }
}
function normalizeFilters(filters) {
  if (filters.dateMode === "single" && filters.date) {
    return {
      dateMode: "single",
      date: filters.date,
      fromDate: null,
      toDate: null
    };
  } else if (filters.dateMode === "range" && (filters.fromDate || filters.toDate)) {
    return {
      dateMode: "range",
      date: null,
      fromDate: filters.fromDate,
      toDate: filters.toDate
    };
  } else {
    return {
      dateMode: "lifetime",
      date: null,
      fromDate: null,
      toDate: null
    };
  }
}
function parseDateValue(value) {
  if (value) {
    return new Date(`${value}T00:00:00`);
  } else {
    return undefined;
  }
}
export default function ProfitClient({
  mode,
  summary,
  vehicleProfit,
  companyInfo,
  session,
  initialFilters
}: {
  mode?: string;
  summary?: any;
  vehicleProfit?: any;
  companyInfo?: any;
  session?: any;
  initialFilters?: any;
}) {
  const { settings } = useSettings();
  const pathname = usePathname();
  const canExport = hasPermission(session, PERMISSIONS.PROFIT, "canExport");
  const modeLabel = getBusinessModeDisplayLabel(mode);
  const initialFilterState = filtersFromQuery(initialFilters);
  const initialAppliedFilters = normalizeFilters(initialFilterState);
  const [draftFilters, setDraftFilters] = useState(initialFilterState);
  const [appliedFilters, setAppliedFilters] = useState(initialAppliedFilters);
  const [report, setReport] = useState({
    summary,
    vehicleProfit
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const requestIdRef = useRef(0);
  useEffect(() => {
    requestIdRef.current += 1;
    const filters = filtersFromQuery(initialFilters);
    setDraftFilters(filters);
    setAppliedFilters(normalizeFilters(filters));
    setReport({
      summary,
      vehicleProfit
    });
    setIsUpdating(false);
  }, [summary, vehicleProfit, initialFilters.date, initialFilters.fromDate, initialFilters.toDate]);
  const draftDate = parseDateValue(draftFilters.date);
  const draftFromDate = parseDateValue(draftFilters.fromDate);
  const draftToDate = parseDateValue(draftFilters.toDate);
  const appliedDate = parseDateValue(appliedFilters.date);
  const appliedFromDate = parseDateValue(appliedFilters.fromDate);
  const appliedToDate = parseDateValue(appliedFilters.toDate);
  const applyFilters = async nextFilters => {
    let params;
    const normalized = normalizeFilters(nextFilters);
    if (
      normalized.dateMode === appliedFilters.dateMode &&
      normalized.date === appliedFilters.date &&
      normalized.fromDate === appliedFilters.fromDate &&
      normalized.toDate === appliedFilters.toDate
    ) {
      return;
    }
    params = new URLSearchParams(window.location.search);
    if (normalized.dateMode === "single" && normalized.date) {
      params.set("date", normalized.date);
      params.delete("fromDate");
      params.delete("toDate");
    } else if (normalized.dateMode === "range" && (normalized.fromDate || normalized.toDate)) {
      params.delete("date");
      if (normalized.fromDate) {
        params.set("fromDate", normalized.fromDate);
      } else {
        params.delete("fromDate");
      }
      if (normalized.toDate) {
        params.set("toDate", normalized.toDate);
      } else {
        params.delete("toDate");
      }
    } else {
      params.delete("date");
      params.delete("fromDate");
      params.delete("toDate");
    }
    const searchParams = params;
    const query = searchParams.toString();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsUpdating(true);
    try {
      let queryString;
      let url;
      const response = await fetch(query ? `/api/profit?${query}` : "/api/profit", {
        cache: "no-store"
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to update profit report"));
      }
      const data = await response.json();
      if (requestId !== requestIdRef.current) {
        return;
      }
      setReport(data);
      setAppliedFilters(normalized);
      url = (queryString = searchParams.toString()) ? `${pathname}?${queryString}` : pathname;
      window.history.replaceState(window.history.state, "", url);
    } catch (error) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      toast.error(getErrorMessage(error, "Failed to update profit report"));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsUpdating(false);
      }
    }
  };
  const getSummaryRows = () => [
    {
      metric: "Revenue",
      amount: report.summary.revenue
    },
    {
      metric: "Cost of Sales",
      amount: report.summary.costOfSales
    },
    {
      metric: "Operating Expenses",
      amount: report.summary.operatingExpenses
    },
    {
      metric: "Gross Profit",
      amount: report.summary.grossProfit
    },
    {
      metric: "Net Profit",
      amount: report.summary.netProfit
    }
  ];
  const getExportColumns = () => [
    {
      header: "Metric",
      accessor: row => row.metric
    },
    {
      header: "Amount",
      accessor: row => row.amount,
      format: formatCurrency
    }
  ];
  return (
    <>
      <PrintStyles showRateColumn={false} grayscale />
      <div id="print-area">
        <PrintHeader
          title="Profit & Loss Statement"
          filters={{
            Mode: modeLabel,
            Period: (() => {
              if (appliedFilters.dateMode === "single" && appliedDate) {
                return format(appliedDate, "dd MMM yyyy");
              }
              if (appliedFilters.dateMode === "range") {
                if (appliedFromDate && appliedToDate) {
                  return `${format(appliedFromDate, "dd MMM yyyy")} - ${format(appliedToDate, "dd MMM yyyy")}`;
                }
                if (appliedFromDate) {
                  return `From ${format(appliedFromDate, "dd MMM yyyy")}`;
                }
                if (appliedToDate) {
                  return `Up to ${format(appliedToDate, "dd MMM yyyy")}`;
                }
              }
              return "Lifetime";
            })()
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <h1 className="text-3xl font-bold">{"Profit & Loss"}</h1>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
                    getBusinessModeBadgeClassName(mode)
                  )}
                >
                  {modeLabel}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 no-print">
                View business profitability and financial performance
              </p>
            </div>
            <div className="flex gap-2 no-print">
              {canExport && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      <Download className="h-4 w-4 mr-2" />
                      Export
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem
                      onClick={() => {
                        exportToExcel(getSummaryRows(), getExportColumns(), `profit-loss-${settings.companyName}`);
                      }}
                    >
                      Export to Excel
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        exportToPDF(
                          getSummaryRows(),
                          getExportColumns(),
                          "Profit & Loss Statement",
                          "profit-loss",
                          settings.companyName,
                          "landscape",
                          (() => {
                            if (appliedFilters.dateMode === "single" && appliedDate) {
                              return [`Mode: ${modeLabel}`, `Date: ${format(appliedDate, "PP")}`];
                            }
                            if (appliedFilters.dateMode === "range") {
                              if (appliedFromDate && appliedToDate) {
                                return [
                                  `Mode: ${modeLabel}`,
                                  `From: ${format(appliedFromDate, "PP")}   To: ${format(appliedToDate, "PP")}`
                                ];
                              }
                              if (appliedFromDate) {
                                return [`Mode: ${modeLabel}`, `From: ${format(appliedFromDate, "PP")}`];
                              }
                              if (appliedToDate) {
                                return [`Mode: ${modeLabel}`, `Up To: ${format(appliedToDate, "PP")}`];
                              }
                            }
                            return [`Mode: ${modeLabel}`, "Period: Lifetime"];
                          })()
                        );
                      }}
                    >
                      Export to PDF
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2" />
                Print
              </Button>
            </div>
          </div>
          <Card className="glass-card no-print">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Filters</h3>
                <div className="flex items-center gap-3">
                  {isUpdating && (
                    <div className="text-muted-foreground flex items-center gap-2 text-sm">
                      <Spinner className="size-4" />
                      Updating...
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const lifetimeFilters = {
                        dateMode: "lifetime",
                        date: null,
                        fromDate: null,
                        toDate: null
                      };
                      setDraftFilters(lifetimeFilters);
                      applyFilters(lifetimeFilters);
                    }}
                  >
                    Clear
                  </Button>
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Date Filter</Label>
                  <Tabs
                    value={draftFilters.dateMode}
                    onValueChange={nextMode =>
                      (selectedMode => {
                        if (selectedMode === "lifetime") {
                          const lifetimeFilters = {
                            dateMode: "lifetime",
                            date: null,
                            fromDate: null,
                            toDate: null
                          };
                          setDraftFilters(lifetimeFilters);
                          applyFilters(lifetimeFilters);
                          return;
                        }
                        if (selectedMode === "single") {
                          setDraftFilters(previous => ({
                            dateMode: "single",
                            date: previous.date,
                            fromDate: null,
                            toDate: null
                          }));
                        } else {
                          setDraftFilters(previous => ({
                            dateMode: "range",
                            date: null,
                            fromDate: previous.fromDate,
                            toDate: previous.toDate
                          }));
                        }
                      })(nextMode)
                    }
                  >
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="lifetime">Lifetime</TabsTrigger>
                      <TabsTrigger value="single">Single Date</TabsTrigger>
                      <TabsTrigger value="range">Date Range</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                {draftFilters.dateMode === "lifetime" ? (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    Showing lifetime profit and loss for all available records.
                  </div>
                ) : draftFilters.dateMode === "single" ? (
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <DatePicker
                      date={draftDate}
                      onDateChange={date => {
                        const nextFilters = {
                          dateMode: "single",
                          date: date ? format(date, "yyyy-MM-dd") : null,
                          fromDate: null,
                          toDate: null
                        };
                        setDraftFilters(nextFilters);
                        applyFilters(nextFilters);
                      }}
                      placeholder="Pick a date"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>From Date</Label>
                      <DatePicker
                        date={draftFromDate}
                        onDateChange={date => {
                          const nextFilters = {
                            dateMode: "range",
                            date: null,
                            fromDate: date ? format(date, "yyyy-MM-dd") : null,
                            toDate: draftFilters.toDate
                          };
                          setDraftFilters(nextFilters);
                          applyFilters(nextFilters);
                        }}
                        placeholder="From date"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>To Date</Label>
                      <DatePicker
                        date={draftToDate}
                        onDateChange={date => {
                          const nextFilters = {
                            dateMode: "range",
                            date: null,
                            fromDate: draftFilters.fromDate,
                            toDate: date ? format(date, "yyyy-MM-dd") : null
                          };
                          setDraftFilters(nextFilters);
                          applyFilters(nextFilters);
                        }}
                        placeholder="To date"
                      />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          <div className="hidden print:grid grid-cols-4 gap-4 border-2 border-emerald-100 rounded-lg p-4 mb-6">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Revenue</span>
              <div className="text-lg font-bold text-emerald-600">{formatCurrency(report.summary.revenue)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Cost Of Sales
              </span>
              <div className="text-lg font-bold text-rose-600">{formatCurrency(report.summary.costOfSales)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Operating Expenses
              </span>
              <div className="text-lg font-bold text-rose-600">{formatCurrency(report.summary.operatingExpenses)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Net Profit</span>
              <div className="text-lg font-bold text-emerald-600">{formatCurrency(report.summary.netProfit)}</div>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 no-print">
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Revenue</CardTitle>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(report.summary.revenue)}</div>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Cost of Sales</CardTitle>
                <TrendingDown className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(report.summary.costOfSales)}</div>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Expenses</CardTitle>
                <TrendingDown className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {formatCurrency(report.summary.operatingExpenses)}
                </div>
              </CardContent>
            </Card>
            <Card className="glass-card border-2 border-emerald-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">{formatCurrency(report.summary.netProfit)}</div>
              </CardContent>
            </Card>
          </div>
          <Card className="glass-card print:shadow-none print:border-none print:bg-transparent print:mt-8">
            <CardHeader className="print:px-0 print:pb-2">
              <CardTitle className="print:text-lg">Profit Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Total Revenue</span>
                  <span className="text-emerald-600 font-semibold">{formatCurrency(report.summary.revenue)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Cost of Goods Sold</span>
                  <span className="text-red-600 font-semibold">-{formatCurrency(report.summary.costOfSales)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Operating Expenses</span>
                  <span className="text-red-600 font-semibold">
                    -{formatCurrency(report.summary.operatingExpenses)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b print:px-0">
                  <span className="font-semibold">Gross Profit</span>
                  <span
                    className={`font-bold ${report.summary.grossProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}
                  >
                    {formatCurrency(report.summary.grossProfit)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-3 bg-emerald-50 dark:bg-emerald-950/20 px-4 rounded-lg print:bg-transparent print:px-0 print:py-2 print:border-b print:rounded-none">
                  <span className="text-lg font-bold">Total Net Profit</span>
                  <span
                    className={`text-2xl font-bold ${report.summary.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}
                  >
                    {formatCurrency(report.summary.netProfit)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
