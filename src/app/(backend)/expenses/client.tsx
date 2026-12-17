import { format } from "date-fns";
import { Download, Printer, Funnel, Plus, XIcon, Pencil, Trash2, EllipsisVertical } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { ExpenseForm } from "@/components/forms/expense-form";
import { Pagination } from "@/components/pagination";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/contexts/settings-context";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { normalizeBusinessMode } from "@/lib/business-mode";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { useSearchParams, useRouter } from "@/lib/navigation";
import { hasPermission as checkPermission } from "@/lib/permission-utils";
import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS } from "@/lib/permissions";
import { toTitleCase } from "@/lib/string-case";
import { formatCurrency } from "@/lib/utils";
function ExpensesTable({
  expenses,
  vehicles,
  employees,
  accounts,
  session,
  onDelete
}: {
  expenses?: any;
  vehicles?: any;
  employees?: any;
  accounts?: any;
  session?: any;
  onDelete?: (...args: any[]) => any;
}) {
  const [editingExpense, setEditingExpense] = useState(null);
  const [archiveId, setArchiveId] = useState(null);
  const [archiveName, setArchiveName] = useState("");
  const canEdit = hasPermission(session, PERMISSIONS.EXPENSES, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.EXPENSES, "canDelete");
  const showActions = canEdit || canDelete;
  if (expenses.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No expenses found</p>
        <p className="text-sm mt-1">Record your first expense to get started</p>
      </div>
    );
  } else {
    return (
      <>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Expense #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Amount</TableHead>
                {showActions && <TableHead className="w-[100px] no-print">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map(expense => (
                <TableRow key={expense.id}>
                  <TableCell className="font-medium">{expense.expenseNumber}</TableCell>
                  <TableCell>{format(new Date(expense.expenseDate), "PP")}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="print:text-black print:border-black">
                      {toTitleCase(expense.type)}
                    </Badge>
                  </TableCell>
                  <TableCell>{expense.vehicles?.[0]?.vehicle?.vehicleNumber || "-"}</TableCell>
                  <TableCell>{expense.employee?.name || "-"}</TableCell>
                  <TableCell>
                    <Badge className="print:bg-transparent print:text-black print:border print:border-black">
                      {expense.paymentMethod}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs truncate">{expense.notes || "-"}</TableCell>
                  <TableCell className="font-medium">{formatCurrency(expense.amount)}</TableCell>
                  {showActions && (
                    <TableCell className="no-print">
                      <div className="flex gap-1">
                        {canEdit && (
                          <Button variant="ghost" size="icon" onClick={() => setEditingExpense(expense)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setArchiveId(expense.id);
                              setArchiveName(expense.expenseNumber);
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
              <TableRow className="bg-muted/50 font-semibold border-t-2 print:bg-transparent print:border-black print:text-black">
                <TableCell colSpan={7} className="text-right print:pr-4">
                  Grand Total
                </TableCell>
                <TableCell className="font-bold whitespace-nowrap">
                  {formatCurrency(expenses.reduce((total, expense) => total + Number(expense.amount), 0))}
                </TableCell>
                {showActions && <TableCell className="no-print" />}
              </TableRow>
            </TableBody>
          </Table>
        </div>
        {editingExpense && (
          <ExpenseForm
            open={!!editingExpense}
            onOpenChange={open => !open && setEditingExpense(null)}
            vehicles={vehicles}
            employees={employees}
            accounts={accounts}
            expense={editingExpense}
          />
        )}
        <ArchiveDialog
          open={!!archiveId}
          onOpenChange={open => !open && setArchiveId(null)}
          type="expense"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </>
    );
  }
}
export default function ExpensesClient({
  expenses,
  total,
  page,
  pageSize,
  vehicles,
  employees,
  accounts,
  expenseCategories,
  session
}: {
  expenses?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  vehicles?: any;
  employees?: any;
  accounts?: any;
  expenseCategories?: any;
  session?: any;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [dateMode, setDateMode] = useState("single");
  const { setFilter, getFilter, updateUrl } = useUrlFilters();
  const { settings } = useSettings();
  const searchParams = useSearchParams();
  const router = useRouter();
  const canCreate = checkPermission(session, PERMISSIONS.EXPENSES, "canCreate");
  const canExport = checkPermission(session, PERMISSIONS.EXPENSES, "canExport");
  const totalPages = Math.ceil(total / pageSize);
  const currentMode = normalizeBusinessMode(searchParams.get("mode"));
  const handleFilterChange = (key, value) => {
    setFilter(key, value);
  };
  const handleDelete = async id => {
    try {
      const response = await fetch(`/api/expenses/${id}?mode=${currentMode}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive expense");
      }
      toast.success("Expense archived successfully");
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
  const typeFilter = searchParams.get("type") || "all";
  const vehicleFilter = searchParams.get("vehicleId") || "all";
  const employeeFilter = searchParams.get("employeeId") || "all";
  const paymentMethodFilter = searchParams.get("paymentMethod") || "all";
  const expenseTypeOptions =
    expenseCategories.length > 0
      ? expenseCategories
      : [
          {
            value: "FUEL",
            label: "Fuel"
          },
          {
            value: "LOADER",
            label: "Loader"
          },
          {
            value: "FOOD",
            label: "Food"
          },
          {
            value: "MAINTENANCE",
            label: "Maintenance"
          },
          {
            value: "SALARY",
            label: "Salary"
          },
          {
            value: "OTHER",
            label: "Other"
          }
        ];
  const vehicleOptions = vehicles.map(vehicle => ({
    value: vehicle.id,
    label: vehicle.vehicleNumber
  }));
  const employeeOptions = employees.map(employee => ({
    value: employee.id,
    label: employee.name
  }));
  const getExportColumns = () => [
    {
      header: "Expense #",
      accessor: "expenseNumber"
    },
    {
      header: "Date",
      accessor: expense => format(new Date(expense.expenseDate), "PP")
    },
    {
      header: "Type",
      accessor: expense => toTitleCase(expense.type)
    },
    {
      header: "Vehicle",
      accessor: expense => expense.vehicles?.[0]?.vehicle?.vehicleNumber || "-"
    },
    {
      header: "Employee",
      accessor: expense => expense.employee?.name || "-"
    },
    {
      header: "Payment Method",
      accessor: "paymentMethod"
    },
    {
      header: "Notes",
      accessor: "notes"
    },
    {
      header: "Amount",
      accessor: expense => expense.amount,
      format: amount => formatCurrency(amount)
    }
  ];
  const handleExportExcel = () => {
    const columns = getExportColumns();
    const totalAmount = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
    const totalsRow = columns.map(column =>
      column.header === "Amount" ? formatCurrency(totalAmount) : column.header === "Notes" ? "TOTAL:" : ""
    );
    exportToExcel(expenses, columns, `expenses-${settings.companyName}`, [totalsRow]);
  };
  const handleExportPDF = () => {
    const columns = getExportColumns();
    const totalAmount = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
    const headerLines = [];
    if (typeFilter !== "all") {
      const typeLabel =
        expenseTypeOptions.find(option => option.value === typeFilter)?.label || toTitleCase(typeFilter);
      headerLines.push(`Type: ${typeLabel}`);
    }
    if (vehicleFilter !== "all") {
      const vehicle = vehicles.find(item => item.id === vehicleFilter);
      headerLines.push(`Vehicle: ${vehicle?.vehicleNumber || "Unknown"}`);
    }
    if (employeeFilter !== "all") {
      const employee = employees.find(item => item.id === employeeFilter);
      headerLines.push(`Employee: ${employee?.name || "Unknown"}`);
    }
    if (paymentMethodFilter !== "all") {
      headerLines.push(`Payment Method: ${paymentMethodFilter}`);
    }
    const fromDate = getFilter("fromDate");
    const toDate = getFilter("toDate");
    const date = getFilter("date");
    if (dateMode === "range" && fromDate && toDate) {
      headerLines.push(`Period: ${format(new Date(fromDate), "PP")} - ${format(new Date(toDate), "PP")}`);
    } else if (dateMode === "single" && date) {
      headerLines.push(`Date: ${format(new Date(date), "PP")}`);
    }
    const totalsRow = columns.map(column =>
      column.header === "Amount" ? formatCurrency(totalAmount) : column.header === "Notes" ? "TOTAL:" : ""
    );
    exportToPDF(
      expenses,
      columns,
      "Expenses Report",
      "expenses-report",
      settings.companyName,
      "landscape",
      headerLines,
      [totalsRow]
    );
  };
  return (
    <>
      <PrintStyles showRateColumn={false} grayscale />
      <div id="print-area">
        <PrintHeader
          title="Expenses Report"
          filters={{
            "Date Filter":
              dateMode === "range"
                ? `${getFilter("fromDate") || "Start"} - ${getFilter("toDate") || "End"}`
                : getFilter("date") || "All Time"
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 no-print">
            <div className="w-full lg:w-auto">
              <h1 className="text-2xl md:text-3xl font-bold">Expenses</h1>
              <p className="text-sm md:text-base text-muted-foreground mt-1">Track and manage business expenses</p>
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
                <Button variant="outline" onClick={() => window.print()} className="h-11">
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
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
                        Print Expenses
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              <div className="w-full sm:w-auto lg:w-auto pt-2 sm:pt-0 no-print">
                {canCreate && (
                  <Button
                    onClick={() => setIsFormOpen(true)}
                    className="w-full sm:w-auto h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 font-semibold"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    New Expense
                  </Button>
                )}
              </div>
              <div className="hidden lg:block">
                <Button variant="outline" onClick={() => setShowFilters(!showFilters)} className="h-11">
                  <Funnel className="h-4 w-4 mr-2" />
                  Filters
                </Button>
              </div>
            </div>
          </div>
          {showFilters && (
            <Card className="glass-card no-print">
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Filters</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        updateUrl({
                          date: "",
                          fromDate: "",
                          toDate: "",
                          type: "",
                          vehicleId: "",
                          employeeId: "",
                          paymentMethod: "",
                          page: "1"
                        });
                      }}
                    >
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
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Command
                        value={typeFilter}
                        onValueChange={value => handleFilterChange("type", value)}
                        options={[
                          {
                            value: "all",
                            label: "All Types"
                          },
                          ...expenseTypeOptions
                        ]}
                        placeholder="Select type..."
                        searchPlaceholder="Search types..."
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
                    <div className="space-y-2">
                      <Label>Employee</Label>
                      <Command
                        value={employeeFilter}
                        onValueChange={value => handleFilterChange("employeeId", value)}
                        options={[
                          {
                            value: "all",
                            label: "All Employees"
                          },
                          ...employeeOptions
                        ]}
                        placeholder="Select employee..."
                        searchPlaceholder="Search employees..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Payment Method</Label>
                      <Command
                        value={paymentMethodFilter}
                        onValueChange={value => handleFilterChange("paymentMethod", value)}
                        options={[
                          {
                            value: "all",
                            label: "All Methods"
                          },
                          {
                            value: "CASH",
                            label: "Cash"
                          },
                          {
                            value: "BANK",
                            label: "Bank"
                          },
                          {
                            value: "CHEQUE",
                            label: "Cheque"
                          },
                          {
                            value: "ONLINE",
                            label: "Online"
                          }
                        ]}
                        placeholder="Select method..."
                        searchPlaceholder="Search methods..."
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Recent Expenses</CardTitle>
            </CardHeader>
            <CardContent>
              <ExpensesTable
                expenses={expenses}
                vehicles={vehicles}
                employees={employees}
                accounts={accounts}
                session={session}
                onDelete={handleDelete}
              />
            </CardContent>
          </Card>
          {totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={total}
              onPageChange={nextPage =>
                updateUrl({
                  page: nextPage.toString()
                })
              }
              onPageSizeChange={nextSize =>
                updateUrl({
                  pageSize: nextSize.toString(),
                  page: "1"
                })
              }
            />
          )}
          <ExpenseForm
            open={isFormOpen}
            onOpenChange={setIsFormOpen}
            vehicles={vehicles}
            employees={employees}
            accounts={accounts}
            mode={currentMode}
          />
        </div>
      </div>
    </>
  );
}
