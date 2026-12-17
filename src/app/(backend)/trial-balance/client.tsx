import { format } from "date-fns";
import {
  ListTree,
  Sigma,
  CornerDownRight,
  Download,
  Printer,
  EllipsisVertical,
  Scale,
  TriangleAlert,
  Funnel,
  CircleQuestionMark
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { FilterToggle } from "@/components/filter-toggle";
import { Pagination } from "@/components/pagination";
import { PrintHeader } from "@/components/print-header";
import { PrintStyles } from "@/components/print-styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useSettings } from "@/contexts/settings-context";
import { getBusinessModeDisplayLabel, getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { exportSectionsToExcel, exportSectionsToPDF } from "@/lib/export";
import { usePathname, useSearchParams, useRouter } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { AccountSubType, AccountType } from "@/lib/prisma-enums";
import { formatCurrency, cn } from "@/lib/utils";
function toTitleLabel(value) {
  return value
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
function getDifferenceStatus(difference) {
  if (Math.abs(difference) < 0.005) {
    return {
      label: "Balanced",
      value: formatCurrency(0),
      tone: "text-emerald-600",
      iconTone: "text-emerald-600"
    };
  } else {
    return {
      label: difference > 0 ? "Debit Excess" : "Credit Excess",
      value: formatCurrency(Math.abs(difference)),
      tone: "text-amber-600",
      iconTone: "text-amber-600"
    };
  }
}
function getBalanceSide(debit, credit) {
  if (debit > 0.005) {
    return {
      label: "Debit",
      shortLabel: "Dr",
      amount: debit,
      tone: "text-sky-600 dark:text-sky-400"
    };
  } else if (credit > 0.005) {
    return {
      label: "Credit",
      shortLabel: "Cr",
      amount: credit,
      tone: "text-emerald-600 dark:text-emerald-400"
    };
  } else {
    return {
      label: "Balanced",
      shortLabel: "",
      amount: 0,
      tone: "text-muted-foreground"
    };
  }
}
function formatBalance(debit, credit) {
  const side = getBalanceSide(debit, credit);
  if (side.amount < 0.005) {
    return formatCurrency(0);
  } else {
    return `${side.shortLabel} ${formatCurrency(side.amount)}`;
  }
}
function formatDebitCredit(debit, credit) {
  const debitText = Math.abs(debit) > 0.005 ? `Dr ${formatCurrency(debit)}` : "";
  const creditText = Math.abs(credit) > 0.005 ? `Cr ${formatCurrency(credit)}` : "";
  if (debitText && creditText) {
    return `${debitText} / ${creditText}`;
  } else if (debitText || creditText) {
    return debitText || creditText;
  } else {
    return formatCurrency(0);
  }
}
function formatDifference(difference) {
  if (Math.abs(difference) < 0.005) {
    return "Balanced";
  } else {
    return `Difference ${formatCurrency(Math.abs(difference))}`;
  }
}
function signedBalance(debit, credit) {
  if (debit > 0.005) {
    return debit;
  } else if (credit > 0.005) {
    return -credit;
  } else {
    return 0;
  }
}
function buildPartyBreakdown(breakdown, controlAccounts, unassignedLabel) {
  if (controlAccounts.length === 0) {
    return [];
  }
  const controlAccountIds = new Set(controlAccounts.map(account => account.id));
  const byParty = new Map();
  for (let item of breakdown) {
    if (!controlAccountIds.has(item.accountId)) {
      continue;
    }
    const existing = byParty.get(item.partyId);
    if (existing) {
      existing.totalDebit += item.totalDebit;
      existing.totalCredit += item.totalCredit;
      existing.netBalance = existing.totalDebit - existing.totalCredit;
      existing.debitBalance = existing.netBalance > 0 ? existing.netBalance : 0;
      existing.creditBalance = existing.netBalance < 0 ? Math.abs(existing.netBalance) : 0;
      continue;
    }
    byParty.set(item.partyId, {
      id: item.partyId,
      name: item.partyName,
      secondaryName: item.partySecondaryName,
      totalDebit: item.totalDebit,
      totalCredit: item.totalCredit,
      netBalance: item.netBalance,
      debitBalance: item.debitBalance,
      creditBalance: item.creditBalance
    });
  }
  const parties = Array.from(byParty.values()).sort((first, second) =>
    first.name.localeCompare(second.name, undefined, {
      numeric: true
    })
  );
  const controlDebit = controlAccounts.reduce((sum, account) => sum + account.totalDebit, 0);
  const controlCredit = controlAccounts.reduce((sum, account) => sum + account.totalCredit, 0);
  const partyDebit = parties.reduce((sum, party) => sum + party.totalDebit, 0);
  const partyCredit = parties.reduce((sum, party) => sum + party.totalCredit, 0);
  const unassignedDebit = controlDebit - partyDebit;
  const unassignedCredit = controlCredit - partyCredit;
  const unassignedNet = unassignedDebit - unassignedCredit;
  if (Math.abs(unassignedDebit) > 0.005 || Math.abs(unassignedCredit) > 0.005) {
    parties.push({
      id: `${unassignedLabel}-unassigned`,
      name: unassignedLabel,
      secondaryName: "Posted without a linked party on the control account.",
      totalDebit: Math.max(unassignedDebit, 0),
      totalCredit: Math.max(unassignedCredit, 0),
      netBalance: unassignedNet,
      debitBalance: unassignedNet > 0 ? unassignedNet : 0,
      creditBalance: unassignedNet < 0 ? Math.abs(unassignedNet) : 0,
      isUnassigned: true
    });
  }
  return parties;
}
export default function TrialBalanceClient({
  mode,
  rows,
  date,
  query,
  showZero,
  accountType,
  accountSubType,
  availableTypes,
  availableSubTypes,
  filteredSummary,
  overallSummary,
  openingBalanceSummary,
  customerBreakdown,
  vendorBreakdown,
  companyInfo,
  session
}: {
  mode?: string;
  rows?: any;
  date?: any;
  query?: any;
  showZero?: boolean;
  accountType?: any;
  accountSubType?: any;
  availableTypes?: any;
  availableSubTypes?: any;
  filteredSummary?: any;
  overallSummary?: any;
  openingBalanceSummary?: any;
  customerBreakdown?: any;
  vendorBreakdown?: any;
  companyInfo?: any;
  session?: any;
}) {
  let today;
  let todayYear;
  let todayMonth;
  let todayDay;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { settings } = useSettings();
  const [showFilters, setShowFilters] = useState(true);
  const [searchInput, setSearchInput] = useState(query);
  const pageParam = Number(searchParams.get("page") || "1");
  const pageSizeParam = Number(searchParams.get("pageSize") || "25");
  const requestedPage = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;
  const pageSize = Number.isFinite(pageSizeParam) && pageSizeParam > 0 ? Math.floor(pageSizeParam) : 25;
  const canExport = hasPermission(session, PERMISSIONS.TRIAL_BALANCE, "canExport");
  const modeLabel = getBusinessModeDisplayLabel(mode);
  const asOfDate =
    date ||
    ((todayYear = (today = new Date()).getFullYear()),
    (todayMonth = String(today.getMonth() + 1).padStart(2, "0")),
    (todayDay = String(today.getDate()).padStart(2, "0")),
    `${todayYear}-${todayMonth}-${todayDay}`);
  const asOfDateValue = new Date(`${asOfDate}T00:00:00`);
  const filteredDifference = getDifferenceStatus(filteredSummary.difference);
  const overallDifference = getDifferenceStatus(overallSummary.difference);
  const hasOpeningBalances = openingBalanceSummary.customerEntries > 0 || openingBalanceSummary.vendorEntries > 0;
  useEffect(() => {
    setSearchInput(query);
  }, [query]);
  const updateQuery = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    const resetPage = !Object.prototype.hasOwnProperty.call(updates, "page");
    Object.entries(updates).forEach(([key, value]) => {
      if (value && value.trim() !== "") {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
    if (resetPage) {
      params.set("page", "1");
    }
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false
    });
  };
  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    ["date", "q", "accountType", "accountSubType", "showZero", "page"].forEach(key => params.delete(key));
    setSearchInput("");
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false
    });
  };
  const applySearch = () => {
    updateQuery({
      q: searchInput.trim() || null
    });
  };
  const activeFilterCount = [searchParams.get("date"), query, accountType, accountSubType, showZero ? "1" : ""].filter(
    Boolean
  ).length;
  const accountTypeOptions = useMemo(
    () => [
      {
        value: "",
        label: "All Account Types"
      },
      ...availableTypes.map(type => ({
        value: type,
        label: toTitleLabel(type)
      }))
    ],
    [availableTypes]
  );
  const accountSubTypeOptions = useMemo(
    () => [
      {
        value: "",
        label: "All Sub Types"
      },
      ...availableSubTypes.map(subType => ({
        value: subType,
        label: toTitleLabel(subType)
      }))
    ],
    [availableSubTypes]
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / Math.max(pageSize, 1)));
  const currentPage = Math.min(requestedPage, totalPages);
  const startIndex = rows.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, rows.length);
  const pageRows = useMemo(() => rows.slice(startIndex, endIndex), [endIndex, startIndex, rows]);
  const receivableRows = useMemo(
    () => rows.filter(row => row.accountSubType === AccountSubType.ACCOUNTS_RECEIVABLE),
    [rows]
  );
  const payableRows = useMemo(() => rows.filter(row => row.accountSubType === AccountSubType.ACCOUNTS_PAYABLE), [rows]);
  const expenseRows = useMemo(() => rows.filter(row => row.accountType === AccountType.EXPENSE), [rows]);
  const otherRows = useMemo(
    () =>
      rows.filter(
        row =>
          row.accountType !== AccountType.EXPENSE &&
          row.accountSubType !== AccountSubType.ACCOUNTS_RECEIVABLE &&
          row.accountSubType !== AccountSubType.ACCOUNTS_PAYABLE
      ),
    [rows]
  );
  const customerRows = useMemo(
    () => buildPartyBreakdown(customerBreakdown, receivableRows, "Unassigned customer balance"),
    [customerBreakdown, receivableRows]
  );
  const vendorRows = useMemo(
    () => buildPartyBreakdown(vendorBreakdown, payableRows, "Unassigned vendor balance"),
    [vendorBreakdown, payableRows]
  );
  const pdfAccountColumns = [
    {
      header: "Code",
      accessor: row => row.code
    },
    {
      header: "Account",
      accessor: row => row.name
    },
    {
      header: "Type",
      accessor: row => toTitleLabel(row.accountType)
    },
    {
      header: "Sub Type",
      accessor: row => toTitleLabel(row.accountSubType)
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit,
      format: formatCurrency
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit,
      format: formatCurrency
    },
    {
      header: "Balance",
      accessor: row => formatBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const excelAccountColumns = [
    {
      header: "Code",
      accessor: row => row.code
    },
    {
      header: "Account",
      accessor: row => row.name
    },
    {
      header: "Type",
      accessor: row => toTitleLabel(row.accountType)
    },
    {
      header: "Sub Type",
      accessor: row => toTitleLabel(row.accountSubType)
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit
    },
    {
      header: "Balance",
      accessor: row => signedBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const pdfAccountTotals = [
    [
      "",
      "",
      "",
      "TOTAL POSTED",
      formatCurrency(filteredSummary.movementTotalDebit),
      formatCurrency(filteredSummary.movementTotalCredit),
      "-"
    ],
    [
      "",
      "",
      "",
      "TRIAL BALANCE TOTAL",
      formatCurrency(filteredSummary.totalDebit),
      formatCurrency(filteredSummary.totalCredit),
      formatDifference(filteredSummary.difference)
    ]
  ];
  const excelAccountTotals = [
    ["", "", "", "TOTAL POSTED", filteredSummary.movementTotalDebit, filteredSummary.movementTotalCredit, ""],
    [
      "",
      "",
      "",
      "TRIAL BALANCE TOTAL",
      filteredSummary.totalDebit,
      filteredSummary.totalCredit,
      Math.abs(filteredSummary.difference) < 0.005 ? 0 : filteredSummary.difference
    ]
  ];
  const headerLines = [
    `Mode: ${modeLabel}`,
    `As Of: ${format(asOfDateValue, "dd MMM yyyy")}`,
    ...(accountType ? [`Account Type: ${toTitleLabel(accountType)}`] : []),
    ...(accountSubType ? [`Sub Type: ${toTitleLabel(accountSubType)}`] : []),
    ...(query ? [`Search: ${query}`] : []),
    ...(showZero ? ["Zero Accounts: Shown"] : [])
  ];
  const receivableDebit = receivableRows.reduce((sum, row) => sum + row.totalDebit, 0);
  const receivableCredit = receivableRows.reduce((sum, row) => sum + row.totalCredit, 0);
  const payableDebit = payableRows.reduce((sum, row) => sum + row.totalDebit, 0);
  const payableCredit = payableRows.reduce((sum, row) => sum + row.totalCredit, 0);
  const expenseDebit = expenseRows.reduce((sum, row) => sum + row.totalDebit, 0);
  const expenseCredit = expenseRows.reduce((sum, row) => sum + row.totalCredit, 0);
  const otherDebit = otherRows.reduce((sum, row) => sum + row.totalDebit, 0);
  const otherCredit = otherRows.reduce((sum, row) => sum + row.totalCredit, 0);
  const receivableDebitBalance = receivableRows.reduce((sum, row) => sum + row.debitBalance, 0);
  const receivableCreditBalance = receivableRows.reduce((sum, row) => sum + row.creditBalance, 0);
  const payableDebitBalance = payableRows.reduce((sum, row) => sum + row.debitBalance, 0);
  const payableCreditBalance = payableRows.reduce((sum, row) => sum + row.creditBalance, 0);
  const expenseDebitBalance = expenseRows.reduce((sum, row) => sum + row.debitBalance, 0);
  const expenseCreditBalance = expenseRows.reduce((sum, row) => sum + row.creditBalance, 0);
  const otherDebitBalance = otherRows.reduce((sum, row) => sum + row.debitBalance, 0);
  const otherCreditBalance = otherRows.reduce((sum, row) => sum + row.creditBalance, 0);
  const hasBreakdowns =
    customerRows.length > 0 || vendorRows.length > 0 || expenseRows.length > 0 || otherRows.length > 0;
  const pdfPartyColumns = [
    {
      header: "Name",
      accessor: row => (row.secondaryName ? `${row.name} (${row.secondaryName})` : row.name)
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit,
      format: formatCurrency
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit,
      format: formatCurrency
    },
    {
      header: "Balance",
      accessor: row => formatBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const excelPartyColumns = [
    {
      header: "Name",
      accessor: row => (row.secondaryName ? `${row.name} (${row.secondaryName})` : row.name)
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit
    },
    {
      header: "Balance",
      accessor: row => signedBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const pdfSectionColumns = [
    {
      header: "Code",
      accessor: row => row.code
    },
    {
      header: "Account",
      accessor: row => row.name
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit,
      format: formatCurrency
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit,
      format: formatCurrency
    },
    {
      header: "Balance",
      accessor: row => formatBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const excelSectionColumns = [
    {
      header: "Code",
      accessor: row => row.code
    },
    {
      header: "Account",
      accessor: row => row.name
    },
    {
      header: "Debit",
      accessor: row => row.totalDebit
    },
    {
      header: "Credit",
      accessor: row => row.totalCredit
    },
    {
      header: "Balance",
      accessor: row => signedBalance(row.debitBalance, row.creditBalance)
    }
  ];
  const pdfSections = [
    {
      title: "Trial Balance Accounts",
      subtitle: "Debit and credit show total posted entries. Balance shows the closing balance for each account.",
      columns: pdfAccountColumns,
      data: rows,
      foot: pdfAccountTotals
    },
    ...(customerRows.length > 0
      ? [
          {
            title: "Customers",
            subtitle: "Breakdown of Accounts Receivable shown above.",
            columns: pdfPartyColumns,
            data: customerRows,
            foot: [
              [
                "TOTAL",
                formatCurrency(receivableDebit),
                formatCurrency(receivableCredit),
                formatDebitCredit(receivableDebitBalance, receivableCreditBalance)
              ]
            ]
          }
        ]
      : []),
    ...(vendorRows.length > 0
      ? [
          {
            title: "Vendors",
            subtitle: "Breakdown of Accounts Payable shown above.",
            columns: pdfPartyColumns,
            data: vendorRows,
            foot: [
              [
                "TOTAL",
                formatCurrency(payableDebit),
                formatCurrency(payableCredit),
                formatDebitCredit(payableDebitBalance, payableCreditBalance)
              ]
            ]
          }
        ]
      : []),
    ...(expenseRows.length > 0
      ? [
          {
            title: "Expenses",
            subtitle: "Expense accounts included in this report.",
            columns: pdfSectionColumns,
            data: expenseRows,
            foot: [
              [
                "",
                "TOTAL",
                formatCurrency(expenseDebit),
                formatCurrency(expenseCredit),
                formatDebitCredit(expenseDebitBalance, expenseCreditBalance)
              ]
            ]
          }
        ]
      : []),
    ...(otherRows.length > 0
      ? [
          {
            title: "Other Accounts",
            subtitle: "Cash, bank, inventory, capital, sales, and other visible accounts.",
            columns: pdfSectionColumns,
            data: otherRows,
            foot: [
              [
                "",
                "TOTAL",
                formatCurrency(otherDebit),
                formatCurrency(otherCredit),
                formatDebitCredit(otherDebitBalance, otherCreditBalance)
              ]
            ]
          }
        ]
      : [])
  ];
  const excelSections = [
    {
      title: "Trial Balance Accounts",
      subtitle: "Debit and credit show total posted entries. Balance shows the closing balance for each account.",
      columns: excelAccountColumns,
      data: rows,
      foot: excelAccountTotals
    },
    ...(customerRows.length > 0
      ? [
          {
            title: "Customers",
            subtitle: "Breakdown of Accounts Receivable shown above.",
            columns: excelPartyColumns,
            data: customerRows,
            foot: [
              [
                "TOTAL",
                receivableDebit,
                receivableCredit,
                signedBalance(receivableDebitBalance, receivableCreditBalance)
              ]
            ]
          }
        ]
      : []),
    ...(vendorRows.length > 0
      ? [
          {
            title: "Vendors",
            subtitle: "Breakdown of Accounts Payable shown above.",
            columns: excelPartyColumns,
            data: vendorRows,
            foot: [["TOTAL", payableDebit, payableCredit, signedBalance(payableDebitBalance, payableCreditBalance)]]
          }
        ]
      : []),
    ...(expenseRows.length > 0
      ? [
          {
            title: "Expenses",
            subtitle: "Expense accounts included in this report.",
            columns: excelSectionColumns,
            data: expenseRows,
            foot: [["", "TOTAL", expenseDebit, expenseCredit, signedBalance(expenseDebitBalance, expenseCreditBalance)]]
          }
        ]
      : []),
    ...(otherRows.length > 0
      ? [
          {
            title: "Other Accounts",
            subtitle: "Cash, bank, inventory, capital, sales, and other visible accounts.",
            columns: excelSectionColumns,
            data: otherRows,
            foot: [["", "TOTAL", otherDebit, otherCredit, signedBalance(otherDebitBalance, otherCreditBalance)]]
          }
        ]
      : [])
  ];
  const handleExportExcel = () => {
    exportSectionsToExcel(excelSections, `trial-balance-${settings.companyName || "report"}`, headerLines);
  };
  const handleExportPDF = () => {
    exportSectionsToPDF(
      pdfSections,
      "Trial Balance Statement",
      "trial-balance",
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
          title="Trial Balance Statement"
          subtitle={`As of ${format(asOfDateValue, "dd MMM yyyy")}`}
          filters={{
            Mode: modeLabel,
            "As Of": format(asOfDateValue, "dd MMM yyyy"),
            ...(accountType
              ? {
                  "Account Type": toTitleLabel(accountType)
                }
              : {}),
            ...(accountSubType
              ? {
                  "Sub Type": toTitleLabel(accountSubType)
                }
              : {}),
            ...(query
              ? {
                  Search: query
                }
              : {}),
            ...(showZero
              ? {
                  "Zero Balances": "Shown"
                }
              : {})
          }}
          companyInfo={{
            name: companyInfo?.companyName || settings.companyName,
            address: companyInfo?.companyAddress || settings.companyAddress,
            phone: companyInfo?.companyPhone || settings.companyPhone,
            email: companyInfo?.companyEmail || settings.companyEmail
          }}
        />
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 no-print">
            <div className="w-full lg:w-auto">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-bold">Trial Balance</h1>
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
                {"Account balances as of "}
                {format(asOfDateValue, "dd MMM yyyy")}
              </p>
              <p className="text-xs text-muted-foreground mt-2 max-w-3xl">
                Debit and credit show total entries posted in each account. Balance shows what remains in that account
                on the selected date. The summary cards below show the final trial balance totals.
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
                        Print
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 no-print">
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Debit</CardTitle>
                <Scale className="h-4 w-4 text-sky-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-sky-600">{formatCurrency(filteredSummary.totalDebit)}</div>
                <p className="text-xs text-muted-foreground">Final debit balances in this report</p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Credit</CardTitle>
                <Scale className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">{formatCurrency(filteredSummary.totalCredit)}</div>
                <p className="text-xs text-muted-foreground">Final credit balances in this report</p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Status</CardTitle>
                <TriangleAlert className={`h-4 w-4 ${filteredDifference.iconTone}`} />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${filteredDifference.tone}`}>{filteredDifference.label}</div>
                <p className="text-xs text-muted-foreground">
                  {Math.abs(filteredSummary.difference) < 0.005
                    ? "Debits and credits are equal"
                    : filteredDifference.value}
                </p>
              </CardContent>
            </Card>
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Accounts Shown</CardTitle>
                <ListTree className="h-4 w-4 text-violet-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{filteredSummary.accountsShown}</div>
                <p className="text-xs text-muted-foreground">
                  {overallSummary.accountsWithBalances}
                  {" accounts carry ending balances"}
                </p>
              </CardContent>
            </Card>
          </div>
          <div className="hidden print:grid grid-cols-4 gap-4 border-2 border-black rounded-lg p-4 mb-6">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Debit</span>
              <div className="text-lg font-bold">{formatCurrency(filteredSummary.totalDebit)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Credit</span>
              <div className="text-lg font-bold">{formatCurrency(filteredSummary.totalCredit)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider">Status</span>
              <div className="text-lg font-bold">{formatDifference(filteredSummary.difference)}</div>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider">Accounts</span>
              <div className="text-lg font-bold">{filteredSummary.accountsShown}</div>
            </div>
          </div>
          <div className="hidden print:block space-y-6">
            <section className="space-y-2">
              <div>
                <h2 className="text-lg font-bold">Trial Balance Accounts</h2>
                <p className="text-sm text-muted-foreground">
                  Debit and credit show total posted entries. Balance shows the closing balance for each account.
                </p>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Account</th>
                    <th>Type</th>
                    <th>Sub Type</th>
                    <th>Debit</th>
                    <th>Credit</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => (
                    <tr key={`print-account-${row.id}`}>
                      <td>{row.code}</td>
                      <td>
                        <div className="font-medium">{row.name}</div>
                        {row.parentCode && row.parentName ? (
                          <div className="text-xs text-muted-foreground">
                            {"Sub account of "}
                            {row.parentCode}
                            {" • "}
                            {row.parentName}
                          </div>
                        ) : null}
                      </td>
                      <td>{toTitleLabel(row.accountType)}</td>
                      <td>{toTitleLabel(row.accountSubType)}</td>
                      <td className="text-right">{row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "-"}</td>
                      <td className="text-right">{row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "-"}</td>
                      <td className="text-right">
                        {row.debitBalance > 0.005 || row.creditBalance > 0.005
                          ? formatBalance(row.debitBalance, row.creditBalance)
                          : formatCurrency(0)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={4} className="text-right font-bold">
                      TOTAL POSTED
                    </td>
                    <td className="text-right font-bold">{formatCurrency(filteredSummary.movementTotalDebit)}</td>
                    <td className="text-right font-bold">{formatCurrency(filteredSummary.movementTotalCredit)}</td>
                    <td className="text-right font-bold">-</td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="text-right font-bold">
                      TRIAL BALANCE TOTAL
                    </td>
                    <td className="text-right font-bold">{formatCurrency(filteredSummary.totalDebit)}</td>
                    <td className="text-right font-bold">{formatCurrency(filteredSummary.totalCredit)}</td>
                    <td className="text-right font-bold">{formatDifference(filteredSummary.difference)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
            {hasBreakdowns && (
              <section className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold">How These Totals Are Made</h2>
                  <p className="text-sm text-muted-foreground">
                    This section shows which customers, vendors, expenses, and other accounts make up the totals shown
                    above.
                  </p>
                </div>
                {customerRows.length > 0 && (
                  <section className="space-y-2">
                    <div>
                      <h3 className="font-semibold">Customers</h3>
                      <p className="text-xs text-muted-foreground">Breakdown of Accounts Receivable shown above.</p>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Debit</th>
                          <th>Credit</th>
                          <th>Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customerRows.map(party => (
                          <tr key={`print-customer-${party.id}`}>
                            <td>
                              <div className="font-medium">{party.name}</div>
                              {party.secondaryName ? (
                                <div className="text-xs text-muted-foreground">{party.secondaryName}</div>
                              ) : null}
                            </td>
                            <td className="text-right">
                              {party.totalDebit > 0 ? formatCurrency(party.totalDebit) : "-"}
                            </td>
                            <td className="text-right">
                              {party.totalCredit > 0 ? formatCurrency(party.totalCredit) : "-"}
                            </td>
                            <td className="text-right">{formatBalance(party.debitBalance, party.creditBalance)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td className="text-right font-bold">TOTAL</td>
                          <td className="text-right font-bold">{formatCurrency(receivableDebit)}</td>
                          <td className="text-right font-bold">{formatCurrency(receivableCredit)}</td>
                          <td className="text-right font-bold">
                            {formatDebitCredit(receivableDebitBalance, receivableCreditBalance)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}
                {vendorRows.length > 0 && (
                  <section className="space-y-2">
                    <div>
                      <h3 className="font-semibold">Vendors</h3>
                      <p className="text-xs text-muted-foreground">Breakdown of Accounts Payable shown above.</p>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Vendor</th>
                          <th>Debit</th>
                          <th>Credit</th>
                          <th>Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vendorRows.map(party => (
                          <tr key={`print-vendor-${party.id}`}>
                            <td>
                              <div className="font-medium">{party.name}</div>
                              {party.secondaryName ? (
                                <div className="text-xs text-muted-foreground">{party.secondaryName}</div>
                              ) : null}
                            </td>
                            <td className="text-right">
                              {party.totalDebit > 0 ? formatCurrency(party.totalDebit) : "-"}
                            </td>
                            <td className="text-right">
                              {party.totalCredit > 0 ? formatCurrency(party.totalCredit) : "-"}
                            </td>
                            <td className="text-right">{formatBalance(party.debitBalance, party.creditBalance)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td className="text-right font-bold">TOTAL</td>
                          <td className="text-right font-bold">{formatCurrency(payableDebit)}</td>
                          <td className="text-right font-bold">{formatCurrency(payableCredit)}</td>
                          <td className="text-right font-bold">
                            {formatDebitCredit(payableDebitBalance, payableCreditBalance)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}
                {expenseRows.length > 0 && (
                  <section className="space-y-2">
                    <div>
                      <h3 className="font-semibold">Expenses</h3>
                      <p className="text-xs text-muted-foreground">Expense accounts included in this report.</p>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Expense Account</th>
                          <th>Debit</th>
                          <th>Credit</th>
                          <th>Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expenseRows.map(row => (
                          <tr key={`print-expense-${row.id}`}>
                            <td>{row.code}</td>
                            <td>{row.name}</td>
                            <td className="text-right">{row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "-"}</td>
                            <td className="text-right">
                              {row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "-"}
                            </td>
                            <td className="text-right">{formatBalance(row.debitBalance, row.creditBalance)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={2} className="text-right font-bold">
                            TOTAL
                          </td>
                          <td className="text-right font-bold">{formatCurrency(expenseDebit)}</td>
                          <td className="text-right font-bold">{formatCurrency(expenseCredit)}</td>
                          <td className="text-right font-bold">
                            {formatDebitCredit(expenseDebitBalance, expenseCreditBalance)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}
                {otherRows.length > 0 && (
                  <section className="space-y-2">
                    <div>
                      <h3 className="font-semibold">Other Accounts</h3>
                      <p className="text-xs text-muted-foreground">
                        Cash, bank, inventory, capital, sales, and other visible accounts.
                      </p>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Account</th>
                          <th>Debit</th>
                          <th>Credit</th>
                          <th>Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {otherRows.map(row => (
                          <tr key={`print-other-${row.id}`}>
                            <td>{row.code}</td>
                            <td>{row.name}</td>
                            <td className="text-right">{row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "-"}</td>
                            <td className="text-right">
                              {row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "-"}
                            </td>
                            <td className="text-right">{formatBalance(row.debitBalance, row.creditBalance)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={2} className="text-right font-bold">
                            TOTAL
                          </td>
                          <td className="text-right font-bold">{formatCurrency(otherDebit)}</td>
                          <td className="text-right font-bold">{formatCurrency(otherCredit)}</td>
                          <td className="text-right font-bold">
                            {formatDebitCredit(otherDebitBalance, otherCreditBalance)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}
              </section>
            )}
          </div>
          {hasOpeningBalances && (
            <div className="glass-card border border-dashed border-amber-200/80 dark:border-amber-800/60 rounded-lg p-4 print:hidden">
              <div className="flex items-start gap-3">
                <Sigma className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium">Posted party opening-balance journals are included</p>
                  <p className="text-sm text-muted-foreground">
                    Customer and vendor opening balances are posted through Accounts Receivable, Accounts Payable, and
                    Owner Capital, and this report reads those posted journal balances directly.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {"Included entries: "}
                    {openingBalanceSummary.customerEntries} customer{" / "}
                    {openingBalanceSummary.vendorEntries}
                    {" vendor"}
                  </p>
                </div>
              </div>
            </div>
          )}
          {showFilters && (
            <Card className="glass-card no-print">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Funnel className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold">Filters</h3>
                  </div>
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    Clear
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>As Of Date</Label>
                    <DatePicker
                      date={asOfDateValue}
                      onDateChange={selectedDate =>
                        updateQuery({
                          date: selectedDate ? format(selectedDate, "yyyy-MM-dd") : null
                        })
                      }
                      placeholder="Pick a date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Search Account</Label>
                    <Input
                      value={searchInput}
                      placeholder="Search by code or account name"
                      onChange={event => setSearchInput(event.target.value)}
                      onBlur={applySearch}
                      onKeyDown={event => {
                        if (event.key === "Enter") {
                          applySearch();
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Account Type</Label>
                    <Command
                      value={accountType}
                      onValueChange={value =>
                        updateQuery({
                          accountType: value || null,
                          accountSubType: null
                        })
                      }
                      options={accountTypeOptions}
                      placeholder="Filter by account type..."
                      searchPlaceholder="Search account types..."
                      emptyText="No account types found."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sub Type</Label>
                    <Command
                      value={accountSubType}
                      onValueChange={value =>
                        updateQuery({
                          accountSubType: value || null
                        })
                      }
                      options={accountSubTypeOptions}
                      placeholder="Filter by sub type..."
                      searchPlaceholder="Search sub types..."
                      emptyText="No sub types found."
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
                  <div className="space-y-1">
                    <Label htmlFor="show-zero-balances">Show Zero Accounts</Label>
                    <p className="text-xs text-muted-foreground">
                      Include accounts with no debit, no credit, and no balance.
                    </p>
                  </div>
                  <Switch
                    id="show-zero-balances"
                    checked={showZero}
                    onCheckedChange={checked =>
                      updateQuery({
                        showZero: checked ? "1" : null
                      })
                    }
                  />
                </div>
              </CardContent>
            </Card>
          )}
          <Card className="glass-card print:hidden">
            <CardHeader>
              <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span>Trial Balance Accounts</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {"Showing "}
                  {rows.length === 0 ? 0 : startIndex + 1}-{endIndex}
                  {" of "}
                  {filteredSummary.accountsShown}
                  {" accounts as of "}
                  {format(asOfDateValue, "dd MMM yyyy")}
                </span>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Debit and credit show total posted entries. Balance shows the closing balance for each account. Totals
                below remain for the full filtered report.
              </p>
            </CardHeader>
            <CardContent>
              {rows.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <p>No accounts matched the current filters.</p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto print:overflow-visible">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-27.5">Code</TableHead>
                        <TableHead>Account</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Sub Type</TableHead>
                        <TableHead className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <span>Debit</span>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground transition-colors"
                                  aria-label="Explain debit column"
                                >
                                  <CircleQuestionMark className="h-3.5 w-3.5" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-64">
                                Total debit entries posted to this account up to the selected date.
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TableHead>
                        <TableHead className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <span>Credit</span>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground transition-colors"
                                  aria-label="Explain credit column"
                                >
                                  <CircleQuestionMark className="h-3.5 w-3.5" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-64">
                                Total credit entries posted to this account up to the selected date.
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.map(row => {
                        let controlNote;
                        let balanceSide;
                        return (
                          <TableRow key={row.id}>
                            <TableCell className="font-mono text-sm">{row.code}</TableCell>
                            <TableCell className="align-top">
                              <div
                                className="space-y-2"
                                style={{
                                  paddingLeft: `${Math.min(row.depth, 4) * 12}px`
                                }}
                              >
                                <div className="flex items-start gap-2">
                                  {row.depth > 0 ? (
                                    <CornerDownRight className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                  ) : null}
                                  <div className="min-w-0">
                                    <div className="font-medium">{row.name}</div>
                                    {row.parentCode && row.parentName ? (
                                      <div className="text-xs text-muted-foreground">
                                        {"Sub account of "}
                                        {row.parentCode}
                                        {" •"} {row.parentName}
                                      </div>
                                    ) : null}
                                    {row.isControl &&
                                    row.hasChildren &&
                                    row.debitBalance === 0 &&
                                    row.creditBalance === 0 ? (
                                      <div className="text-xs text-muted-foreground">
                                        No direct ending balance. Activity is sitting in sub-accounts.
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {(controlNote =
                                    row.accountSubType === AccountSubType.ACCOUNTS_RECEIVABLE
                                      ? "Control account for customer balances. Individual customer activity rolls into this account in the general ledger."
                                      : row.accountSubType === AccountSubType.ACCOUNTS_PAYABLE
                                        ? "Control account for vendor balances. Individual vendor activity rolls into this account in the general ledger."
                                        : row.hasChildren
                                          ? "Control account in the chart of accounts. It acts as a parent/summary account for one or more sub accounts."
                                          : null) ? (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Badge variant="secondary" className="cursor-help">
                                          Control
                                        </Badge>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-72">
                                        {controlNote}
                                      </TooltipContent>
                                    </Tooltip>
                                  ) : null}
                                  {!row.isActive && <Badge variant="outline">Inactive</Badge>}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{toTitleLabel(row.accountType)}</Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{toTitleLabel(row.accountSubType)}</TableCell>
                            <TableCell className="text-right font-mono">
                              {row.totalDebit > 0 ? (
                                <span className="text-sky-600 dark:text-sky-400 font-semibold">
                                  {formatCurrency(row.totalDebit)}
                                </span>
                              ) : (
                                "-"
                              )}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {row.totalCredit > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {formatCurrency(row.totalCredit)}
                                </span>
                              ) : (
                                "-"
                              )}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {
                                ((balanceSide = getBalanceSide(row.debitBalance, row.creditBalance)),
                                (
                                  <span className={balanceSide.tone}>
                                    {balanceSide.amount > 0.005
                                      ? `${formatCurrency(balanceSide.amount)} ${balanceSide.shortLabel}`
                                      : formatCurrency(0)}
                                  </span>
                                ))
                              }
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      <TableRow className="font-bold border-t-2 border-black">
                        <TableCell colSpan={4} className="text-right">
                          TOTAL POSTED:
                        </TableCell>
                        <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                          {formatCurrency(filteredSummary.movementTotalDebit)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(filteredSummary.movementTotalCredit)}
                        </TableCell>
                        <TableCell className="text-right font-mono">-</TableCell>
                      </TableRow>
                      <TableRow className="font-bold">
                        <TableCell colSpan={4} className="text-right">
                          TRIAL BALANCE TOTAL:
                        </TableCell>
                        <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                          {formatCurrency(filteredSummary.totalDebit)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(filteredSummary.totalCredit)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {formatDifference(filteredSummary.difference)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          {rows.length > 0 && totalPages > 1 && (
            <div className="no-print">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={rows.length}
                onPageChange={nextPage =>
                  updateQuery({
                    page: String(nextPage)
                  })
                }
                onPageSizeChange={nextSize =>
                  updateQuery({
                    page: "1",
                    pageSize: String(nextSize)
                  })
                }
              />
            </div>
          )}
          {rows.length > 0 && hasBreakdowns && (
            <Card className="glass-card print:hidden">
              <CardHeader>
                <CardTitle className="flex flex-col gap-1">
                  <span>How These Totals Are Made</span>
                  <span className="text-sm font-normal text-muted-foreground">
                    This section shows which customers, vendors, expenses, and other accounts make up the totals shown
                    above.
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {customerRows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-semibold">Customers</h3>
                        <p className="text-xs text-muted-foreground">Breakdown of Accounts Receivable shown above.</p>
                      </div>
                      <div className="text-sm font-medium">
                        {formatDebitCredit(receivableDebitBalance, receivableCreditBalance)}
                      </div>
                    </div>
                    <div className="rounded-md border overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead className="text-right">Debit</TableHead>
                            <TableHead className="text-right">Credit</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {customerRows.map(party => (
                            <TableRow key={party.id}>
                              <TableCell>
                                <div className="font-medium">{party.name}</div>
                                {party.secondaryName ? (
                                  <div className="text-xs text-muted-foreground">{party.secondaryName}</div>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {party.totalDebit > 0 ? formatCurrency(party.totalDebit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {party.totalCredit > 0 ? formatCurrency(party.totalCredit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                <span
                                  className={
                                    party.isUnassigned
                                      ? "text-amber-600"
                                      : getBalanceSide(party.debitBalance, party.creditBalance).tone
                                  }
                                >
                                  {formatBalance(party.debitBalance, party.creditBalance)}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="font-bold">
                            <TableCell className="text-right">TOTAL</TableCell>
                            <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                              {formatCurrency(receivableDebit)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(receivableCredit)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {formatDebitCredit(receivableDebitBalance, receivableCreditBalance)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
                {vendorRows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-semibold">Vendors</h3>
                        <p className="text-xs text-muted-foreground">Breakdown of Accounts Payable shown above.</p>
                      </div>
                      <div className="text-sm font-medium">
                        {formatDebitCredit(payableDebitBalance, payableCreditBalance)}
                      </div>
                    </div>
                    <div className="rounded-md border overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Vendor</TableHead>
                            <TableHead className="text-right">Debit</TableHead>
                            <TableHead className="text-right">Credit</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {vendorRows.map(party => (
                            <TableRow key={party.id}>
                              <TableCell>
                                <div className="font-medium">{party.name}</div>
                                {party.secondaryName ? (
                                  <div className="text-xs text-muted-foreground">{party.secondaryName}</div>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {party.totalDebit > 0 ? formatCurrency(party.totalDebit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {party.totalCredit > 0 ? formatCurrency(party.totalCredit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                <span
                                  className={
                                    party.isUnassigned
                                      ? "text-amber-600"
                                      : getBalanceSide(party.debitBalance, party.creditBalance).tone
                                  }
                                >
                                  {formatBalance(party.debitBalance, party.creditBalance)}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="font-bold">
                            <TableCell className="text-right">TOTAL</TableCell>
                            <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                              {formatCurrency(payableDebit)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(payableCredit)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {formatDebitCredit(payableDebitBalance, payableCreditBalance)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
                {expenseRows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-semibold">Expenses</h3>
                        <p className="text-xs text-muted-foreground">Expense accounts included in this report.</p>
                      </div>
                      <div className="text-sm font-medium">
                        {formatDebitCredit(expenseDebitBalance, expenseCreditBalance)}
                      </div>
                    </div>
                    <div className="rounded-md border overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-27.5">Code</TableHead>
                            <TableHead>Expense Account</TableHead>
                            <TableHead className="text-right">Debit</TableHead>
                            <TableHead className="text-right">Credit</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {expenseRows.map(row => (
                            <TableRow key={row.id}>
                              <TableCell className="font-mono text-sm">{row.code}</TableCell>
                              <TableCell>
                                <div className="font-medium">{row.name}</div>
                                <div className="text-xs text-muted-foreground">{toTitleLabel(row.accountSubType)}</div>
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                <span className={getBalanceSide(row.debitBalance, row.creditBalance).tone}>
                                  {formatBalance(row.debitBalance, row.creditBalance)}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="font-bold">
                            <TableCell colSpan={2} className="text-right">
                              TOTAL
                            </TableCell>
                            <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                              {formatCurrency(expenseDebit)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(expenseCredit)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {formatDebitCredit(expenseDebitBalance, expenseCreditBalance)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
                {otherRows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h3 className="font-semibold">Other Accounts</h3>
                        <p className="text-xs text-muted-foreground">
                          Cash, bank, inventory, capital, sales, and other visible accounts.
                        </p>
                      </div>
                      <div className="text-sm font-medium">
                        {formatDebitCredit(otherDebitBalance, otherCreditBalance)}
                      </div>
                    </div>
                    <div className="rounded-md border overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-27.5">Code</TableHead>
                            <TableHead>Account</TableHead>
                            <TableHead className="text-right">Debit</TableHead>
                            <TableHead className="text-right">Credit</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {otherRows.map(row => (
                            <TableRow key={row.id}>
                              <TableCell className="font-mono text-sm">{row.code}</TableCell>
                              <TableCell>
                                <div className="font-medium">{row.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {toTitleLabel(row.accountType)}
                                  {" •"} {toTitleLabel(row.accountSubType)}
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                <span className={getBalanceSide(row.debitBalance, row.creditBalance).tone}>
                                  {formatBalance(row.debitBalance, row.creditBalance)}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="font-bold">
                            <TableCell colSpan={2} className="text-right">
                              TOTAL
                            </TableCell>
                            <TableCell className="text-right font-mono text-sky-600 dark:text-sky-400">
                              {formatCurrency(otherDebit)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(otherCredit)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {formatDebitCredit(otherDebitBalance, otherCreditBalance)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          <div className="text-xs text-muted-foreground no-print">
            {overallSummary.isBalanced ? (
              <p>
                The full trial balance is balanced. If the difference above is not zero, the current filters are showing
                only a subset of accounts.
              </p>
            ) : (
              <p>
                The full trial balance is currently out of balance by {overallDifference.value}
                {" ("}
                {overallDifference.label}).
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
