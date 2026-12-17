import { format } from "date-fns";
import { Download, Printer, EllipsisVertical, Plus, ArrowRightLeft, Eye, Funnel, ExternalLink, Share2 } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { FilterToggle } from "@/components/filter-toggle";
import { ExpenseForm } from "@/components/forms/expense-form";
import { PartyAdjustmentForm } from "@/components/forms/party-adjustment-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { PurchaseForm } from "@/components/forms/purchase-form";
import { SaleForm } from "@/components/forms/sale-form";
import { Pagination } from "@/components/pagination";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { ShareLedgerDialog } from "@/components/share-ledger-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem
} from "@/components/ui/dropdown-menu";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { useSettings } from "@/contexts/settings-context";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { lineAmount } from "@/lib/accounting/amounts";
import { getBusinessModeDisplayLabel, getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { formatCurrency, cn } from "@/lib/utils";
const PARTY_ADJUSTMENT_PREFIX = "JV-ADJ-";
function isPartyAdjustmentReference(reference) {
  return !!reference && !!reference.startsWith(PARTY_ADJUSTMENT_PREFIX);
}
// B2B admin entries: money given to a customer / received from a vendor (no Payment row; delete and enter again to fix).
const isPartyCashReference = reference =>
  typeof reference == "string" && (reference.startsWith("JV-GIVE-") || reference.startsWith("JV-VREC-"));
const isModeTransferInReference = reference => typeof reference == "string" && reference.startsWith("JV-MTR-IN-");
const getTransactionTypeLabel = entry => {
  if (isModeTransferInReference(entry.reference)) {
    return "Mode Transfer";
  }
  if (isPartyAdjustmentReference(entry.reference)) {
    return "Party Adjustment";
  }
  if (isPartyCashReference(entry.reference)) {
    return entry.reference.startsWith("JV-GIVE-") ? "Given to customer" : "Received from vendor";
  }
  if (typeof entry.reference == "string" && entry.reference.startsWith("JV-ADV-")) {
    return "From Advance Khata";
  }
  const type = entry.transactionType;
  switch (type) {
    case "PURCHASE":
      return "Purchase";
    case "SALE":
      return "Sale";
    case "EXPENSE":
      return `Expense: ${entry.expense?.type || ""}`;
    case "PAYMENT":
      return "Payment";
    case "RECEIPT":
      return "Receipt";
    case "OPENING_BALANCE":
      return "Opening Balance";
    case "COMMISSION":
      return "Commission";
    default:
      return entry.reference || type;
  }
};
const getReference = entry =>
  entry.transactionType === "OPENING_BALANCE" ? "Opening Balance" : entry.invoiceNumber || entry.paymentNumber || "-";
const COLUMNS = [
  {
    key: "date",
    label: "Date"
  },
  {
    key: "invoice",
    label: "Invoice"
  },
  {
    key: "vehicle",
    label: "Vehicle"
  },
  {
    key: "reference",
    label: "Reference"
  },
  {
    key: "weight",
    label: "Weight (KG)"
  },
  {
    key: "rate",
    label: "Rate/Kg"
  },
  {
    key: "debit",
    label: "Debit"
  },
  {
    key: "credit",
    label: "Credit"
  },
  {
    key: "balance",
    label: "Balance"
  },
  {
    key: "notes",
    label: "Notes"
  }
];
const DEFAULT_VISIBLE_COLUMNS = {
  date: true,
  invoice: true,
  vehicle: false,
  reference: true,
  weight: true,
  rate: true,
  debit: true,
  credit: true,
  balance: true,
  notes: false
};
const getEntryNotes = entry => {
  for (let note of [entry.notes, entry.b2cPurchase?.notes, entry.b2cSale?.notes, entry.expense?.notes]) {
    if (typeof note == "string" && note.trim()) {
      return note.trim();
    }
  }
  return "-";
};
const getVehicleNumbers = entry => {
  const vehicleNumber = entry.b2cPurchase?.vehicle?.vehicleNumber || entry.b2cSale?.vehicle?.vehicleNumber;
  if (typeof vehicleNumber == "string" && vehicleNumber.trim()) {
    return vehicleNumber.trim();
  }
  const expenseVehicles = Array.isArray(entry.expense?.vehicles)
    ? entry.expense.vehicles
        .map(item => item?.vehicle?.vehicleNumber)
        .filter(number => typeof number == "string" && number.trim().length > 0)
    : [];
  if (expenseVehicles.length > 0) {
    return expenseVehicles.join(", ");
  } else {
    return "-";
  }
};
export default function LedgerClient({
  mode,
  ledger,
  total,
  openingBalance,
  page,
  pageSize,
  vendors,
  customers,
  accounts,
  vehicles,
  employees,
  hasEntityFilter,
  companyInfo,
  session,
  defaultFromDate,
  defaultToDate,
  vehicleId
}: {
  mode?: string;
  ledger?: any;
  total?: number;
  openingBalance?: any;
  page?: number;
  pageSize?: number;
  vendors?: any;
  customers?: any;
  accounts?: any;
  vehicles?: any;
  employees?: any;
  hasEntityFilter?: boolean;
  companyInfo?: any;
  session?: any;
  defaultFromDate?: any;
  defaultToDate?: any;
  vehicleId?: string;
}) {
  const { settings } = useSettings();
  const modeLabel = getBusinessModeDisplayLabel(mode);
  const [isPaymentFormOpen, setIsPaymentFormOpen] = useState(false);
  const [isAdjustmentFormOpen, setIsAdjustmentFormOpen] = useState(false);
  const { setFilter, setPage, setPageSize, clearFilters, getFilter, updateUrl } = useUrlFilters();
  const [showFilters, setShowFilters] = useState(true);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [expandedNotes, setExpandedNotes] = useState({});
  const [expenseTypeOptions, setExpenseTypeOptions] = useState([]);
  const filters = {
    customerId: getFilter("customerId"),
    vendorId: getFilter("vendorId"),
    expenseType: getFilter("expenseType"),
    vehicleId: getFilter("vehicleId"),
    fromDate: getFilter("fromDate"),
    toDate: getFilter("toDate")
  };
  const hasPartyFilter = !!filters.customerId || !!filters.vendorId || !!filters.expenseType || !!filters.vehicleId;
  useEffect(() => {
    if (!hasPartyFilter) {
      return;
    }
    const fromDate = getFilter("fromDate");
    const toDate = getFilter("toDate");
    if (!fromDate && !toDate && defaultFromDate && defaultToDate) {
      updateUrl({
        fromDate: defaultFromDate,
        toDate: defaultToDate,
        page: "1"
      });
    }
  }, [hasPartyFilter, defaultFromDate, defaultToDate, getFilter, updateUrl]);
  useEffect(() => {
    let isActive = true;
    fetch("/api/expense-categories")
      .then(response => response.json())
      .then(categories => {
        if (isActive) {
          if (Array.isArray(categories)) {
            setExpenseTypeOptions([
              {
                value: "all",
                label: "All Expenses"
              },
              ...categories.map(category => ({
                value: category.name,
                label: category.name.charAt(0).toUpperCase() + category.name.slice(1).toLowerCase()
              }))
            ]);
          } else {
            setExpenseTypeOptions([
              {
                value: "all",
                label: "All Expenses"
              }
            ]);
          }
        }
      })
      .catch(error => {
        if (isActive) {
          console.error("Failed to fetch categories", error);
        }
      });
    return () => {
      isActive = false;
    };
  }, []);
  const [isPurchaseFormOpen, setIsPurchaseFormOpen] = useState(false);
  const [isSaleFormOpen, setIsSaleFormOpen] = useState(false);
  const [isExpenseFormOpen, setIsExpenseFormOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [editingSale, setEditingSale] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingAdjustment, setEditingAdjustment] = useState(null);
  const canExport = hasPermission(session, PERMISSIONS.LEDGER, "canExport");
  const canCreate = hasPermission(session, PERMISSIONS.LEDGER, "canCreate");
  const canEdit = hasPermission(session, PERMISSIONS.LEDGER, "canEdit");
  const totalPages = Math.ceil(total / pageSize);
  const visibleColumnCount = COLUMNS.filter(column => visibleColumns[column.key]).length;
  const showRate = visibleColumns.rate;
  const leadingColumnCount = COLUMNS.filter(
    column => visibleColumns[column.key] && !["debit", "credit", "balance"].includes(column.key)
  ).length;
  const filterFields = [
    {
      key: "customerId",
      label: "Customer",
      options: customers.map(customer => ({
        value: customer.id,
        label: customer.name
      }))
    },
    {
      key: "vendorId",
      label: "Vendor",
      hidden: false,
      options: vendors.map(vendor => ({
        value: vendor.id,
        label: vendor.personName || vendor.companyName
      }))
    },
    {
      key: "vehicleId",
      label: "Vehicle",
      hidden: false,
      options: vehicles.map(vehicle => ({
        value: vehicle.id,
        label: vehicle.vehicleNumber
      }))
    },
    {
      key: "expenseType",
      label: "Expense Type",
      hidden: false,
      options: expenseTypeOptions
    }
  ].filter(field => !field.hidden);
  const activeFilterCount = Object.values(filters).filter(value => value).length;
  const balancePerspective = filters.customerId ? "customer" : filters.vendorId ? "vendor" : "generic";
  // Share is offered when the ledger shows exactly one customer or vendor.
  const [isShareOpen, setIsShareOpen] = useState(false);
  const shareType = filters.customerId && !filters.vendorId ? "customer" : filters.vendorId && !filters.customerId ? "vendor" : null;
  const sharePartyId = shareType === "customer" ? filters.customerId : shareType === "vendor" ? filters.vendorId : null;
  const toDisplayBalance = balance => (balancePerspective === "customer" ? -balance : balance);
  const getBalanceClassName = balance => {
    const displayBalance = toDisplayBalance(balance);
    if (Math.abs(displayBalance) < 0.005) {
      return "text-muted-foreground";
    } else if (balancePerspective === "customer") {
      if (displayBalance >= 0) {
        return "text-emerald-600 dark:text-emerald-400";
      } else {
        return "text-blue-600 dark:text-blue-400";
      }
    } else if (balancePerspective === "vendor") {
      if (displayBalance >= 0) {
        return "text-amber-600 dark:text-amber-400";
      } else {
        return "text-blue-600 dark:text-blue-400";
      }
    } else if (balance >= 0) {
      return "text-emerald-600 dark:text-emerald-400";
    } else {
      return "text-red-600 dark:text-red-400";
    }
  };
  const formatBalance = balance => {
    const displayBalance = toDisplayBalance(balance);
    const isSettled = Math.abs(displayBalance) < 0.005;
    if (balancePerspective === "customer") {
      if (isSettled) {
        return `${formatCurrency(0)} Settled`;
      } else {
        return `${formatCurrency(Math.abs(displayBalance))} ${displayBalance >= 0 ? "Receivable" : "Advance"}`;
      }
    } else if (balancePerspective === "vendor") {
      if (isSettled) {
        return `${formatCurrency(0)} Settled`;
      } else {
        return `${formatCurrency(Math.abs(displayBalance))} ${displayBalance >= 0 ? "Payable" : "Advance"}`;
      }
    } else {
      return `${formatCurrency(Math.abs(balance))}${balance < 0 ? " CR" : ""}`;
    }
  };
  let runningBalance = openingBalance;
  const entries = ledger.map(entry => {
    runningBalance += entry.debit - entry.credit;
    return {
      ...entry,
      runningBalance
    };
  });
  const handleEdit = useCallback(entry => {
    if (typeof entry.reference == "string" && entry.reference.startsWith("JV-ADV-")) {
      window.alert(`This entry (${entry.reference}) was moved here from the Advance Khata. Change or delete it there.`);
      return;
    }
    if (isPartyCashReference(entry.reference)) {
      const label = entry.reference.startsWith("JV-GIVE-") ? "money given to this customer" : "money received from this vendor";
      if (!window.confirm(`Delete this ${label} (${entry.reference})? To change it, delete it and enter it again.`)) {
        return;
      }
      fetch(`/api/advances/party-cash/${encodeURIComponent(entry.reference)}?mode=${encodeURIComponent(entry.mode || "")}`, {
        method: "DELETE"
      })
        .then(async response => {
          if (!response.ok) {
            const data = await response.json().catch(() => null);
            throw Error(data?.error || "Could not delete");
          }
          window.location.reload();
        })
        .catch(error => window.alert(error.message));
      return;
    }
    if (isPartyAdjustmentReference(entry.reference)) {
      setEditingAdjustment({
        id: entry.reference,
        mode: entry.mode
      });
      setIsAdjustmentFormOpen(true);
      return;
    }
    switch (entry.transactionType) {
      case "PURCHASE":
        if (entry.b2cPurchase) {
          setEditingPurchase(entry.b2cPurchase);
          setIsPurchaseFormOpen(true);
        }
        break;
      case "SALE":
        if (entry.b2cSale) {
          setEditingSale(entry.b2cSale);
          setIsSaleFormOpen(true);
        }
        break;
      case "EXPENSE":
        if (entry.expense && typeof entry.expense.amount == "number") {
          setEditingExpense(entry.expense);
          setIsExpenseFormOpen(true);
        } else if (entry.expenseId) {
          const expenseMode = entry.mode || mode;
          fetch(`/api/expenses/${entry.expenseId}?mode=${encodeURIComponent(expenseMode)}`)
            .then(response => response.json())
            .then(expense => {
              setEditingExpense(expense);
              setIsExpenseFormOpen(true);
            })
            .catch(() => {
              setEditingExpense({
                id: entry.expenseId,
                type: entry.expense?.type,
                notes: entry.expense?.notes,
                expenseDate: entry.date,
                amount: entry.debit || entry.credit,
                mode: expenseMode
              });
              setIsExpenseFormOpen(true);
            });
        }
        break;
      case "PAYMENT":
        if (entry.vendorId) {
          setEditingPayment({
            id: entry.id,
            type: "VENDOR",
            date: entry.date,
            personId: entry.vendorId,
            amount: lineAmount({
              debit: entry.debit || 0,
              credit: entry.credit || 0
            }),
            paymentMethod: entry.paymentMethod,
            accountId: entry.accountId,
            chequeNumber: entry.chequeNumber,
            chequeBank: entry.chequeBank,
            chequeClearDate: entry.chequeClearDate,
            onlineRef: entry.onlineRef,
            reference: entry.reference,
            notes: entry.notes,
            mode: entry.mode
          });
          setIsPaymentFormOpen(true);
        }
        break;
      case "RECEIPT":
        if (entry.customerId) {
          setEditingPayment({
            id: entry.id,
            type: "CUSTOMER",
            date: entry.date,
            personId: entry.customerId,
            amount: lineAmount({
              debit: entry.debit || 0,
              credit: entry.credit || 0
            }),
            paymentMethod: entry.paymentMethod,
            accountId: entry.accountId,
            chequeNumber: entry.chequeNumber,
            chequeBank: entry.chequeBank,
            chequeClearDate: entry.chequeClearDate,
            onlineRef: entry.onlineRef,
            reference: entry.reference,
            notes: entry.notes,
            mode: entry.mode
          });
          setIsPaymentFormOpen(true);
        }
    }
  }, []);
  const handleExportExcel = () => {
    const columns = [
      ...(visibleColumns.date
        ? [
            {
              header: "Date",
              accessor: entry => format(new Date(entry.date), "PP")
            }
          ]
        : []),
      ...(visibleColumns.invoice
        ? [
            {
              header: "Invoice",
              accessor: entry => getReference(entry)
            }
          ]
        : []),
      ...(visibleColumns.vehicle
        ? [
            {
              header: "Vehicle",
              accessor: entry => {
                const vehicleNumbers = getVehicleNumbers(entry);
                if (vehicleNumbers === "-") {
                  return "";
                } else {
                  return vehicleNumbers;
                }
              }
            }
          ]
        : []),
      ...(visibleColumns.reference
        ? [
            {
              header: "Reference",
              accessor: entry => getTransactionTypeLabel(entry)
            }
          ]
        : []),
      ...(visibleColumns.notes
        ? [
            {
              header: "Notes",
              accessor: entry => getEntryNotes(entry)
            }
          ]
        : []),
      ...(visibleColumns.weight
        ? [
            {
              header: "Weight (KG)",
              accessor: entry => entry.weightKg ?? ""
            }
          ]
        : []),
      ...(visibleColumns.rate
        ? [
            {
              header: "Rate/Kg",
              accessor: entry => entry.ratePerKg ?? ""
            }
          ]
        : []),
      ...(visibleColumns.debit
        ? [
            {
              header: "Debit",
              accessor: entry => entry.debit || 0
            }
          ]
        : []),
      ...(visibleColumns.credit
        ? [
            {
              header: "Credit",
              accessor: entry => entry.credit || 0
            }
          ]
        : []),
      ...(visibleColumns.balance
        ? [
            {
              header: "Balance",
              accessor: entry => toDisplayBalance(entry.runningBalance)
            }
          ]
        : [])
    ];
    const totalsRow = columns.map(column =>
      column.header === "Debit"
        ? totalDebit
        : column.header === "Credit"
          ? totalCredit
          : column.header === "Balance"
            ? toDisplayBalance(closingBalance)
            : ""
    );
    const lastTextIndex = columns.findLastIndex(column => !["Debit", "Credit", "Balance"].includes(column.header));
    if (lastTextIndex >= 0) {
      totalsRow[lastTextIndex] = "TOTALS:";
    }
    exportToExcel(entries, columns, `ledger-${settings.companyName}`, [totalsRow]);
  };
  const handleExportPDF = () => {
    const headerLines = [];
    if (filters.customerId) {
      headerLines.push(`Mode: ${modeLabel}`);
      const customerName = customers.find(customer => customer.id === filters.customerId)?.name || "Unknown";
      headerLines.push(`Customer: ${customerName}`);
    } else if (filters.vendorId) {
      headerLines.push(`Mode: ${modeLabel}`);
      const vendor = vendors.find(item => item.id === filters.vendorId);
      const vendorName = vendor?.personName || "Unknown";
      const companySuffix = vendor?.companyName ? ` (${vendor.companyName})` : "";
      headerLines.push(`Vendor: ${vendorName}${companySuffix}`);
    } else if (filters.expenseType) {
      headerLines.push(`Mode: ${modeLabel}`);
      headerLines.push(`Expense Type: ${filters.expenseType === "all" ? "All Expenses" : filters.expenseType}`);
    } else {
      headerLines.push(`Mode: ${modeLabel}`);
    }
    if (filters.fromDate && filters.toDate) {
      headerLines.push(
        `From: ${format(new Date(filters.fromDate), "PP")}   To: ${format(new Date(filters.toDate), "PP")}`
      );
    } else {
      headerLines.push(`Generated: ${format(new Date(), "PP")}`);
    }
    const columns = [
      ...(visibleColumns.date
        ? [
            {
              header: "Date",
              accessor: entry => format(new Date(entry.date), "PP")
            }
          ]
        : []),
      ...(visibleColumns.invoice
        ? [
            {
              header: "Invoice",
              accessor: entry => getReference(entry)
            }
          ]
        : []),
      ...(visibleColumns.vehicle
        ? [
            {
              header: "Vehicle",
              accessor: entry => getVehicleNumbers(entry)
            }
          ]
        : []),
      ...(visibleColumns.reference
        ? [
            {
              header: "Reference",
              accessor: entry => getTransactionTypeLabel(entry)
            }
          ]
        : []),
      ...(visibleColumns.notes
        ? [
            {
              header: "Notes",
              accessor: entry => getEntryNotes(entry)
            }
          ]
        : []),
      ...(visibleColumns.weight
        ? [
            {
              header: "Weight (KG)",
              accessor: entry => entry.weightKg ?? "-"
            }
          ]
        : []),
      ...(visibleColumns.rate
        ? [
            {
              header: "Rate/Kg",
              accessor: entry => (entry.ratePerKg != null ? entry.ratePerKg.toFixed(2) : "-")
            }
          ]
        : []),
      ...(visibleColumns.debit
        ? [
            {
              header: "Debit",
              accessor: entry => entry.debit || 0
            }
          ]
        : []),
      ...(visibleColumns.credit
        ? [
            {
              header: "Credit",
              accessor: entry => entry.credit || 0
            }
          ]
        : []),
      ...(visibleColumns.balance
        ? [
            {
              header: "Balance",
              accessor: entry => formatBalance(entry.runningBalance)
            }
          ]
        : [])
    ];
    const totalsRow = columns.map(column =>
      column.header === "Debit"
        ? formatCurrency(totalDebit)
        : column.header === "Credit"
          ? formatCurrency(totalCredit)
          : column.header === "Balance"
            ? formatBalance(closingBalance)
            : ""
    );
    const lastTextIndex = columns.findLastIndex(column => !["Debit", "Credit", "Balance"].includes(column.header));
    if (lastTextIndex >= 0) {
      totalsRow[lastTextIndex] = "TOTALS:";
    }
    exportToPDF(entries, columns, "Ledger Report", "ledger", settings.companyName, "landscape", headerLines, [
      totalsRow
    ]);
  };
  const totalDebit = entries.reduce((sum, entry) => sum + entry.debit, 0);
  const totalCredit = entries.reduce((sum, entry) => sum + entry.credit, 0);
  const closingBalance = entries[entries.length - 1]?.runningBalance || openingBalance;
  const handlePrint = () => {};
  return (
    <>
      <PrintStyles showRateColumn={showRate} grayscale />
      {shareType && (
        <ShareLedgerDialog
          open={isShareOpen}
          onOpenChange={setIsShareOpen}
          partyType={shareType}
          partyId={sharePartyId}
          canReset={hasPermission(session, shareType === "customer" ? PERMISSIONS.CUSTOMERS : PERMISSIONS.VENDORS, "canEdit")}
        />
      )}
      <div id="print-area">
        <PrintHeader
          title="Ledger Report"
          companyInfo={{
            name: settings.companyName,
            address: settings.companyAddress,
            phone: settings.companyPhone,
            email: settings.companyEmail
          }}
          leftContent={
            <div className="space-y-1">
              {filters.customerId && (
                <div className="font-semibold text-lg">
                  Customer: {customers.find(customer => customer.id === filters.customerId)?.name || "Unknown"}
                </div>
              )}
              {filters.vendorId && (
                <div className="font-semibold text-lg">
                  Vendor: {vendors.find(vendor => vendor.id === filters.vendorId)?.personName || "Unknown"}
                  {vendors.find(vendor => vendor.id === filters.vendorId)?.companyName && (
                    <span className="text-muted-foreground ml-2 text-sm font-normal">
                      ({vendors.find(vendor => vendor.id === filters.vendorId)?.companyName})
                    </span>
                  )}
                </div>
              )}
              {filters.vehicleId && (
                <div className="font-semibold text-lg">
                  Vehicle: {vehicles.find(vehicle => vehicle.id === filters.vehicleId)?.vehicleNumber || "Unknown"}
                </div>
              )}
              {filters.expenseType && (
                <div className="font-semibold text-lg">
                  Expense Type: {filters.expenseType === "all" ? "All Expenses" : filters.expenseType}
                </div>
              )}
            </div>
          }
          rightContent={
            filters.fromDate && filters.toDate ? (
              <div className="text-sm font-medium">
                <div>
                  {"From: "}
                  {format(new Date(filters.fromDate), "PP")}
                </div>
                <div>
                  {"To: "}
                  {format(new Date(filters.toDate), "PP")}
                </div>
              </div>
            ) : null
          }
          filters={{
            Mode: modeLabel
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 no-print">
            <div className="w-full lg:w-auto">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-bold">Ledger</h1>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
                    getBusinessModeBadgeClassName(mode)
                  )}
                >
                  {modeLabel}
                </span>
              </div>
              <p className="text-sm md:text-base text-muted-foreground mt-1">
                View transaction ledgers and balances ({total}
                {" entries)"}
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
                <Button variant="outline" onClick={() => window.print()} className="h-11">
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
                {sharePartyId && (
                  <Button variant="outline" onClick={() => setIsShareOpen(true)} className="h-11">
                    <Share2 className="h-4 w-4 mr-2 text-emerald-600" />
                    Share
                  </Button>
                )}
              </div>
              <div className="flex lg:hidden flex-1 items-center gap-2">
                <div className="flex-1 flex gap-2">
                  <FilterToggle
                    showFilters={showFilters}
                    onToggle={() => setShowFilters(!showFilters)}
                    activeCount={activeFilterCount}
                    onClear={clearFilters}
                  />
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
                        Print Ledger
                      </DropdownMenuItem>
                      {sharePartyId && (
                        <DropdownMenuItem onClick={() => setIsShareOpen(true)}>
                          <Share2 className="h-4 w-4 mr-2" />
                          Share ledger
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              {canCreate && (
                <div className="w-full sm:w-auto lg:w-auto pt-2 sm:pt-0 no-print">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      onClick={() => {
                        setEditingPayment(null);
                        setIsPaymentFormOpen(true);
                      }}
                      className="w-full sm:w-auto h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 font-semibold"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Record Payment
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingAdjustment(null);
                        setIsAdjustmentFormOpen(true);
                      }}
                      variant="outline"
                      className="w-full sm:w-auto h-11 border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-900 dark:text-amber-300 dark:hover:bg-amber-950/30"
                    >
                      <ArrowRightLeft className="h-4 w-4 mr-2" />
                      Party Adjustment
                    </Button>
                  </div>
                </div>
              )}
              <div className="hidden lg:block">
                <FilterToggle
                  showFilters={showFilters}
                  onToggle={() => setShowFilters(!showFilters)}
                  activeCount={activeFilterCount}
                  onClear={clearFilters}
                />
              </div>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            {showFilters && (
              <div className="glass-card p-4 rounded-lg no-print">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filterFields.map(field => (
                    <div key={field.key} className="space-y-2">
                      <label className="text-sm font-medium">{field.label}</label>
                      <Command
                        value={filters[field.key] || ""}
                        onValueChange={value =>
                          ((key, selectedValue) => {
                            if (selectedValue && selectedValue !== "") {
                              const updates = {
                                [key]: selectedValue,
                                page: "1"
                              };
                              if (key === "customerId" && selectedValue !== "all") {
                                updates.vendorId = "";
                                updates.expenseType = "";
                              } else if (key === "vendorId" && selectedValue !== "all") {
                                updates.customerId = "";
                                updates.expenseType = "";
                              } else if (key === "expenseType") {
                                updates.customerId = "";
                                updates.vendorId = "";
                              }
                              updateUrl(updates);
                            } else {
                              setFilter(key, selectedValue);
                            }
                          })(field.key, value)
                        }
                        options={field.options || []}
                        placeholder={`Select ${field.label}...`}
                        searchPlaceholder={`Search ${field.label}...`}
                        emptyText={`No ${field.label.toLowerCase()} found.`}
                      />
                    </div>
                  ))}
                  {(getFilter("customerId") ||
                    getFilter("vendorId") ||
                    getFilter("expenseType") ||
                    getFilter("vehicleId")) && (
                    <>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">From Date</label>
                        <DatePicker
                          date={filters.fromDate ? new Date(filters.fromDate + "T00:00:00") : undefined}
                          onDateChange={date => setFilter("fromDate", date ? format(date, "yyyy-MM-dd") : "")}
                          placeholder="Select from date"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">To Date</label>
                        <DatePicker
                          date={filters.toDate ? new Date(filters.toDate + "T00:00:00") : undefined}
                          onDateChange={date => setFilter("toDate", date ? format(date, "yyyy-MM-dd") : "")}
                          placeholder="Select to date"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
            <Card className="glass-card">
              <CardHeader className="no-print">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    Ledger Entries
                    <span className="text-sm font-normal text-muted-foreground">(Click reference to edit)</span>
                  </CardTitle>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="w-full sm:w-auto">
                        <Eye className="h-4 w-4 mr-2" />
                        Columns
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>Show or Hide Columns</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {COLUMNS.map(column => (
                        <DropdownMenuCheckboxItem
                          key={column.key}
                          checked={visibleColumns[column.key]}
                          disabled={visibleColumns[column.key] && visibleColumnCount === 1}
                          onCheckedChange={checked => {
                            const columnKey = column.key;
                            const isChecked = checked === true;
                            if (isChecked || visibleColumnCount !== 1 || !visibleColumns[columnKey]) {
                              setVisibleColumns(previous => ({
                                ...previous,
                                [columnKey]: isChecked
                              }));
                            }
                            return;
                          }}
                        >
                          {column.label}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                {getFilter("vendorId") ||
                getFilter("customerId") ||
                getFilter("expenseType") ||
                getFilter("vehicleId") ? (
                  getFilter("fromDate") && getFilter("toDate") ? (
                    entries.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <p>No ledger entries found</p>
                      </div>
                    ) : (
                      <div className="rounded-md border overflow-x-auto print:overflow-visible">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              {visibleColumns.date && <TableHead>Date</TableHead>}
                              {visibleColumns.invoice && <TableHead>Invoice</TableHead>}
                              {visibleColumns.vehicle && <TableHead>Vehicle</TableHead>}
                              {visibleColumns.reference && <TableHead>Reference</TableHead>}
                              {visibleColumns.notes && <TableHead>Notes</TableHead>}
                              {visibleColumns.weight && <TableHead className="text-right">Weight (KG)</TableHead>}
                              {visibleColumns.rate && <TableHead className="text-right">Rate/Kg</TableHead>}
                              {visibleColumns.debit && <TableHead className="text-right">Debit</TableHead>}
                              {visibleColumns.credit && <TableHead className="text-right">Credit</TableHead>}
                              {visibleColumns.balance && <TableHead className="text-right">Balance</TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {entries.map(entry => (
                              <TableRow key={entry.id}>
                                {visibleColumns.date && (
                                  <TableCell className="whitespace-nowrap">
                                    {format(new Date(entry.date), "PP")}
                                  </TableCell>
                                )}
                                {visibleColumns.invoice && (
                                  <TableCell className="font-mono text-sm">{getReference(entry)}</TableCell>
                                )}
                                {visibleColumns.vehicle && (
                                  <TableCell className="font-mono text-sm">{getVehicleNumbers(entry)}</TableCell>
                                )}
                                {visibleColumns.reference && (
                                  <TableCell>
                                    {!isModeTransferInReference(entry.reference) &&
                                    (isPartyAdjustmentReference(entry.reference) ||
                                      ["PURCHASE", "SALE", "EXPENSE", "PAYMENT", "RECEIPT"].includes(
                                        entry.transactionType
                                      )) ? (
                                      <button
                                        onClick={() => handleEdit(entry)}
                                        className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1 font-medium"
                                      >
                                        {getTransactionTypeLabel(entry)}
                                        <ExternalLink className="h-3 w-3 print:hidden" />
                                      </button>
                                    ) : (
                                      <span>{getTransactionTypeLabel(entry)}</span>
                                    )}
                                  </TableCell>
                                )}
                                {visibleColumns.notes && (
                                  <TableCell className="max-w-32 align-top">
                                    {getEntryNotes(entry) === "-" ? (
                                      <span className="text-muted-foreground">-</span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const entryId = entry.id;
                                          setExpandedNotes(previous => ({
                                            ...previous,
                                            [entryId]: !previous[entryId]
                                          }));
                                          return;
                                        }}
                                        aria-expanded={!!expandedNotes[entry.id]}
                                        title={
                                          expandedNotes[entry.id] ? "Click to collapse note" : "Click to expand note"
                                        }
                                        className="block w-full max-w-32 cursor-pointer text-left text-sm leading-relaxed text-muted-foreground hover:text-foreground transition-colors"
                                      >
                                        <span
                                          className={
                                            expandedNotes[entry.id]
                                              ? "whitespace-pre-wrap break-all wrap-anywhere"
                                              : "line-clamp-3 whitespace-pre-wrap break-all wrap-anywhere"
                                          }
                                        >
                                          {getEntryNotes(entry)}
                                        </span>
                                      </button>
                                    )}
                                  </TableCell>
                                )}
                                {visibleColumns.weight && (
                                  <TableCell className="text-right font-mono">
                                    {entry.weightKg != null
                                      ? entry.weightKg.toLocaleString(undefined, {
                                          minimumFractionDigits: 2
                                        })
                                      : "-"}
                                  </TableCell>
                                )}
                                {visibleColumns.rate && (
                                  <TableCell className="text-right">
                                    {entry.ratePerKg ? formatCurrency(entry.ratePerKg) : "-"}
                                  </TableCell>
                                )}
                                {visibleColumns.debit && (
                                  <TableCell className="text-right font-mono">
                                    {entry.debit > 0 ? (
                                      <span className="text-red-600 dark:text-red-400 font-semibold">
                                        {formatCurrency(entry.debit)}
                                      </span>
                                    ) : (
                                      "-"
                                    )}
                                  </TableCell>
                                )}
                                {visibleColumns.credit && (
                                  <TableCell className="text-right font-mono">
                                    {entry.credit > 0 ? (
                                      <span className="text-green-600 dark:text-green-400 font-semibold">
                                        {formatCurrency(entry.credit)}
                                      </span>
                                    ) : (
                                      "-"
                                    )}
                                  </TableCell>
                                )}
                                {visibleColumns.balance && (
                                  <TableCell className="text-right font-mono font-bold">
                                    <span className={getBalanceClassName(entry.runningBalance)}>
                                      {formatBalance(entry.runningBalance)}
                                    </span>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                            <TableRow className="bg-emerald-50 dark:bg-emerald-950/20 font-bold border-t-2">
                              {leadingColumnCount > 0 && (
                                <TableCell colSpan={leadingColumnCount} className="text-right">
                                  TOTALS:
                                </TableCell>
                              )}
                              {visibleColumns.debit && (
                                <TableCell className="text-right font-mono text-red-600 dark:text-red-400">
                                  {formatCurrency(totalDebit)}
                                </TableCell>
                              )}
                              {visibleColumns.credit && (
                                <TableCell className="text-right font-mono text-green-600 dark:text-green-400">
                                  {formatCurrency(totalCredit)}
                                </TableCell>
                              )}
                              {visibleColumns.balance && (
                                <TableCell className="text-right font-mono text-lg">
                                  <span className={getBalanceClassName(closingBalance)}>
                                    {formatBalance(closingBalance)}
                                  </span>
                                </TableCell>
                              )}
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 border-dashed border-2 rounded-xl">
                      <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-4">
                        <Funnel className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <h3 className="text-lg font-semibold mb-2">Select Date Range</h3>
                      <p className="text-muted-foreground text-center max-w-sm">
                        {"Please select both "}
                        <strong>From Date</strong>
                        {" and"} <strong>To Date</strong>
                        {" to generate the ledger report for the selected period."}
                      </p>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 border-dashed border-2 rounded-xl">
                    <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-4">
                      <Funnel className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Select a Party, Vehicle or Expense</h3>
                    <p className="text-muted-foreground text-center max-w-sm">
                      Please select a specific Customer, Vendor, Vehicle, or Expense Type using the filters above to
                      view the ledger.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
            {totalPages > 1 && (
              <div className="no-print">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  pageSize={pageSize}
                  totalItems={total}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            )}
          </div>
          <div className="no-print">
            <PaymentForm
              open={isPaymentFormOpen}
              onOpenChange={open => {
                setIsPaymentFormOpen(open);
                if (!open) {
                  setEditingPayment(null);
                }
              }}
              vendors={vendors}
              customers={customers}
              accounts={accounts}
              mode={mode}
              initialData={editingPayment}
            />
            <PartyAdjustmentForm
              open={isAdjustmentFormOpen}
              onOpenChange={open => {
                setIsAdjustmentFormOpen(open);
                if (!open) {
                  setEditingAdjustment(null);
                }
              }}
              mode={mode}
              vendors={vendors}
              customers={customers}
              initialData={editingAdjustment}
              readOnly={!!editingAdjustment && !canEdit}
            />
            <PurchaseForm
              open={isPurchaseFormOpen}
              onOpenChange={open => {
                setIsPurchaseFormOpen(open);
                if (!open) {
                  setEditingPurchase(null);
                }
              }}
              vendors={vendors}
              vehicles={vehicles}
              accounts={accounts}
              mode={mode}
              onCreateVendor={() => {}}
              onCreateVehicle={handlePrint}
              initialData={editingPurchase}
            />
            <SaleForm
              open={isSaleFormOpen}
              onOpenChange={open => {
                setIsSaleFormOpen(open);
                if (!open) {
                  setEditingSale(null);
                }
              }}
              customers={customers}
              vehicles={vehicles}
              accounts={accounts}
              mode={mode}
              onCreateCustomer={() => {}}
              onCreateVehicle={handlePrint}
              initialData={editingSale}
            />
            <ExpenseForm
              open={isExpenseFormOpen}
              onOpenChange={open => {
                setIsExpenseFormOpen(open);
                if (!open) {
                  setEditingExpense(null);
                }
              }}
              vehicles={vehicles}
              employees={employees}
              accounts={accounts}
              mode={mode}
              expense={editingExpense}
            />
          </div>
        </div>
      </div>
    </>
  );
}
