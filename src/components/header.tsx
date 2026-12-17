import { format, formatDistanceToNow } from "date-fns";
import {
  Sun,
  Moon,
  Search,
  ShoppingCart,
  BadgeDollarSign,
  Receipt,
  Wallet,
  Scale,
  Landmark,
  Waypoints,
  ArrowUpRight,
  Plus,
  LoaderCircle,
  XIcon,
  Calendar,
  User,
  ExternalLink,
  Package,
  ChevronDown,
  Check,
  Bell,
  Eye,
  LogOut
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { AccountOpeningBalanceForm } from "@/components/forms/account-opening-balance-form";
import { CashBankTransferForm } from "@/components/forms/cash-bank-transfer-form";
import { CustomerForm } from "@/components/forms/customer-form";
import { EmployeeForm } from "@/components/forms/employee-form";
import { ExpenseForm } from "@/components/forms/expense-form";
import { ModeTransferForm } from "@/components/forms/mode-transfer-form";
import { OwnerWithdrawalForm } from "@/components/forms/owner-withdrawal-form";
import { PartyAdjustmentForm } from "@/components/forms/party-adjustment-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { PurchaseForm } from "@/components/forms/purchase-form";
import { SaleForm } from "@/components/forms/sale-form";
import { VehicleForm } from "@/components/forms/vehicle-form";
import { VendorForm } from "@/components/forms/vendor-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Drawer } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { useRouter } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS } from "@/lib/permissions";
import { cn, formatCurrency } from "@/lib/utils";
function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="h-9 w-9"
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
const SEARCH_CATEGORIES = [
  {
    id: "purchase",
    label: "Purchases",
    icon: ShoppingCart,
    color: "text-blue-600"
  },
  {
    id: "sale",
    label: "Sales",
    icon: BadgeDollarSign,
    color: "text-emerald-600"
  },
  {
    id: "expense",
    label: "Expenses",
    icon: Receipt,
    color: "text-orange-600"
  },
  {
    id: "payment",
    label: "Payments",
    icon: Wallet,
    color: "text-purple-600"
  }
];
function GlobalSearch({
  open,
  onOpenChange,
  onResultSelect
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  onResultSelect?: (...args: any[]) => any;
}) {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [selectedTypes, setSelectedTypes] = useState(SEARCH_CATEGORIES.map(category => category.id));
  const { mode } = useBusinessMode();
  const performSearch = useCallback(async (term, types) => {
    if (!term || term.length < 2) {
      setResults([]);
      return;
    }
    setIsLoading(true);
    try {
      const typeParam = types.length === SEARCH_CATEGORIES.length ? "all" : types.join(",");
      const response = await fetch(`/api/search/invoice?q=${encodeURIComponent(term)}&type=${typeParam}&mode=${mode}`);
      if (response.ok) {
        const data = await response.json();
        setResults(data);
      }
    } catch (error) {
      console.error("Global search failed:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query, selectedTypes);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, selectedTypes, performSearch]);
  useEffect(() => {
    const handleRefresh = () => {
      if (query && open) {
        performSearch(query, selectedTypes);
      }
    };
    window.addEventListener("refresh-global-search", handleRefresh);
    return () => window.removeEventListener("refresh-global-search", handleRefresh);
  }, [query, selectedTypes, performSearch, open]);
  const getCategoryColor = type => {
    const category = SEARCH_CATEGORIES.find(item => item.id === type);
    return category?.color || "text-muted-foreground";
  };
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Search Invoices & Transactions"
      description="Quickly find any purchase, sale, expense, payment, adjustment, or transfer by its number"
      maxWidth="lg"
    >
      <div className="flex flex-col h-150">
        <div className="p-4 space-y-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              autoFocus
              className="w-full pl-10 pr-12 py-3 bg-muted/50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all font-medium"
              placeholder="Search by invoice, payment, or journal number..."
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {isLoading ? (
                <LoaderCircle className="h-5 w-5 animate-spin text-emerald-600" />
              ) : (
                query && (
                  <button
                    onClick={() => setQuery("")}
                    className="p-1 hover:bg-muted cursor-pointer rounded-full transition-colors"
                  >
                    <XIcon className="h-4 w-4 text-muted-foreground" />
                  </button>
                )
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 px-1">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Search in:</span>
            <div className="flex flex-wrap gap-3">
              {SEARCH_CATEGORIES.map(category => (
                <div key={category.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`type-${category.id}`}
                    checked={selectedTypes.includes(category.id)}
                    onCheckedChange={() => {
                      const categoryId = category.id;
                      setSelectedTypes(previous =>
                        previous.includes(categoryId)
                          ? previous.filter(id => id !== categoryId)
                          : [...previous, categoryId]
                      );
                      return;
                    }}
                  />
                  <label
                    htmlFor={`type-${category.id}`}
                    className="flex items-center gap-1.5 text-sm font-medium cursor-pointer"
                  >
                    <category.icon className={cn("h-3.5 w-3.5", category.color)} />
                    {category.label}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
          {!query || query.length < 2 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-3 opacity-60">
              <Search className="h-12 w-12 stroke-[1.5]" />
              <p className="text-sm font-medium text-center max-w-50">
                Type at least 2 characters to search across transactions
              </p>
            </div>
          ) : isLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-3 opacity-80 animate-fade-in">
              <LoaderCircle className="h-12 w-12 animate-spin text-emerald-600" />
              <p className="text-sm font-medium text-center max-w-55">
                {"Searching for "}
                <span className="font-semibold">"{query}"</span>...
              </p>
            </div>
          ) : results.length !== 0 || isLoading ? (
            <div className="grid grid-cols-1 gap-1">
              {results.map(result => {
                var resultType;
                let matchedCategory;
                let ResultIcon;
                return (
                  <button
                    key={`${result.type}-${result.id}`}
                    className="group w-full flex items-center gap-4 p-4 rounded-xl hover:bg-emerald-500/5 transition-all text-left border border-transparent hover:border-emerald-500/20 cursor-pointer"
                    onClick={() =>
                      onResultSelect({
                        ...result,
                        mode: result.mode || mode
                      })
                    }
                  >
                    <div
                      className={cn(
                        "p-3 rounded-xl bg-muted/50 transition-colors group-hover:bg-white dark:group-hover:bg-muted",
                        getCategoryColor(result.searchType || result.type)
                          .split(" ")[0]
                          .replace("text", "bg") + "/10"
                      )}
                    >
                      {
                        ((resultType = result.searchType || result.type),
                        (ResultIcon = (matchedCategory = SEARCH_CATEGORIES.find(category => category.id === resultType))
                          ? matchedCategory.icon
                          : Search),
                        (<ResultIcon className={cn("h-6 w-6", getCategoryColor(result.searchType || result.type))} />))
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-bold text-lg">{result.number}</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(result.amount)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground font-medium">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          {format(new Date(result.date), "MMM d, yyyy")}
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <User className="h-3.5 w-3.5" />
                          <span className="truncate">{result.party}</span>
                        </div>
                        <div className="bg-muted px-2 py-0.5 rounded text-[10px] uppercase tracking-tighter font-bold ml-auto">
                          {result.type}
                        </div>
                      </div>
                    </div>
                    <ExternalLink className="h-5 w-5 text-muted-foreground/30 group-hover:text-emerald-500 transition-colors" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-3 opacity-70 animate-fade-in">
              <div className="flex items-center justify-center h-16 w-16 rounded-full bg-muted/20">
                <Search className="h-10 w-10 stroke-[1.5] text-muted-foreground/60 animate-pulse" />
              </div>
              <p className="text-sm font-medium text-center max-w-55">
                No results found for <span className="font-semibold">"{query}"</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
const STATIC_FORM_ACTIONS = [
  "vendor",
  "vehicle",
  "customer",
  "employee",
  "opening-balance",
  "transfer",
  "mode-transfer",
  "owner-withdrawal"
];
function QuickActions({ user }: { user?: any }) {
  const { mode, activeModes } = useBusinessMode();
  const [deps, setDeps] = useState(null);
  const [isLoadingDeps, setIsLoadingDeps] = useState(false);
  const [activeAction, setActiveAction] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [isVendorFormOpen, setIsVendorFormOpen] = useState(false);
  const [isVehicleFormOpen, setIsVehicleFormOpen] = useState(false);
  const [isCustomerFormOpen, setIsCustomerFormOpen] = useState(false);
  const [isEmployeeFormOpen, setIsEmployeeFormOpen] = useState(false);
  const canEditCashBank = hasPermission(user, PERMISSIONS.CASH_BANK_LEDGER, "canEdit");
  const canEditLedger = hasPermission(user, PERMISSIONS.LEDGER, "canEdit");
  const refreshDeps = async () => {
    try {
      setIsLoadingDeps(true);
      const response = await fetch(`/api/quick-actions/deps?mode=${mode}`);
      if (response.ok) {
        const data = await response.json();
        setDeps(data);
      }
    } catch (error) {
      console.error("Failed to refresh quick action deps:", error);
    } finally {
      setIsLoadingDeps(false);
    }
  };
  useEffect(() => {
    if (activeAction && !STATIC_FORM_ACTIONS.includes(activeAction)) {
      refreshDeps();
    }
  }, [activeAction]);
  useEffect(() => {
    refreshDeps();
  }, [mode]);
  useEffect(() => {
    const openSearch = () => setIsSearchOpen(true);
    window.addEventListener("open-global-search", openSearch);
    return () => window.removeEventListener("open-global-search", openSearch);
  }, []);
  const actions = [
    {
      id: "search",
      label: "Search Invoices",
      icon: Search,
      resource: PERMISSIONS.DASHBOARD,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20",
      hoverColor: "hover:bg-emerald-100 dark:hover:bg-emerald-900/40 shadow-emerald-500/10",
      isSearch: true
    },
    {
      id: "purchase",
      label: "Add Purchase",
      icon: ShoppingCart,
      resource: PERMISSIONS.B2C_PURCHASE,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-900/20",
      hoverColor: "hover:bg-blue-100 dark:hover:bg-blue-900/40 shadow-blue-500/10"
    },
    {
      id: "sale",
      label: "Add Sale",
      icon: BadgeDollarSign,
      resource: PERMISSIONS.B2C_SALE,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20",
      hoverColor: "hover:bg-emerald-100 dark:hover:bg-emerald-900/40 shadow-emerald-500/10"
    },
    {
      id: "expense",
      label: "Add Expense",
      icon: Receipt,
      resource: PERMISSIONS.EXPENSES,
      color: "text-orange-600 bg-orange-50 dark:bg-orange-900/20",
      hoverColor: "hover:bg-orange-100 dark:hover:bg-orange-900/40 shadow-orange-500/10"
    },
    {
      id: "payment",
      label: "Record Payment",
      icon: Wallet,
      resource: PERMISSIONS.LEDGER,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-900/20",
      hoverColor: "hover:bg-purple-100 dark:hover:bg-purple-900/40 shadow-purple-500/10"
    },
    {
      id: "adjustment",
      label: "Party Adjustment",
      icon: Scale,
      resource: PERMISSIONS.LEDGER,
      color: "text-amber-700 bg-amber-50 dark:bg-amber-900/20",
      hoverColor: "hover:bg-amber-100 dark:hover:bg-amber-900/40 shadow-amber-500/10"
    },
    {
      id: "transfer",
      label: "Transfer Funds",
      icon: Landmark,
      resource: PERMISSIONS.CASH_BANK_LEDGER,
      color: "text-sky-600 bg-sky-50 dark:bg-sky-900/20",
      hoverColor: "hover:bg-sky-100 dark:hover:bg-sky-900/40 shadow-sky-500/10"
    },
    {
      id: "mode-transfer",
      label: "Transfer Between Modes",
      icon: Waypoints,
      resource: PERMISSIONS.CASH_BANK_LEDGER,
      color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20",
      hoverColor: "hover:bg-indigo-100 dark:hover:bg-indigo-900/40 shadow-indigo-500/10",
      requiresMultipleModes: true
    },
    {
      id: "owner-withdrawal",
      label: "Owner Withdrawal",
      icon: ArrowUpRight,
      resource: PERMISSIONS.CASH_BANK_LEDGER,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-900/20",
      hoverColor: "hover:bg-blue-100 dark:hover:bg-blue-900/40 shadow-blue-500/10"
    }
  ].filter(
    action =>
      (!action.requiresMultipleModes || !(activeModes.length < 2)) &&
      (!!action.isSearch || hasPermission(user, action.resource, "canCreate"))
  );
  if (actions.length === 0) {
    return null;
  } else {
    return (
      <>
        <div className="hidden md:flex items-center gap-2">
          <TooltipProvider>
            {actions.map(action => (
              <Tooltip key={action.id}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-10 w-10 rounded-xl transition-all duration-300 hover:scale-110 shadow-xs hover:shadow-lg",
                      action.color,
                      action.hoverColor
                    )}
                    onClick={() => (action.isSearch ? setIsSearchOpen(true) : setActiveAction(action.id))}
                  >
                    <action.icon className="h-5 w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="font-medium">
                  <p>{action.label}</p>
                </TooltipContent>
              </Tooltip>
            ))}
          </TooltipProvider>
        </div>
        <div className="flex md:hidden items-center ml-auto mr-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                className="h-9 w-9 p-0 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-lg shadow-emerald-600/20"
              >
                <Plus className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 glass-card animate-in fade-in zoom-in duration-200">
              {actions.map(action => (
                <DropdownMenuItem
                  key={action.id}
                  className="cursor-pointer py-3"
                  onClick={() => (action.isSearch ? setIsSearchOpen(true) : setActiveAction(action.id))}
                >
                  <div className={cn("p-1.5 rounded-lg mr-2", action.color)}>
                    <action.icon className="h-4 w-4" />
                  </div>
                  <span className="font-medium text-sm">{action.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {deps && (
          <>
            <PurchaseForm
              open={activeAction === "purchase"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              vendors={deps.vendors}
              vehicles={deps.vehicles}
              accounts={deps.accounts}
              mode={mode}
              onCreateVendor={() => setIsVendorFormOpen(true)}
              onCreateVehicle={() => setIsVehicleFormOpen(true)}
              initialData={selectedRecord?.type === "purchase" ? selectedRecord.raw : null}
              initialLoading={isLoadingDeps}
            />
            <SaleForm
              open={activeAction === "sale"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              customers={deps.customers}
              vehicles={deps.vehicles}
              accounts={deps.accounts}
              mode={mode}
              onCreateCustomer={() => setIsCustomerFormOpen(true)}
              onCreateVehicle={() => setIsVehicleFormOpen(true)}
              initialData={selectedRecord?.type === "sale" ? selectedRecord.raw : null}
              initialLoading={isLoadingDeps}
            />
            <ExpenseForm
              open={activeAction === "expense"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              vehicles={deps.vehicles}
              employees={deps.employees}
              accounts={deps.accounts}
              mode={mode}
              onCreateEmployee={() => setIsEmployeeFormOpen(true)}
              onCreateVehicle={() => setIsVehicleFormOpen(true)}
              expense={selectedRecord?.type === "expense" ? selectedRecord.raw : null}
              initialLoading={isLoadingDeps}
            />
            <PaymentForm
              open={activeAction === "payment"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              vendors={deps.vendors}
              customers={deps.customers}
              accounts={deps.accounts}
              mode={mode}
              initialData={selectedRecord?.type === "payment" ? selectedRecord.raw : null}
            />
            <PartyAdjustmentForm
              open={activeAction === "adjustment"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              vendors={deps.vendors}
              customers={deps.customers}
              mode={mode}
              initialData={selectedRecord?.type === "adjustment" ? selectedRecord.raw : null}
              readOnly={selectedRecord?.type === "adjustment" && !canEditLedger}
            />
            <AccountOpeningBalanceForm
              open={activeAction === "opening-balance"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              accounts={deps.accounts}
              mode={mode}
              initialData={selectedRecord?.type === "opening-balance" ? selectedRecord.raw : null}
              readOnly={selectedRecord?.type === "opening-balance" && !canEditCashBank}
            />
            <CashBankTransferForm
              open={activeAction === "transfer"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              accounts={deps.accounts}
              mode={mode}
              initialData={selectedRecord?.type === "transfer" ? selectedRecord.raw : null}
              readOnly={selectedRecord?.type === "transfer" && !canEditCashBank}
            />
            <ModeTransferForm
              open={activeAction === "mode-transfer"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              accounts={deps.accounts}
              customers={deps.modeCustomers || []}
              vendors={deps.modeVendors || []}
              mode={mode}
              initialData={selectedRecord?.type === "mode-transfer" ? selectedRecord.raw : null}
              readOnly={selectedRecord?.type === "mode-transfer" && !canEditCashBank}
            />
            <OwnerWithdrawalForm
              open={activeAction === "owner-withdrawal"}
              onOpenChange={open => {
                if (!open) {
                  setActiveAction(null);
                  setSelectedRecord(null);
                }
              }}
              accounts={deps.accounts}
              mode={mode}
              initialData={selectedRecord?.type === "owner-withdrawal" ? selectedRecord.raw : null}
              readOnly={selectedRecord?.type === "owner-withdrawal" && !canEditCashBank}
            />
            <GlobalSearch
              open={isSearchOpen}
              onOpenChange={setIsSearchOpen}
              onResultSelect={result => {
                setSelectedRecord(result);
                setActiveAction(result.type);
              }}
            />
            <VendorForm
              open={isVendorFormOpen}
              onOpenChange={open => {
                setIsVendorFormOpen(open);
                if (!open) {
                  refreshDeps();
                }
              }}
            />
            <VehicleForm
              open={isVehicleFormOpen}
              onOpenChange={open => {
                setIsVehicleFormOpen(open);
                if (!open) {
                  refreshDeps();
                }
              }}
            />
            <CustomerForm
              open={isCustomerFormOpen}
              onOpenChange={open => {
                setIsCustomerFormOpen(open);
                if (!open) {
                  refreshDeps();
                }
              }}
            />
            <EmployeeForm
              open={isEmployeeFormOpen}
              onOpenChange={open => {
                setIsEmployeeFormOpen(open);
                if (!open) {
                  refreshDeps();
                }
              }}
              vehicles={deps.vehicles}
            />
          </>
        )}
      </>
    );
  }
}
function BusinessModeSwitcher() {
  const { mode, setMode, canSwitch, activeModeOptions, modeDisplayLabel, isBusy } = useBusinessMode();
  if (!canSwitch) {
    return null;
  }
  const ModeIcon = Package;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={isBusy}>
        <Button
          variant="outline"
          size="sm"
          className={cn("gap-2 border-dashed transition-all", isBusy && "opacity-50 cursor-not-allowed bg-muted")}
        >
          <ModeIcon className="h-4 w-4" />
          <span className="hidden sm:inline">{modeDisplayLabel}</span>
          <span className="sm:hidden">{mode}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {activeModeOptions.map(option => {
          option.value;
          const OptionIcon = Package;
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setMode(option.value)}
              className={cn("gap-2 cursor-pointer", mode === option.value && "bg-accent")}
            >
              <OptionIcon className="h-4 w-4" />
              <span className="flex-1">
                {option.label === option.shortLabel ? option.label : `${option.label} (${option.shortLabel})`}
              </span>
              {mode === option.value && <Check className="h-4 w-4" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
type Notification = {
  id: string;
  title?: string;
  message?: string;
  read: boolean;
  createdAt: string | Date;
  [key: string]: unknown;
};
type NotificationState = {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  fetchNotifications: () => Promise<void>;
  addNotification: (notification: Omit<Notification, "id" | "read" | "createdAt">) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
};

/** Notifications shared by all open tabs (BroadcastChannel) and refreshed on "refresh-notifications" events. */
const useNotificationStore = create<NotificationState>((set, get) => {
  let channel: BroadcastChannel | null = null;
  if (typeof window !== "undefined") {
    channel = new BroadcastChannel("notifications_sync");
    channel.onmessage = event => {
      if (event.data === "refresh") {
        get().fetchNotifications();
      }
    };
    window.addEventListener("refresh-notifications", () => {
      get().fetchNotifications();
    });
  }
  const notifyOtherTabs = () => {
    if (channel) {
      channel.postMessage("refresh");
    }
  };
  return {
    notifications: [],
    unreadCount: 0,
    loading: false,
    fetchNotifications: async () => {
      set({
        loading: true
      });
      try {
        const response = await fetch("/api/notifications");
        if (response.ok) {
          const data = await response.json();
          set({
            notifications: data,
            unreadCount: data.filter((notification: Notification) => !notification.read).length
          });
        }
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      } finally {
        set({
          loading: false
        });
      }
    },
    addNotification: async notification => {
      const created = {
        ...notification,
        id: Math.random().toString(36).substr(2, 9),
        read: false,
        createdAt: new Date()
      };
      set(state => ({
        notifications: [created, ...state.notifications],
        unreadCount: state.unreadCount + 1
      }));
      notifyOtherTabs();
    },
    markAsRead: async id => {
      try {
        await fetch("/api/notifications", {
          method: "PUT",
          body: JSON.stringify({
            id
          })
        });
        set(state => ({
          notifications: state.notifications.map(notification =>
            notification.id === id
              ? {
                  ...notification,
                  read: true
                }
              : notification
          ),
          unreadCount: Math.max(0, state.unreadCount - 1)
        }));
        notifyOtherTabs();
      } catch (error) {
        console.error("Failed to mark as read:", error);
      }
    },
    markAllAsRead: async () => {
      try {
        await fetch("/api/notifications", {
          method: "PUT",
          body: JSON.stringify({
            readAll: true
          })
        });
        set(state => ({
          notifications: state.notifications.map(notification => ({
            ...notification,
            read: true
          })),
          unreadCount: 0
        }));
        notifyOtherTabs();
      } catch (error) {
        console.error("Failed to mark all as read:", error);
      }
    },
    removeNotification: async id => {
      try {
        await fetch("/api/notifications", {
          method: "DELETE",
          body: JSON.stringify({
            id
          })
        });
        const removed = get().notifications.find(notification => notification.id === id);
        set(state => ({
          notifications: state.notifications.filter(notification => notification.id !== id),
          unreadCount: removed && !removed.read ? state.unreadCount - 1 : state.unreadCount
        }));
        notifyOtherTabs();
      } catch (error) {
        console.error("Failed to remove notification:", error);
      }
    },
    clearAll: async () => {
      try {
        await fetch("/api/notifications", {
          method: "DELETE",
          body: JSON.stringify({
            clearAll: true
          })
        });
        set({
          notifications: [],
          unreadCount: 0
        });
        notifyOtherTabs();
      } catch (error) {
        console.error("Failed to clear notifications:", error);
      }
    }
  };
});
function NotificationBell() {
  const { notifications, unreadCount, fetchNotifications, loading, markAsRead, markAllAsRead, clearAll } =
    useNotificationStore();
  const router = useRouter();
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative group overflow-visible">
          <Bell className="h-5 w-5 group-hover:scale-110 transition-transform" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-[10px] bg-emerald-500 hover:bg-emerald-600 animate-in zoom-in duration-300">
              {unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 glass-card animate-scale-in">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm">Notifications</h3>
            {loading && <LoaderCircle className="h-3 w-3 animate-spin text-muted-foreground" />}
          </div>
          {notifications.length > 0 && (
            <div className="flex gap-1">
              <Button variant="ghost" className="h-7 px-2 text-[11px]" onClick={markAllAsRead}>
                Mark all read
              </Button>
              <Button
                variant="ghost"
                className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
                onClick={clearAll}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
        <DropdownMenuSeparator />
        <div className="max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
              <Bell className="h-8 w-8 opacity-20" />
              <p>All caught up!</p>
            </div>
          ) : (
            notifications.map(notification => (
              <DropdownMenuItem
                key={notification.id}
                className={`flex flex-col items-start p-3 cursor-pointer border-b border-border/40 last:border-0 transition-colors ${!notification.read ? "bg-emerald-500/5 hover:bg-emerald-500/10" : ""}`}
                onClick={() => {
                  if (!notification.read) {
                    markAsRead(notification.id);
                  }
                  if (notification.link) {
                    router.push(notification.link as string);
                  }
                }}
              >
                <div className="flex items-start justify-between w-full gap-2">
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${!notification.read ? "text-foreground" : "text-muted-foreground"}`}
                    >
                      {notification.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                      {notification.message}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1.5 uppercase font-medium tracking-wider">
                      {formatDistanceToNow(new Date(notification.createdAt), {
                        addSuffix: true
                      })}
                    </p>
                  </div>
                  {!notification.read && (
                    <div className="h-2 w-2 rounded-full bg-emerald-500 mt-1.5 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  )}
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function Header({ user }: { user?: any }) {
  const router = useRouter();
  const initials =
    user?.name
      ?.split(" ")
      .map(word => word[0])
      .join("")
      .toUpperCase() || "U";
  const exitImpersonation = async () => {
    try {
      const response = await fetch("/api/impersonate", {
        method: "DELETE"
      });
      if (!response.ok) {
        toast.error(await getErrorMessageFromResponse(response, "Failed to exit impersonation"));
        return;
      }
      toast.success("Exited impersonation mode");
      window.location.href = "/settings";
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to exit impersonation"));
    }
  };
  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST"
    });
    toast.success("Logged out successfully");
    router.push("/login");
    router.refresh();
  };
  return (
    <>
      {user.isImpersonating && (
        <div className="h-10 bg-emerald-600 text-white flex items-center justify-center px-4 text-sm font-medium sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <Eye className="h-4 w-4" />
            <span>
              {"Viewing as "}
              <strong>{user.name}</strong>
              {user.originalAdminName && (
                <span className="ml-1 opacity-80">
                  {"(by "}
                  {user.originalAdminName})
                </span>
              )}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={exitImpersonation}
              className="ml-4 h-7 text-xs bg-white/20 hover:bg-white/30 text-white border-white/30"
            >
              Exit Impersonation
            </Button>
          </div>
        </div>
      )}
      <header className="h-16 glass border-b border-border/50 flex items-center justify-between px-4 md:px-6 sticky top-0 z-30">
        <div className="flex-1 md:ml-12 flex items-center">
          <QuickActions user={user} />
        </div>
        <div className="flex items-center gap-2">
          <BusinessModeSwitcher />
          <NotificationBell />
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="relative h-10 w-10 rounded-full hover:ring-2 hover:ring-emerald-500/20 transition-all"
              >
                <Avatar className="h-10 w-10 ring-2 ring-emerald-500/20">
                  <AvatarFallback className="bg-linear-to-br from-emerald-500 to-teal-600 text-white font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 glass-card animate-scale-in">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 w-fit mt-1">
                    {user?.role}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive cursor-pointer focus:text-destructive"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </>
  );
}
