import { format } from "date-fns";
import {
  Download,
  ChevronDown,
  Printer,
  Wallet,
  EllipsisVertical,
  ArrowRightLeft,
  Landmark,
  Eye,
  ExternalLink
} from "lucide-react";
import { useState, useEffect } from "react";
import { AccountOpeningBalanceForm } from "@/components/forms/account-opening-balance-form";
import { CashBankTransferForm } from "@/components/forms/cash-bank-transfer-form";
import { ExpenseForm } from "@/components/forms/expense-form";
import { ModeTransferForm } from "@/components/forms/mode-transfer-form";
import { OwnerWithdrawalForm } from "@/components/forms/owner-withdrawal-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { PurchaseForm } from "@/components/forms/purchase-form";
import { SaleForm } from "@/components/forms/sale-form";
import { Pagination } from "@/components/pagination";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { useSettings } from "@/contexts/settings-context";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { getBusinessModeDisplayLabel, getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { getCurrentMonthRange } from "@/lib/current-month-range";
import { exportToExcel, exportToPDF } from "@/lib/export";
import { useSearchParams } from "@/lib/navigation";
import { formatAccountLabel } from "@/lib/payment-method";
import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS } from "@/lib/permissions";
import { formatCurrency, cn } from "@/lib/utils";
const getTransactionTypeLabel = entry => {
  switch (entry.transactionType) {
    case "OPENING_BALANCE":
      return "Opening Balance";
    case "CASH_BANK_TRANSFER":
      return "Cash/Bank Transfer";
    case "MODE_TRANSFER":
      return "Mode Transfer";
    case "OWNER_WITHDRAWAL":
      return "Owner Withdrawal";
    case "PARTY_ADJUSTMENT":
      return "Party Adjustment";
    case "SALE":
      return "Sale";
    case "PURCHASE":
      return "Purchase";
    case "EXPENSE":
      return "Expense";
    case "CUSTOMER_RECEIPT":
      return "Customer Receipt";
    case "VENDOR_PAYMENT":
      return "Vendor Payment";
    default:
      if (entry.description && entry.description.length < 30) {
        return entry.description;
      }
      return entry.reference || "-";
  }
};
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
    key: "reference",
    label: "Reference"
  },
  {
    key: "party",
    label: "Party"
  },
  {
    key: "notes",
    label: "Notes"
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
  }
];
const DEFAULT_VISIBLE_COLUMNS = {
  date: true,
  invoice: true,
  reference: true,
  party: true,
  notes: false,
  debit: true,
  credit: true,
  balance: true
};
const getEntryNotes = entry => {
  for (let note of [
    entry.payment?.notes,
    entry.b2cPurchase?.notes,
    entry.b2cSale?.notes,
    entry.expense?.notes,
    entry.description
  ]) {
    if (typeof note == "string" && note.trim()) {
      return note.trim();
    }
  }
  return "-";
};
const TRANSACTION_FILTERS = [
  {
    value: "all",
    label: "All Transactions"
  },
  {
    value: "opening_balance",
    label: "Opening Balances"
  },
  {
    value: "owner_withdrawal",
    label: "Owner Withdrawals"
  },
  {
    value: "cash_bank_transfer",
    label: "Cash/Bank Transfers"
  },
  {
    value: "mode_transfer",
    label: "Mode Transfers"
  },
  {
    value: "expense",
    label: "Expenses"
  },
  {
    value: "vendor_payment",
    label: "Vendor Payments"
  },
  {
    value: "customer_receipt",
    label: "Customer Receipts"
  }
];
const getTransactionFilterLabel = value =>
  TRANSACTION_FILTERS.find(option => option.value === value)?.label || "All Transactions";
