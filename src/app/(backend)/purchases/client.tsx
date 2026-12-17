import type { CheckedState } from "@radix-ui/react-checkbox";
import { format } from "date-fns";
import { Funnel, XIcon, Plus, RefreshCcw, Pen, Trash2, Share2 } from "lucide-react";
import { openMessageComposer } from "@/components/message-composer";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { PurchaseForm } from "@/components/forms/purchase-form";
import { VehicleForm } from "@/components/forms/vehicle-form";
import { VendorForm } from "@/components/forms/vendor-form";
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
function PurchasesTable({
  purchases,
  onEdit,
  onDelete,
  session,
  summary,
  showAverageRate,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll
}: {
  purchases?: any;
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
  const canEdit = hasPermission(session, PERMISSIONS.B2C_PURCHASE, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.B2C_PURCHASE, "canDelete");
  // Anyone who can see purchases can share a purchase with its vendor; edit and delete keep their permissions.
  const showActions = true;
  const allSelected = canEdit && purchases.length > 0 && selectedIds.length === purchases.length;
  const someSelected = canEdit && selectedIds.length > 0 && selectedIds.length < purchases.length;
  const pageWeight = purchases.reduce((total, purchase) => total + Number(purchase.weightKg), 0);
  const pageAmount = purchases.reduce((total, purchase) => total + Number(purchase.totalCost), 0);
  const totalWeight = showAverageRate ? summary.totalWeight : pageWeight;
  const totalValue = showAverageRate ? summary.totalValue : pageAmount;
  const averageRatePer40Kg = summary.averageRate !== null ? summary.averageRate * 40 : null;
  const totalsLabel = showAverageRate && summary.recordCount > purchases.length ? "Filtered Totals" : "Totals";
  if (purchases && purchases.length !== 0) {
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
                    aria-label="Select all purchases on this page"
                  />
                </TableHead>
              )}
              <TableHead>Purchase #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead className="text-right">Weight</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="text-right">Total</TableHead>
              {showActions && <TableHead className="w-25 no-print" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.map(purchase => (
              <TableRow key={purchase.id}>
                {canEdit && (
                  <TableCell className="no-print">
                    <Checkbox
                      checked={selectedIds.includes(purchase.id)}
                      onCheckedChange={checked => onToggleSelect(purchase.id, !!checked)}
                      aria-label={`Select purchase ${purchase.purchaseNumber}`}
                    />
                  </TableCell>
                )}
                <TableCell className="font-medium">{purchase.purchaseNumber}</TableCell>
                <TableCell>{formatDate(purchase.purchaseDate)}</TableCell>
                <TableCell>
                  {purchase.vendor.personName}
                  {purchase.vendor.companyName && (
                    <span className="text-muted-foreground ml-1">({purchase.vendor.companyName})</span>
                  )}
                </TableCell>
                <TableCell>{purchase.vehicle?.vehicleNumber ? purchase.vehicle.vehicleNumber : "-"}</TableCell>
                <TableCell className="text-right">{formatWeight(Number(purchase.weightKg))}</TableCell>
                <TableCell className="text-right">{formatCurrency(Number(purchase.ratePerKg))}</TableCell>
                <TableCell className="text-right font-semibold">{formatCurrency(Number(purchase.totalCost))}</TableCell>
                {showActions && (
                  <TableCell className="no-print">
                    <div className="flex gap-1 justify-end">
                      <Button variant="ghost" size="icon" title="Share invoice" onClick={() => openMessageComposer("purchase", purchase.id)}>
                        <Share2 className="h-4 w-4 text-emerald-600" />
                      </Button>
                      {canEdit && (
                        <Button variant="ghost" size="icon" onClick={() => onEdit(purchase)}>
                          <Pen className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setArchiveId(purchase.id);
                            setArchiveName(purchase.purchaseNumber);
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
          type="b2c-purchase"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </div>
    );
  } else {
    return <p className="text-center text-gray-500 py-8">No purchases found</p>;
  }
}
export default function PurchasesClient({
  vendors,
  vehicles,
  purchases,
  total,
  page,
  pageSize,
  session,
  accounts,
  summary
}: {
  vendors?: any;
  vehicles?: any;
  purchases?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  session?: any;
  accounts?: any;
  summary?: any;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isVendorFormOpen, setIsVendorFormOpen] = useState(false);
  const [isVehicleFormOpen, setIsVehicleFormOpen] = useState(false);
  const [isRateDialogOpen, setIsRateDialogOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [dateMode, setDateMode] = useState("single");
  const [selectedIds, setSelectedIds] = useState([]);
  const { setFilter, getFilter, updateUrl } = useUrlFilters();
  const searchParams = useSearchParams();
  const router = useRouter();
  const canCreate = hasPermission(session, PERMISSIONS.B2C_PURCHASE, "canCreate");
  const canEdit = hasPermission(session, PERMISSIONS.B2C_PURCHASE, "canEdit");
  const totalPages = Math.ceil(total / pageSize);
  const currentMode = normalizeBusinessMode(searchParams.get("mode"));
  const hasDateFilter = !!searchParams.get("date") || !!searchParams.get("fromDate") || !!searchParams.get("toDate");
  const vendorFilter = searchParams.get("vendorId") || "all";
  const vehicleFilter = searchParams.get("vehicleId") || "all";
  const selectedPurchases = purchases.filter(purchase => selectedIds.includes(purchase.id));
  useEffect(() => {
    if (searchParams.get("fromDate") || searchParams.get("toDate")) {
      setDateMode("range");
    } else if (searchParams.get("date")) {
      setDateMode("single");
    }
  }, [searchParams]);
  useEffect(() => {
    setSelectedIds([]);
  }, [purchases]);
  const vendorOptions = vendors.map(vendor => ({
    value: vendor.id,
    label: vendor.personName || vendor.companyName
  }));
  const vehicleOptions = vehicles.map(vehicle => ({
    value: vehicle.id,
    label: vehicle.vehicleNumber
  }));
  const activeFilterCount = [
    +(vendorFilter !== "all"),
    +(vehicleFilter !== "all"),
    +!!searchParams.get("date"),
    searchParams.get("fromDate") || searchParams.get("toDate") ? 1 : 0
  ].reduce((count, active) => count + active, 0);
  const handleFilterChange = (key, value) => {
    setFilter(key, value);
  };
  const clearAllFilters = () => {
    updateUrl({
      vendorId: "",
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
      const response = await fetch(`/api/b2c-purchase/${id}?mode=${currentMode}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive purchase");
      }
      toast.success("Purchase archived successfully");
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
          <h1 className="text-3xl font-bold">Purchases</h1>
          <p className="text-muted-foreground mt-1">
            Purchase poultry into company stock ({total}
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
              New Purchase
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
                  <Label>Vendor</Label>
                  <Command
                    value={vendorFilter}
                    onValueChange={value => handleFilterChange("vendorId", value)}
                    options={[
                      {
                        value: "all",
                        label: "All Vendors"
                      },
                      ...vendorOptions
                    ]}
                    placeholder="Select vendor..."
                    searchPlaceholder="Search purchases..."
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
            <CardTitle>Recent Purchases</CardTitle>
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
          <PurchasesTable
            purchases={purchases}
            summary={summary}
            showAverageRate={hasDateFilter}
            selectedIds={selectedIds}
            onToggleSelect={(id, checked) => {
              setSelectedIds(ids =>
                checked ? Array.from(new Set([...ids, id])) : ids.filter(selectedId => selectedId !== id)
              );
            }}
            onToggleSelectAll={checked => {
              setSelectedIds(checked ? purchases.map(purchase => purchase.id) : []);
            }}
            onEdit={purchase => {
              setEditingPurchase(purchase);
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
      <PurchaseForm
        open={isFormOpen}
        onOpenChange={open => {
          setIsFormOpen(open);
          if (!open) {
            setEditingPurchase(null);
          }
        }}
        vendors={vendors}
        vehicles={vehicles}
        accounts={accounts}
        mode={currentMode}
        onCreateVendor={() => setIsVendorFormOpen(true)}
        onCreateVehicle={() => setIsVehicleFormOpen(true)}
        initialData={editingPurchase}
      />
      <VendorForm open={isVendorFormOpen} onOpenChange={setIsVendorFormOpen} />
      <VehicleForm open={isVehicleFormOpen} onOpenChange={setIsVehicleFormOpen} />
      <RateUpdateDialog
        open={isRateDialogOpen}
        onOpenChange={setIsRateDialogOpen}
        mode={currentMode}
        type="purchase"
        selectedRecords={selectedPurchases.map(purchase => ({
          id: purchase.id,
          documentNumber: purchase.purchaseNumber,
          weightKg: Number(purchase.weightKg)
        }))}
        suggestedRate={hasDateFilter ? summary.averageRate : null}
        onSuccess={() => setSelectedIds([])}
      />
    </div>
  );
}
