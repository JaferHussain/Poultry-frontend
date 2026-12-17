import type { CheckedState } from "@radix-ui/react-checkbox";
import { format } from "date-fns";
import { Funnel, XIcon, Plus, RefreshCcw, Pen, Trash2, Share2 } from "lucide-react";
import { openMessageComposer } from "@/components/message-composer";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { CustomerForm } from "@/components/forms/customer-form";
import { SaleForm } from "@/components/forms/sale-form";
import { VehicleForm } from "@/components/forms/vehicle-form";
import { Pagination } from "@/components/pagination";
import { RateUpdateDialog } from "@/components/rate-update-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { normalizeBusinessMode } from "@/lib/business-mode";
import { useSearchParams, useRouter } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate, formatWeight, formatCurrency } from "@/lib/utils";
function SalesTable({
  sales,
  onEdit,
  onDelete,
  session,
  summary,
  showAverageRate,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll
}: {
  sales?: any;
  onEdit?: (...args: any[]) => any;
  onDelete?: (...args: any[]) => any;
  session?: any;
  summary?: any;
  showAverageRate?: boolean;
  selectedIds?: any;
  onToggleSelect?: (...args: any[]) => any;
  onToggleSelectAll?: (...args: any[]) => any;
}) {
  const [archiveId, setArchiveId] = useState(null);
  const [archiveName, setArchiveName] = useState("");
  const canEdit = hasPermission(session, PERMISSIONS.B2C_SALE, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.B2C_SALE, "canDelete");
  // Anyone who can see sales can share an invoice with its customer; edit and delete keep their permissions.
  const showActions = true;
  const allSelected = canEdit && sales.length > 0 && selectedIds.length === sales.length;
  const someSelected = canEdit && selectedIds.length > 0 && selectedIds.length < sales.length;
  const pageWeight = sales.reduce((total, sale) => total + Number(sale.weightKg), 0);
  const pageAmount = sales.reduce((total, sale) => total + Number(sale.totalAmount), 0);
  const totalWeight = showAverageRate ? summary.totalWeight : pageWeight;
  const totalValue = showAverageRate ? summary.totalValue : pageAmount;
  const averageRatePer40Kg = summary.averageRate !== null ? summary.averageRate * 40 : null;
  const totalsLabel = showAverageRate && summary.recordCount > sales.length ? "Filtered Totals" : "Totals";
  if (sales.length === 0) {
    return <p className="text-center text-gray-500 py-8">No sales found</p>;
  } else {
    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {canEdit && (
                <TableHead className="w-12 no-print">
                  <Checkbox
                    checked={(!!allSelected || (!!someSelected && "indeterminate")) as CheckedState}
                    onCheckedChange={checked => onToggleSelectAll(!!checked)}
                    aria-label="Select all sales on this page"
                  />
                </TableHead>
              )}
              <TableHead>Sale #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead className="text-right">Weight</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="text-right">Total</TableHead>
              {showActions && <TableHead className="w-25 no-print" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.map(sale => (
              <TableRow key={sale.id}>
                {canEdit && (
                  <TableCell className="no-print">
                    <Checkbox
                      checked={selectedIds.includes(sale.id)}
                      onCheckedChange={checked => onToggleSelect(sale.id, !!checked)}
                      aria-label={`Select sale ${sale.saleNumber}`}
                    />
                  </TableCell>
                )}
                <TableCell className="font-medium">{sale.saleNumber}</TableCell>
                <TableCell>{formatDate(sale.saleDate)}</TableCell>
                <TableCell>{sale.customer.name}</TableCell>
                <TableCell>{sale.vehicle?.vehicleNumber ? sale.vehicle.vehicleNumber : "-"}</TableCell>
                <TableCell className="text-right">{formatWeight(Number(sale.weightKg))}</TableCell>
                <TableCell className="text-right">{formatCurrency(Number(sale.ratePerKg))}</TableCell>
                <TableCell className="text-right font-semibold">{formatCurrency(Number(sale.totalAmount))}</TableCell>
                {showActions && (
                  <TableCell className="no-print">
                    <div className="flex gap-1 justify-end">
                      <Button variant="ghost" size="icon" title="Share invoice" onClick={() => openMessageComposer("sale", sale.id)}>
                        <Share2 className="h-4 w-4 text-emerald-600" />
                      </Button>
                      {canEdit && (
                        <Button variant="ghost" size="icon" onClick={() => onEdit(sale)}>
                          <Pen className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setArchiveId(sale.id);
                            setArchiveName(sale.saleNumber);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive/70 hover:text-destructive" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
            <TableRow className="bg-muted/50 font-semibold border-t-2">
              <TableCell colSpan={canEdit ? 5 : 4} className="text-right">
                {totalsLabel}
              </TableCell>
              <TableCell className="text-right">{formatWeight(totalWeight)}</TableCell>
              <TableCell className="text-right">
                {showAverageRate && summary.averageRate !== null ? (
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-medium text-muted-foreground">
                      {"Per KG: "}
                      {formatCurrency(summary.averageRate)}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">
                      {"Per Mann: "}
                      {formatCurrency(averageRatePer40Kg || 0)}
                    </span>
                  </div>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell className="text-right">{formatCurrency(totalValue)}</TableCell>
              {showActions && <TableCell className="no-print" />}
            </TableRow>
          </TableBody>
        </Table>
        <ArchiveDialog
          open={!!archiveId}
          onOpenChange={open => !open && setArchiveId(null)}
          type="b2c-sale"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </div>
    );
  }
}
export default function SalesClient({
  customers,
  vehicles,
  sales,
  total,
  page,
  pageSize,
  session,
  accounts,
  summary
}: {
  customers?: any;
  vehicles?: any;
  sales?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  session?: any;
  accounts?: any;
  summary?: any;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isVehicleFormOpen, setIsVehicleFormOpen] = useState(false);
  const [isCustomerFormOpen, setIsCustomerFormOpen] = useState(false);
  const [isRateDialogOpen, setIsRateDialogOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [dateMode, setDateMode] = useState("single");
  const [selectedIds, setSelectedIds] = useState([]);
  const { setFilter, getFilter, updateUrl } = useUrlFilters();
  const searchParams = useSearchParams();
  const router = useRouter();
  const canCreate = hasPermission(session, PERMISSIONS.B2C_SALE, "canCreate");
  const canEdit = hasPermission(session, PERMISSIONS.B2C_SALE, "canEdit");
  const totalPages = Math.ceil(total / pageSize);
  const currentMode = normalizeBusinessMode(searchParams.get("mode"));
  const hasDateFilter = !!searchParams.get("date") || !!searchParams.get("fromDate") || !!searchParams.get("toDate");
  const customerFilter = searchParams.get("customerId") || "all";
  const vehicleFilter = searchParams.get("vehicleId") || "all";
  const selectedSales = sales.filter(sale => selectedIds.includes(sale.id));
  useEffect(() => {
    if (searchParams.get("fromDate") || searchParams.get("toDate")) {
      setDateMode("range");
    } else if (searchParams.get("date")) {
      setDateMode("single");
    }
  }, [searchParams]);
  useEffect(() => {
    setSelectedIds([]);
  }, [sales]);
  const customerOptions = customers.map(customer => ({
    value: customer.id,
    label: customer.name
  }));
  const vehicleOptions = vehicles.map(vehicle => ({
    value: vehicle.id,
    label: vehicle.vehicleNumber
  }));
  const activeFilterCount = [
    +(customerFilter !== "all"),
    +(vehicleFilter !== "all"),
    +!!searchParams.get("date"),
    searchParams.get("fromDate") || searchParams.get("toDate") ? 1 : 0
  ].reduce((count, active) => count + active, 0);
  const handleFilterChange = (key, value) => {
    setFilter(key, value);
  };
  const clearAllFilters = () => {
    updateUrl({
      customerId: "",
      vehicleId: "",
      search: "",
      date: "",
      fromDate: "",
      toDate: "",
      page: "1"
    });
  };
  const handleDelete = async id => {
    try {
      const response = await fetch(`/api/b2c-sale/${id}?mode=${currentMode}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive sale");
      }
      toast.success("Sale archived successfully");
      window.dispatchEvent(new Event("refresh-global-search"));
      if (page > 1) {
        updateUrl({
          page: "1"
        });
      } else {
        router.refresh();
      }
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="text-muted-foreground mt-1">
            Sell poultry from company stock ({total}
            {" total)"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)} className="h-11">
            <Funnel className="h-4 w-4 mr-2" />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs bg-emerald-500 text-white rounded-full">
                {activeFilterCount}
              </span>
            )}
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={clearAllFilters} className="h-11">
              <XIcon className="h-4 w-4" />
            </Button>
          )}
          {canCreate && (
            <Button
              onClick={() => setIsFormOpen(true)}
              className="h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Sale
            </Button>
          )}
        </div>
      </div>
      {showFilters && (
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Filters</h3>
                <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                  <XIcon className="h-4 w-4 mr-1" />
                  Clear All
                </Button>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Date Filter</Label>
                  <Tabs value={dateMode} onValueChange={value => setDateMode(value)}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="single">Single Date</TabsTrigger>
                      <TabsTrigger value="range">Date Range</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                {dateMode === "single" ? (
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <DatePicker
                      date={getFilter("date") ? new Date(getFilter("date") + "T00:00:00") : undefined}
                      onDateChange={date =>
                        updateUrl({
                          date: date ? format(date, "yyyy-MM-dd") : "",
                          fromDate: "",
                          toDate: "",
                          page: "1"
                        })
                      }
                      placeholder="Pick a date"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>From Date</Label>
                      <DatePicker
                        date={getFilter("fromDate") ? new Date(getFilter("fromDate") + "T00:00:00") : undefined}
                        onDateChange={date =>
                          updateUrl({
                            fromDate: date ? format(date, "yyyy-MM-dd") : "",
                            date: "",
                            page: "1"
                          })
                        }
                        placeholder="From date"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>To Date</Label>
                      <DatePicker
                        date={getFilter("toDate") ? new Date(getFilter("toDate") + "T00:00:00") : undefined}
                        onDateChange={date =>
                          updateUrl({
                            toDate: date ? format(date, "yyyy-MM-dd") : "",
                            date: "",
                            page: "1"
                          })
                        }
                        placeholder="To date"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Customer</Label>
                  <Command
                    value={customerFilter}
                    onValueChange={value => handleFilterChange("customerId", value)}
                    options={[
                      {
                        value: "all",
                        label: "All Customers"
                      },
                      ...customerOptions
                    ]}
                    placeholder="Select customer..."
                    searchPlaceholder="Search customers..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Vehicle</Label>
                  <Command
                    value={vehicleFilter}
                    onValueChange={value => handleFilterChange("vehicleId", value)}
                    options={[
                      {
                        value: "all",
                        label: "All Vehicles"
                      },
                      ...vehicleOptions
                    ]}
                    placeholder="Select vehicle..."
                    searchPlaceholder="Search vehicles..."
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      <Card className="glass-card">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Recent Sales</CardTitle>
            {canEdit && selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {selectedIds.length}
                  {" selected"}
                </span>
                <Button variant="outline" onClick={() => setSelectedIds([])}>
                  Clear Selection
                </Button>
                <Button
                  onClick={() => setIsRateDialogOpen(true)}
                  className="bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                >
                  <RefreshCcw className="mr-2 h-4 w-4" />
                  Update Rate
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <SalesTable
            sales={sales}
            summary={summary}
            showAverageRate={hasDateFilter}
            selectedIds={selectedIds}
            onToggleSelect={(id, checked) => {
              setSelectedIds(ids =>
                checked ? Array.from(new Set([...ids, id])) : ids.filter(selectedId => selectedId !== id)
              );
            }}
            onToggleSelectAll={checked => {
              setSelectedIds(checked ? sales.map(sale => sale.id) : []);
            }}
            onEdit={sale => {
              setEditingSale(sale);
              setIsFormOpen(true);
            }}
            onDelete={handleDelete}
            session={session}
          />
        </CardContent>
      </Card>
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={nextPage => {
            updateUrl({
              page: nextPage.toString()
            });
          }}
          onPageSizeChange={nextSize => {
            updateUrl({
              pageSize: nextSize.toString(),
              page: "1"
            });
          }}
        />
      )}
      <SaleForm
        open={isFormOpen}
        onOpenChange={open => {
          setIsFormOpen(open);
          if (!open) {
            setEditingSale(null);
          }
        }}
        customers={customers}
        vehicles={vehicles}
        mode={currentMode}
        onCreateCustomer={() => setIsCustomerFormOpen(true)}
        onCreateVehicle={() => setIsVehicleFormOpen(true)}
        accounts={accounts}
        initialData={editingSale}
      />
      <VehicleForm open={isVehicleFormOpen} onOpenChange={setIsVehicleFormOpen} />
      <CustomerForm open={isCustomerFormOpen} onOpenChange={setIsCustomerFormOpen} />
      <RateUpdateDialog
        open={isRateDialogOpen}
        onOpenChange={setIsRateDialogOpen}
        mode={currentMode}
        type="sale"
        selectedRecords={selectedSales.map(sale => ({
          id: sale.id,
          documentNumber: sale.saleNumber,
          weightKg: Number(sale.weightKg)
        }))}
        suggestedRate={hasDateFilter ? summary.averageRate : null}
        onSuccess={() => setSelectedIds([])}
      />
    </div>
  );
}