export default function CashBankLedgerClient({
  mode,
  accounts,
  entries,
  openingBalance,
  total,
  page,
  pageSize,
  selectedAccountId,
  selectedTransactionFilter,
  dialogDeps,
  companyInfo,
  session
}: {
  mode?: string;
  accounts?: any;
  entries?: any;
  openingBalance?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  selectedAccountId?: string;
  selectedTransactionFilter?: any;
  dialogDeps?: any;
  companyInfo?: any;
  session?: any;
}) {
  const { updateUrl } = useUrlFilters();
  const { settings } = useSettings();
  const searchParams = useSearchParams();
  const canExport = hasPermission(session, PERMISSIONS.CASH_BANK_LEDGER, "canExport");
  const canCreate = hasPermission(session, PERMISSIONS.CASH_BANK_LEDGER, "canCreate");
  const canEdit = hasPermission(session, PERMISSIONS.CASH_BANK_LEDGER, "canEdit");
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [expandedNotes, setExpandedNotes] = useState({});
  const [activeEntry, setActiveEntry] = useState(null);
  const [isSaleFormOpen, setIsSaleFormOpen] = useState(false);
  const [isPurchaseFormOpen, setIsPurchaseFormOpen] = useState(false);
  const [isExpenseFormOpen, setIsExpenseFormOpen] = useState(false);
  const [isPaymentFormOpen, setIsPaymentFormOpen] = useState(false);
  const [isTransferFormOpen, setIsTransferFormOpen] = useState(false);
  const [isModeTransferFormOpen, setIsModeTransferFormOpen] = useState(false);
  const [isWithdrawalFormOpen, setIsWithdrawalFormOpen] = useState(false);
  const [isOpeningBalanceFormOpen, setIsOpeningBalanceFormOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [editingModeTransfer, setEditingModeTransfer] = useState(null);
  const [editingWithdrawal, setEditingWithdrawal] = useState(null);
  const [editingOpeningBalance, setEditingOpeningBalance] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const handleFilterChange = (key, value) => {
    updateUrl({
      [key]: value || ""
    });
  };
  const selectedAccount = accounts.find(account => account.id === selectedAccountId);
  const startDateParam = searchParams.get("startDate");
  const endDateParam = searchParams.get("endDate");
  const transactionFilter = searchParams.get("transactionFilter") || selectedTransactionFilter || "all";
  const modeLabel = getBusinessModeDisplayLabel(mode);
  const isDefaultAccount = accounts.length > 0 && selectedAccountId === accounts[0].id;
  const hasActiveFilters = startDateParam || endDateParam || !isDefaultAccount || transactionFilter !== "all";
  const monthRange = getCurrentMonthRange();
  const startDate = startDateParam || monthRange.fromDate;
  const endDate = endDateParam || monthRange.toDate;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const visibleColumnCount = COLUMNS.filter(column => visibleColumns[column.key]).length;
  const leadingColumnCount = COLUMNS.filter(
    column => visibleColumns[column.key] && !["debit", "credit", "balance"].includes(column.key)
  ).length;
  const openingLabel =
    page > 1
      ? `Opening Balance At Start Of Page ${page}`
      : `Opening Balance Before ${format(new Date(`${startDate}T00:00:00`), "dd MMM yyyy")}`;
  const closingLabel =
    page > 1
      ? `Closing Balance At End Of Page ${page}`
      : `Closing Balance At ${format(new Date(`${endDate}T00:00:00`), "dd MMM yyyy")}`;
  useEffect(() => {
    if (!startDateParam && !endDateParam) {
      updateUrl({
        startDate: monthRange.fromDate,
        endDate: monthRange.toDate
      });
    }
  }, [monthRange.fromDate, monthRange.toDate, endDateParam, startDateParam, updateUrl]);
  const clearFilters = () => {
    updateUrl({
      accountId: "",
      startDate: "",
      endDate: "",
      transactionFilter: "",
      page: "",
      pageSize: ""
    });
  };
  const getReference = entry => entry.invoiceNumber || entry.paymentNumber || "-";
  const totalDebit = entries.reduce((sum, entry) => sum + entry.debit, 0);
  const totalCredit = entries.reduce((sum, entry) => sum + entry.credit, 0);
  const closingBalance = entries.length > 0 ? entries[entries.length - 1].balance : openingBalance;
  const handleExportExcel = () => {
    const columns = [
      ...(visibleColumns.date
        ? [
            {
              header: "Date",
              accessor: entry => format(new Date(entry.date), "dd MMM yyyy")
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
      ...(visibleColumns.reference
        ? [
            {
              header: "Reference",
              accessor: entry => getTransactionTypeLabel(entry)
            }
          ]
        : []),
      ...(visibleColumns.party
        ? [
            {
              header: "Party",
              accessor: entry => entry.partyName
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
      ...(visibleColumns.debit
        ? [
            {
              header: "Debit",
              accessor: entry => (entry.debit > 0 ? entry.debit : 0)
            }
          ]
        : []),
      ...(visibleColumns.credit
        ? [
            {
              header: "Credit",
              accessor: entry => (entry.credit > 0 ? entry.credit : 0)
            }
          ]
        : []),
      ...(visibleColumns.balance
        ? [
            {
              header: "Balance",
              accessor: "balance"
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
            ? closingBalance
            : ""
    );
    const lastTextIndex = columns.findLastIndex(column => !["Debit", "Credit", "Balance"].includes(column.header));
    if (lastTextIndex >= 0) {
      totalsRow[lastTextIndex] = "TOTALS:";
    }
    exportToExcel(entries, columns, `cash-bank-ledger-${settings.companyName}`, [totalsRow]);
  };
  const handleExportPDF = () => {
    const headerLines = [];
    headerLines.push(`Mode: ${modeLabel}`);
    if (selectedAccount) {
      headerLines.push(`Account: ${selectedAccount.name} (${selectedAccount.code})`);
    }
    if (startDateParam && endDateParam) {
      headerLines.push(`From: ${format(new Date(startDateParam), "PP")}   To: ${format(new Date(endDateParam), "PP")}`);
    } else {
      headerLines.push(`Generated: ${format(new Date(), "PP")}`);
    }
    if (transactionFilter !== "all") {
      headerLines.push(`Transaction Type: ${getTransactionFilterLabel(transactionFilter)}`);
    }
    const columns = [
      ...(visibleColumns.date
        ? [
            {
              header: "Date",
              accessor: entry => format(new Date(entry.date), "dd MMM yyyy")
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
      ...(visibleColumns.reference
        ? [
            {
              header: "Reference",
              accessor: entry => getTransactionTypeLabel(entry)
            }
          ]
        : []),
      ...(visibleColumns.party
        ? [
            {
              header: "Party",
              accessor: entry => entry.partyName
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
      ...(visibleColumns.debit
        ? [
            {
              header: "Debit",
              accessor: entry => (entry.debit > 0 ? entry.debit : 0),
              format: formatCurrency
            }
          ]
        : []),
      ...(visibleColumns.credit
        ? [
            {
              header: "Credit",
              accessor: entry => (entry.credit > 0 ? entry.credit : 0),
              format: formatCurrency
            }
          ]
        : []),
      ...(visibleColumns.balance
        ? [
            {
              header: "Balance",
              accessor: "balance",
              format: formatCurrency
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
            ? formatCurrency(closingBalance)
            : ""
    );
    const lastTextIndex = columns.findLastIndex(column => !["Debit", "Credit", "Balance"].includes(column.header));
    if (lastTextIndex >= 0) {
      totalsRow[lastTextIndex] = "TOTALS:";
    }
    exportToPDF(
      entries,
      columns,
      "Cash & Bank Ledger Report",
      "cash-bank-ledger",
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
          title="Cash & Bank Ledger Report"
          filters={{
            Mode: modeLabel,
            Account: selectedAccount ? `${selectedAccount.name} (${selectedAccount.code})` : null,
            "Transaction Type": transactionFilter !== "all" ? getTransactionFilterLabel(transactionFilter) : null,
            Period: `${startDateParam ? format(new Date(startDateParam), "dd MMM yyyy") : "Start"} to ${endDateParam ? format(new Date(endDateParam), "dd MMM yyyy") : "Present"}`
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 no-print">
            <div className="w-full lg:w-auto">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-bold">{"Cash & Bank Ledger"}</h1>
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
                Detailed transaction history for your liquid assets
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
                        <ChevronDown className="h-4 w-4 ml-2 opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleExportExcel}>Export as Excel</DropdownMenuItem>
                      <DropdownMenuItem onClick={handleExportPDF}>Export as PDF</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button variant="outline" className="h-11" onClick={() => window.print()}>
                  <Printer className="h-4 w-4 mr-2" />
                  Print Ledger
                </Button>
                {canCreate && (
                  <Button
                    variant="outline"
                    className="h-11 border-emerald-200 hover:border-emerald-300"
                    onClick={() => setIsOpeningBalanceFormOpen(true)}
                  >
                    <Wallet className="h-4 w-4 mr-2 text-emerald-600" />
                    Opening Balance
                  </Button>
                )}
              </div>
              <div className="flex lg:hidden flex-1 items-center gap-2">
                <div className="flex-1 flex gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-11 px-3">
                        <EllipsisVertical className="h-4 w-4" />
                        <span className="ml-2">Actions</span>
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
                      {canCreate && (
                        <DropdownMenuItem onClick={() => setIsOpeningBalanceFormOpen(true)}>
                          <Wallet className="h-4 w-4 mr-2" />
                          Opening Balance
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {hasActiveFilters && (
                    <Button variant="secondary" className="h-11 flex-1 sm:flex-none" onClick={clearFilters}>
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="no-print">
            <Card className="glass-card">
              <CardContent className="p-4">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="min-w-0 flex-1 basis-60 space-y-2">
                    <label className="text-sm font-medium">Select Account</label>
                    <Select value={selectedAccountId} onValueChange={value => handleFilterChange("accountId", value)}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Select Account" />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map(account => (
                          <SelectItem key={account.id} value={account.id}>
                            {formatAccountLabel(account)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-0 flex-1 basis-55 space-y-2">
                    <label className="text-sm font-medium">Transaction Type</label>
                    <Select
                      value={transactionFilter}
                      onValueChange={value =>
                        updateUrl({
                          transactionFilter: value === "all" ? "" : value,
                          page: "1"
                        })
                      }
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="All Transactions" />
                      </SelectTrigger>
                      <SelectContent>
                        {TRANSACTION_FILTERS.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-0 flex-[2_1_360px] space-y-2">
                    <label className="text-sm font-medium">Date Range</label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <DatePicker
                        date={startDateParam ? new Date(startDateParam + "T00:00:00") : undefined}
                        onDateChange={date =>
                          handleFilterChange("startDate", date ? format(date, "yyyy-MM-dd") : undefined)
                        }
                        placeholder="From Date"
                        className="flex-1"
                      />
                      <DatePicker
                        date={endDateParam ? new Date(endDateParam + "T00:00:00") : undefined}
                        onDateChange={date =>
                          handleFilterChange("endDate", date ? format(date, "yyyy-MM-dd") : undefined)
                        }
                        placeholder="To Date"
                        className="flex-1"
                      />
                    </div>
                  </div>
                  {hasActiveFilters && (
                    <div className="w-full flex-none sm:w-auto sm:min-w-40">
                      <Button variant="secondary" className="h-11 w-full" onClick={clearFilters}>
                        Clear Filters
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="hidden print:flex flex-row justify-between mb-6 p-4 border border-black/20 rounded-md bg-white">
            <div>
              <p className="text-xs text-gray-500 uppercase font-bold">{openingLabel}</p>
              <p className="text-lg font-bold">{formatCurrency(openingBalance)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-bold text-center">Transactions</p>
              <p className="text-lg font-bold text-center">{total}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 uppercase font-bold">{closingLabel}</p>
              <p className="text-lg font-bold">
                {formatCurrency(entries.length > 0 ? entries[entries.length - 1].balance : openingBalance)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:hidden">
            <Card className="glass-card bg-emerald-500/5 border-emerald-500/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-emerald-500/10">
                    <Wallet className="h-6 w-6 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-emerald-600/80">{openingLabel}</p>
                    <h3 className="text-2xl font-bold">{formatCurrency(openingBalance)}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">Carry-forward before the selected start date.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="glass-card bg-blue-500/5 border-blue-500/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-blue-500/10">
                    <ArrowRightLeft className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-blue-600/80">Matching Transactions</p>
                    <h3 className="text-2xl font-bold">{total}</h3>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="glass-card bg-teal-500/5 border-teal-500/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-teal-500/10">
                    <Landmark className="h-6 w-6 text-teal-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-teal-600/80">{closingLabel}</p>
                    <h3 className="text-2xl font-bold">
                      {formatCurrency(entries.length > 0 ? entries[entries.length - 1].balance : openingBalance)}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Includes all entries within the selected period.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <p className="text-xs text-muted-foreground print:hidden">
            If you record an opening-balance journal inside the selected date range, it appears below as a transaction
            and affects {closingLabel}
            {", not "}
            {openingLabel}.
          </p>
          <Card className="glass-card print:border-none print:shadow-none">
            <CardHeader className="no-print">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <CardTitle>
                    {selectedAccount?.name}
                    {" Ledger"}
                  </CardTitle>
                  <CardDescription>
                    {"Transaction history for "}
                    {selectedAccount?.code}. Click reference to view/edit details.
                  </CardDescription>
                </div>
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
            <CardContent className="print:p-0">
              <div className="rounded-md border overflow-x-auto print:border-none print:overflow-visible">
                <Table>
                  <TableHeader className="print:bg-emerald-50">
                    <TableRow>
                      {visibleColumns.date && <TableHead className="w-30">Date</TableHead>}
                      {visibleColumns.invoice && <TableHead>Invoice</TableHead>}
                      {visibleColumns.reference && <TableHead>Reference</TableHead>}
                      {visibleColumns.party && <TableHead>Party</TableHead>}
                      {visibleColumns.notes && <TableHead>Notes</TableHead>}
                      {visibleColumns.debit && <TableHead className="text-right">Debit (+)</TableHead>}
                      {visibleColumns.credit && <TableHead className="text-right">Credit (-)</TableHead>}
                      {visibleColumns.balance && <TableHead className="text-right">Balance</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="bg-muted/30 font-medium italic print:bg-transparent">
                      {leadingColumnCount > 0 && (
                        <TableCell colSpan={leadingColumnCount} className="font-medium">
                          {openingLabel}
                        </TableCell>
                      )}
                      {visibleColumns.debit && <TableCell />}
                      {visibleColumns.credit && <TableCell />}
                      {visibleColumns.balance && (
                        <TableCell className="text-right font-mono">{formatCurrency(openingBalance)}</TableCell>
                      )}
                    </TableRow>
                    {entries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={visibleColumnCount} className="text-center py-10 text-muted-foreground">
                          No transactions found for this period
                        </TableCell>
                      </TableRow>
                    ) : (
                      entries.map(entry => (
                        <TableRow key={entry.id} className="print:break-inside-avoid">
                          {visibleColumns.date && (
                            <TableCell className="text-muted-foreground print:text-black">
                              {format(new Date(entry.date), "dd MMM yyyy")}
                            </TableCell>
                          )}
                          {visibleColumns.invoice && (
                            <TableCell className="font-mono text-xs">{getReference(entry)}</TableCell>
                          )}
                          {visibleColumns.reference && (
                            <TableCell>
                              {entry.accountOpeningBalance ||
                              entry.cashBankTransfer ||
                              entry.modeTransfer ||
                              entry.ownerWithdrawal ||
                              entry.b2cSale ||
                              entry.b2cPurchase ||
                              entry.expense ||
                              entry.payment ? (
                                <button
                                  onClick={() => {
                                    if (entry.accountOpeningBalance?.id) {
                                      setEditingOpeningBalance(entry.accountOpeningBalance);
                                      setIsOpeningBalanceFormOpen(true);
                                    } else if (entry.modeTransfer?.id) {
                                      setEditingModeTransfer(entry.modeTransfer);
                                      setIsModeTransferFormOpen(true);
                                    } else if (entry.cashBankTransfer?.id) {
                                      setEditingTransfer(entry.cashBankTransfer);
                                      setIsTransferFormOpen(true);
                                    } else if (entry.ownerWithdrawal?.id) {
                                      setEditingWithdrawal(entry.ownerWithdrawal);
                                      setIsWithdrawalFormOpen(true);
                                    } else if (entry.b2cSale) {
                                      setEditingRecord(entry.b2cSale);
                                      setIsSaleFormOpen(true);
                                    } else if (entry.b2cPurchase) {
                                      setEditingRecord(entry.b2cPurchase);
                                      setIsPurchaseFormOpen(true);
                                    } else if (entry.expense) {
                                      setEditingRecord(entry.expense);
                                      setIsExpenseFormOpen(true);
                                    } else if (entry.payment) {
                                      setEditingPayment(entry.payment);
                                      setIsPaymentFormOpen(true);
                                    }
                                  }}
                                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1 font-medium"
                                >
                                  {getTransactionTypeLabel(entry)}
                                  <ExternalLink className="h-3 w-3 print:hidden" />
                                </button>
                              ) : (
                                <span className="font-medium">{getTransactionTypeLabel(entry)}</span>
                              )}
                            </TableCell>
                          )}
                          {visibleColumns.party && (
                            <TableCell className="font-medium text-blue-600 print:text-black">
                              {entry.partyName}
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
                                  title={expandedNotes[entry.id] ? "Click to collapse note" : "Click to expand note"}
                                  className="block w-full max-w-32 cursor-pointer text-left text-sm leading-relaxed text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <span
                                    className={
                                      expandedNotes[entry.id]
                                        ? "whitespace-pre-wrap break-all wrap-anywhere"
                                        : "line-clamp-3 whitespace-pre-wrap break-all wrap-anywhere print:line-clamp-none"
                                    }
                                  >
                                    {getEntryNotes(entry)}
                                  </span>
                                </button>
                              )}
                            </TableCell>
                          )}
                          {visibleColumns.debit && (
                            <TableCell className="text-right font-mono text-emerald-600 print:text-black">
                              {entry.debit > 0 ? formatCurrency(entry.debit) : "-"}
                            </TableCell>
                          )}
                          {visibleColumns.credit && (
                            <TableCell className="text-right font-mono text-rose-600 print:text-black">
                              {entry.credit > 0 ? formatCurrency(entry.credit) : "-"}
                            </TableCell>
                          )}
                          {visibleColumns.balance && (
                            <TableCell className="text-right font-bold font-mono">
                              {formatCurrency(entry.balance)}
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                    <TableRow className="bg-muted/50 font-bold border-t-2 print:bg-gray-50 mt-4">
                      {leadingColumnCount > 0 && (
                        <TableCell
                          colSpan={leadingColumnCount}
                          className="text-right font-bold text-lg print:text-base"
                        >
                          Totals
                        </TableCell>
                      )}
                      {visibleColumns.debit && (
                        <TableCell className="text-right font-mono text-lg text-emerald-600 print:text-base print:text-black">
                          {formatCurrency(totalDebit)}
                        </TableCell>
                      )}
                      {visibleColumns.credit && (
                        <TableCell className="text-right font-mono text-lg text-rose-600 print:text-base print:text-black">
                          {formatCurrency(totalCredit)}
                        </TableCell>
                      )}
                      {visibleColumns.balance && (
                        <TableCell className="text-right font-mono text-lg print:text-base">
                          {formatCurrency(closingBalance)}
                        </TableCell>
                      )}
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
          {totalPages > 1 && (
            <div className="print:hidden">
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
            </div>
          )}
        </div>
      </div>
      {dialogDeps && (
        <>
          <CashBankTransferForm
            open={isTransferFormOpen}
            onOpenChange={open => {
              setIsTransferFormOpen(open);
              if (!open) {
                setEditingTransfer(null);
              }
            }}
            accounts={accounts}
            mode={mode}
            initialData={editingTransfer}
            readOnly={!!editingTransfer && !canEdit}
          />
          <ModeTransferForm
            open={isModeTransferFormOpen}
            onOpenChange={open => {
              setIsModeTransferFormOpen(open);
              if (!open) {
                setEditingModeTransfer(null);
              }
            }}
            accounts={accounts}
            customers={dialogDeps.modeCustomers}
            vendors={dialogDeps.modeVendors}
            mode={mode}
            initialData={editingModeTransfer}
            readOnly={!!editingModeTransfer && !canEdit}
          />
          <OwnerWithdrawalForm
            open={isWithdrawalFormOpen}
            onOpenChange={open => {
              setIsWithdrawalFormOpen(open);
              if (!open) {
                setEditingWithdrawal(null);
              }
            }}
            accounts={accounts}
            mode={mode}
            initialData={editingWithdrawal}
            readOnly={!!editingWithdrawal && !canEdit}
          />
          <AccountOpeningBalanceForm
            open={isOpeningBalanceFormOpen}
            onOpenChange={open => {
              setIsOpeningBalanceFormOpen(open);
              if (!open) {
                setEditingOpeningBalance(null);
              }
            }}
            accounts={accounts}
            mode={mode}
            initialData={editingOpeningBalance}
            readOnly={!!editingOpeningBalance && !canEdit}
          />
          <SaleForm
            open={isSaleFormOpen}
            onOpenChange={open => {
              setIsSaleFormOpen(open);
              if (!open) {
                setEditingRecord(null);
              }
            }}
            customers={dialogDeps.customers}
            vehicles={dialogDeps.vehicles}
            accounts={dialogDeps.accounts}
            mode={mode}
            onCreateCustomer={() => {}}
            onCreateVehicle={() => {}}
            initialData={editingRecord}
          />
          <PurchaseForm
            open={isPurchaseFormOpen}
            onOpenChange={open => {
              setIsPurchaseFormOpen(open);
              if (!open) {
                setEditingRecord(null);
              }
            }}
            vendors={dialogDeps.vendors}
            vehicles={dialogDeps.vehicles}
            accounts={dialogDeps.accounts}
            mode={mode}
            onCreateVendor={() => {}}
            onCreateVehicle={() => {}}
            initialData={editingRecord}
          />
          <ExpenseForm
            open={isExpenseFormOpen}
            onOpenChange={open => {
              setIsExpenseFormOpen(open);
              if (!open) {
                setEditingRecord(null);
              }
            }}
            vehicles={dialogDeps.vehicles}
            employees={dialogDeps.employees}
            accounts={dialogDeps.accounts}
            mode={mode}
            expense={editingRecord}
          />
          <PaymentForm
            open={isPaymentFormOpen}
            onOpenChange={open => {
              setIsPaymentFormOpen(open);
              if (!open) {
                setEditingPayment(null);
              }
            }}
            vendors={dialogDeps.vendors}
            customers={dialogDeps.customers}
            accounts={dialogDeps.accounts}
            mode={mode}
            initialData={editingPayment}
          />
        </>
      )}
    </>
  );
}
