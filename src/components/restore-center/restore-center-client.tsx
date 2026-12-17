import { format } from "date-fns";
import { LoaderCircle, RotateCcw, ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { FilterToggle } from "@/components/filter-toggle";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command } from "@/components/ui/command";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getEntityLabel } from "@/lib/entity-labels";
import { useSearchParams } from "@/lib/navigation";
import { cn } from "@/lib/utils";
export function RestoreCenterClient() {
  const { mode } = useBusinessMode();
  const searchParams = useSearchParams();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [restoringId, setRestoringId] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [showFilters, setShowFilters] = useState(true);
  const [confirmItem, setConfirmItem] = useState(null);
  const { setFilter, setPage, clearFilters } = useUrlFilters();
  const page = parseInt(searchParams.get("page") || "1");
  const entity = searchParams.get("entity") || "all";
  const fetchItems = async pageNumber => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: pageNumber.toString(),
        limit: "50",
        mode,
        entity
      });
      const response = await fetch(`/api/archive/list?${params.toString()}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch archived items"));
      }
      const data = await response.json();
      setItems(data.items);
      setTotalPages(data.pagination.pages);
    } catch (error) {
      console.error("Failed to fetch archived items:", error);
      toast.error(getErrorMessage(error, "Failed to load archived items"));
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchItems(page);
  }, [page, mode, entity]);
  const handleRestore = async item => {
    setRestoringId(item.id);
    try {
      const response = await fetch("/api/archive/restore", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          entityType: item.entityType,
          id: item.id,
          mode
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Restoration failed"));
      }
      toast.success(`${getEntityLabel(item.entityType)} restored successfully`);
      setConfirmItem(null);
      fetchItems(page);
    } catch (error) {
      console.error("Restoration error:", error);
      toast.error(getErrorMessage(error, "Restoration failed"));
    } finally {
      setRestoringId(null);
    }
  };
  if (isLoading && items.length === 0) {
    return (
      <div className="flex justify-center p-12">
        <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  } else {
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <FilterToggle
            showFilters={showFilters}
            onToggle={() => setShowFilters(!showFilters)}
            activeCount={+(entity !== "all")}
            onClear={() => clearFilters()}
          />
        </div>
        {showFilters && (
          <div className="p-4 border rounded-lg bg-muted/30">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  Entity Type
                </label>
                <Command
                  value={entity}
                  onValueChange={value => setFilter("entity", value)}
                  options={[
                    {
                      value: "all",
                      label: "All Archived Entities"
                    },
                    {
                      value: "vendor",
                      label: "Vendors"
                    },
                    {
                      value: "customer",
                      label: "Customers"
                    },
                    {
                      value: "b2cpurchase",
                      label: "Purchases"
                    },
                    {
                      value: "b2csale",
                      label: "Sales"
                    },
                    {
                      value: "expense",
                      label: "Expenses"
                    },
                    {
                      value: "employee",
                      label: "Employees"
                    },
                    {
                      value: "vehicle",
                      label: "Vehicles"
                    },
                    {
                      value: "invoice",
                      label: "Invoices"
                    },
                    {
                      value: "vendorbill",
                      label: "Vendor Bills"
                    },
                    {
                      value: "fixedasset",
                      label: "Fixed Assets"
                    },
                    {
                      value: "payment",
                      label: "Standalone Payments"
                    },
                    {
                      value: "journal",
                      label: "Standalone Journals"
                    }
                  ]}
                  placeholder="Sort by type..."
                />
              </div>
            </div>
          </div>
        )}
        <div className="rounded-md border shadow-sm overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-45">Archived Date</TableHead>
                <TableHead className="w-30">Type</TableHead>
                <TableHead>Label / Transaction #</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    No archived items found matching your filters.
                  </TableCell>
                </TableRow>
              ) : (
                items.map(item => (
                  <TableRow key={`${item.entityType}-${item.id}`} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="font-medium text-muted-foreground">
                      {format(new Date(item.timestamp), "MMM dd, yyyy HH:mm")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-2 py-0.5 capitalize font-semibold shadow-xs",
                          (entityType => {
                            switch (entityType.toLowerCase()) {
                              case "vendor":
                                return "bg-blue-100 text-blue-700 border-blue-200";
                              case "customer":
                                return "bg-emerald-100 text-emerald-700 border-emerald-200";
                              case "b2cpurchase":
                                return "bg-orange-100 text-orange-700 border-orange-200";
                              case "b2csale":
                                return "bg-purple-100 text-purple-700 border-purple-200";
                              case "expense":
                                return "bg-rose-100 text-rose-700 border-rose-200";
                              default:
                                return "bg-slate-100 text-slate-700 border-slate-200";
                            }
                          })(item.entityType)
                        )}
                      >
                        {getEntityLabel(item.entityType)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{item.label}</span>
                      <span className="ml-2 text-[10px] text-muted-foreground font-mono opacity-60">
                        #{item.id.slice(-6)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 gap-2 h-8 px-3 font-semibold transition-all hover:scale-105"
                        onClick={() => setConfirmItem(item)}
                        disabled={restoringId === item.id}
                      >
                        {restoringId === item.id ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Restore
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between px-2 py-4">
          <div className="text-sm text-muted-foreground font-medium">
            {"Showing "}
            <span className="text-foreground">{items.length}</span>
            {" items • Page "}
            {page}
            {" of "}
            {totalPages}
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              className="shadow-xs"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1 || isLoading}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="shadow-xs"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages || isLoading}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
        <AlertDialog open={!!confirmItem} onOpenChange={() => setConfirmItem(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <CircleAlert className="h-5 w-5 text-emerald-600" />
                Confirm Restoration
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3">
                  <p>
                    Are you sure you want to restore{" "}
                    <span className="font-bold text-foreground">"{confirmItem?.label}"</span>?
                  </p>
                  <div className="bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded-md border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs">
                    <strong>Accounting Note:</strong>
                    {
                      " This will restore the archived record and any related records that were archived with it for this record type. Reports and balances will be updated immediately."
                    }
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all active:scale-95"
                onClick={() => confirmItem && handleRestore(confirmItem)}
                disabled={!!restoringId}
              >
                {restoringId ? "Restoring..." : "Yes, Restore Record"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }
}
