import {
  Wallet,
  Pen,
  Trash2,
  Plus,
  Download,
  Printer,
  Funnel,
  XIcon,
  Search,
  LoaderCircle,
  EllipsisVertical,
  Share2
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { ShareLedgerDialog } from "@/components/share-ledger-dialog";
import { BulkImportDialog } from "@/components/bulk-import-dialog";
import { CustomerForm } from "@/components/forms/customer-form";
import { PartyOpeningBalanceForm } from "@/components/forms/party-opening-balance-form";
import { Pagination } from "@/components/pagination";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { useSettings } from "@/contexts/settings-context";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { formatPhone, formatCurrency, formatDate, cn } from "@/lib/utils";
function CustomerList({
  customers,
  session,
  onDelete
}: {
  customers?: any;
  session?: any;
  onDelete?: (...args: any[]) => any;
}) {
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [openingBalanceCustomer, setOpeningBalanceCustomer] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isOpeningBalanceOpen, setIsOpeningBalanceOpen] = useState(false);
  const [archiveId, setArchiveId] = useState(null);
  const [archiveName, setArchiveName] = useState("");
  const canEdit = hasPermission(session, PERMISSIONS.CUSTOMERS, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.CUSTOMERS, "canDelete");
  const canShare = hasPermission(session, PERMISSIONS.CUSTOMERS, "canView");
  const [shareCustomer, setShareCustomer] = useState<any>(null);
  const isAdmin = session?.role === "ADMIN";
  if (customers && customers.length !== 0) {
    return (
      <>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>City</TableHead>
                {(canEdit || canDelete || canShare) && <TableHead className="w-35 no-print" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map(customer => (
                <TableRow key={customer.id} className="print:text-black print:border-black">
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={(type => {
                        switch (type) {
                          case "SHOP":
                          default:
                            return "default";
                          case "COMPANY":
                            return "secondary";
                          case "INDIVIDUAL":
                            return "outline";
                        }
                      })(customer.type)}
                      className="print:bg-transparent print:text-black print:border print:border-black"
                    >
                      {customer.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {customer.phones.length > 0 ? (
                      formatPhone(customer.phones[0])
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{customer.city || <span className="text-muted-foreground">—</span>}</TableCell>
                  {(canEdit || canDelete || canShare) && (
                    <TableCell className="no-print">
                      <div className="flex gap-1 justify-end">
                        {canShare && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Share ledger (WhatsApp / SMS / PDF)"
                            onClick={() => setShareCustomer(customer)}
                          >
                            <Share2 className="h-4 w-4 text-emerald-600" />
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              customer.openingBalance
                                ? `Opening balance ${formatCurrency(customer.openingBalance)}${customer.openingBalanceDate ? ` as of ${formatDate(customer.openingBalanceDate)}` : ""}`
                                : "Set opening balance"
                            }
                            onClick={() => {
                              setOpeningBalanceCustomer(customer);
                              setIsOpeningBalanceOpen(true);
                            }}
                          >
                            <Wallet
                              className={cn(
                                "h-4 w-4",
                                customer.openingBalance ? "text-amber-600" : "text-muted-foreground"
                              )}
                            />
                          </Button>
                        )}
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setIsFormOpen(true);
                            }}
                          >
                            <Pen className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setArchiveId(customer.id);
                              setArchiveName(customer.name);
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
            </TableBody>
          </Table>
        </div>
        <ShareLedgerDialog
          open={!!shareCustomer}
          onOpenChange={open => !open && setShareCustomer(null)}
          partyType="customer"
          partyId={shareCustomer?.id ?? null}
          partyName={shareCustomer?.name}
          canReset={canEdit}
        />
        <CustomerForm
          open={isFormOpen}
          onOpenChange={open => {
            setIsFormOpen(open);
            if (!open) {
              setEditingCustomer(null);
            }
          }}
          customer={editingCustomer}
        />
        {isAdmin && (
          <PartyOpeningBalanceForm
            open={isOpeningBalanceOpen}
            onOpenChange={open => {
              setIsOpeningBalanceOpen(open);
              if (!open) {
                setOpeningBalanceCustomer(null);
              }
            }}
            partyType="customer"
            party={
              openingBalanceCustomer
                ? {
                    id: openingBalanceCustomer.id,
                    name: openingBalanceCustomer.name,
                    mode: openingBalanceCustomer.mode,
                    openingBalance: openingBalanceCustomer.openingBalance,
                    openingBalanceDate: openingBalanceCustomer.openingBalanceDate
                  }
                : null
            }
          />
        )}
        <ArchiveDialog
          open={!!archiveId}
          onOpenChange={open => !open && setArchiveId(null)}
          type="customer"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </>
    );
  } else {
    return <p className="text-center text-gray-500 py-8">No customers found</p>;
  }
}
function AddCustomerButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
      >
        <Plus className="h-4 w-4 mr-2" />
        Add Customer
      </Button>
      <CustomerForm open={open} onOpenChange={setOpen} />
    </>
  );
}
export default function CustomersClient({
  customers,
  total,
  page,
  pageSize,
  cities,
  session
}: {
  customers?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  cities?: any;
  session?: any;
}) {
  const { settings } = useSettings();
  const { mode } = useBusinessMode();
  const { setFilter, getFilter, updateUrl, clearFilters } = useUrlFilters();
  const [isSearching, setIsSearching] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchValue, setSearchValue] = useState(getFilter("search") || "");
  const canCreate = hasPermission(session, PERMISSIONS.CUSTOMERS, "canCreate");
  const canExport = hasPermission(session, PERMISSIONS.CUSTOMERS, "canExport");
  const totalPages = Math.ceil(total / pageSize);
  const typeFilter = getFilter("type") || "all";
  const cityFilter = getFilter("city") || "all";
  const cityOptions = cities.map(city => ({
    value: city,
    label: city
  }));
  const activeFilterCount = [+(typeFilter !== "all"), +(cityFilter !== "all")].reduce(
    (count, active) => count + active,
    0
  );
  const handleFilterChange = (key, value) => {
    setFilter(key, value);
  };
  const handleDelete = async id => {
    try {
      const response = await fetch(`/api/customers/${id}?mode=${mode}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive customer");
      }
      toast.success("Customer archived successfully");
      updateUrl({
        page: "1"
      });
    } catch (error) {
      toast.error(error.message);
    }
  };
  const getExportColumns = () => [
    {
      header: "Name",
      accessor: "name"
    },
    {
      header: "Phone",
      accessor: customer => (customer.phones?.length > 0 ? formatPhone(customer.phones[0]) : "-")
    },
    {
      header: "City",
      accessor: customer => customer.city || "-"
    },
    {
      header: "Type",
      accessor: "type"
    },
    {
      header: "Area",
      accessor: customer => customer.area || "-"
    }
  ];
  const handleExportExcel = () => {
    exportToExcel(customers, getExportColumns(), `customers-${settings.companyName}`);
  };
  const handleExportPDF = () => {
    const headerLines = [];
    if (searchValue) {
      headerLines.push(`Search Query: "${searchValue}"`);
    }
    if (typeFilter !== "all") {
      headerLines.push(`Type Filter: ${typeFilter}`);
    }
    if (cityFilter !== "all") {
      headerLines.push(`City Filter: ${cityFilter}`);
    }
    if (headerLines.length === 0) {
      headerLines.push("All Customers List");
    }
    exportToPDF(
      customers,
      getExportColumns(),
      "Customers Report",
      "customers-report",
      settings.companyName,
      "landscape",
      headerLines
    );
  };
  return (
    <>
      <PrintStyles showRateColumn={false} grayscale />
      <div id="print-area">
        <PrintHeader
          title="Customers Report"
          filters={{
            Type: typeFilter !== "all" ? typeFilter : "All Types",
            City: cityFilter !== "all" ? cityFilter : "All Cities",
            Search: searchValue || null
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 no-print">
            <div className="w-full lg:w-auto">
              <h1 className="text-2xl md:text-3xl font-bold">Customers</h1>
              <p className="text-sm md:text-base text-muted-foreground mt-1">
                Manage your customers and buyers ({total}
                {" total)"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <div className="hidden lg:flex items-center gap-2">
                {canExport && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-11">
                        <Download className="h-4 w-4 mr-2" />
                        Export
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={handleExportExcel}>Export to Excel</DropdownMenuItem>
                      <DropdownMenuItem onClick={handleExportPDF}>Export to PDF</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button variant="outline" className="h-11" onClick={() => window.print()}>
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
                {canCreate && <BulkImportDialog type="customers" />}
              </div>
              <div className="flex lg:hidden flex-1 items-center gap-2">
                <div className="flex-1 flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowFilters(!showFilters)}
                    className="h-11 flex-1 sm:flex-none"
                  >
                    <Funnel className="h-4 w-4 mr-2" />
                    Filters
                    {activeFilterCount > 0 && (
                      <span className="ml-2 px-2 py-0.5 text-xs bg-emerald-500 text-white rounded-full">
                        {activeFilterCount}
                      </span>
                    )}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-11 px-3">
                        <EllipsisVertical className="h-4 w-4" />
                        <span className="ml-2 hidden sm:inline">Actions</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      {canExport && (
                        <>
                          <DropdownMenuItem onClick={handleExportExcel}>
                            <Download className="h-4 w-4 mr-2" />
                            Export Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleExportPDF}>
                            <Download className="h-4 w-4 mr-2" />
                            Export PDF
                          </DropdownMenuItem>
                        </>
                      )}
                      <DropdownMenuItem onClick={() => window.print()}>
                        <Printer className="h-4 w-4 mr-2" />
                        Print Customers
                      </DropdownMenuItem>
                      {canCreate && (
                        <div className="p-1">
                          <BulkImportDialog type="customers" />
                        </div>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {(activeFilterCount > 0 || searchValue) && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="h-11 border">
                      <XIcon className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="w-full sm:w-auto lg:w-auto pt-2 sm:pt-0 no-print">
                {canCreate && <AddCustomerButton />}
              </div>
              <div className="hidden lg:flex items-center gap-2">
                <Button variant="outline" onClick={() => setShowFilters(!showFilters)} className="h-11">
                  <Funnel className="h-4 w-4 mr-2" />
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="ml-2 px-2 py-0.5 text-xs bg-emerald-500 text-white rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
                {(activeFilterCount > 0 || searchValue) && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="h-11">
                    <XIcon className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div className="relative no-print">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search customers..."
              value={searchValue}
              onChange={event => {
                let timeout;
                const value = event.target.value;
                setSearchValue(value);
                setIsSearching(true);
                timeout = setTimeout(() => {
                  updateUrl({
                    search: value,
                    page: "1"
                  });
                  setIsSearching(false);
                }, 300);
                return () => clearTimeout(timeout);
              }}
              className="pl-10 pr-10 h-11"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              {searchValue ? (
                isSearching ? (
                  <LoaderCircle className="h-5 w-5 animate-spin text-emerald-600" />
                ) : (
                  <button
                    onClick={() => {
                      setSearchValue("");
                      clearFilters();
                    }}
                    className="p-1 hover:bg-muted cursor-pointer rounded-full transition-colors"
                  >
                    <XIcon className="h-4 w-4 text-muted-foreground" />
                  </button>
                )
              ) : null}
            </div>
          </div>
          {showFilters && (
            <Card className="glass-card no-print">
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Filters</h3>
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      <XIcon className="h-4 w-4 mr-1" />
                      Clear All
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Customer Type</Label>
                      <Command
                        value={typeFilter}
                        onValueChange={value => handleFilterChange("type", value)}
                        options={[
                          {
                            value: "all",
                            label: "All Types"
                          },
                          {
                            value: "SHOP",
                            label: "Shop"
                          },
                          {
                            value: "COMPANY",
                            label: "Company"
                          },
                          {
                            value: "INDIVIDUAL",
                            label: "Individual"
                          }
                        ]}
                        placeholder="Select type..."
                        searchPlaceholder="Search types..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>City</Label>
                      <Command
                        value={cityFilter}
                        onValueChange={value => handleFilterChange("city", value)}
                        options={[
                          {
                            value: "all",
                            label: "All Cities"
                          },
                          ...cityOptions
                        ]}
                        placeholder="Select city..."
                        searchPlaceholder="Search cities..."
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>All Customers</CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerList customers={customers} session={session} onDelete={handleDelete} />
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
        </div>
      </div>
    </>
  );
}
