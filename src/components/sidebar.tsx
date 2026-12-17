import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  Users,
  CircleUser,
  Truck,
  BookOpen,
  BookOpenCheck,
  HandCoins,
  DollarSign,
  History,
  MessageCircle,
  RotateCcw,
  Settings,
  X,
  Menu,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import { useEffect, useState } from "react";
import Image from "@/components/image";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { usePathname } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS } from "@/lib/permissions";
import { canAccessSettings } from "@/lib/settings-sections";
import { cn } from "@/lib/utils";
const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    resource: PERMISSIONS.DASHBOARD
  },
  {
    name: "Purchases",
    href: "/purchases",
    icon: ShoppingCart,
    resource: PERMISSIONS.B2C_PURCHASE
  },
  {
    name: "Sales",
    href: "/sales",
    icon: Package,
    resource: PERMISSIONS.B2C_SALE
  },
  {
    name: "Expenses",
    href: "/expenses",
    icon: Receipt,
    resource: PERMISSIONS.EXPENSES
  },
  {
    name: "Today's Ledgers",
    href: "/today-ledgers",
    icon: BookOpenCheck,
    resource: PERMISSIONS.LEDGER
  },
  {
    name: "Vendors",
    href: "/vendors",
    icon: Users,
    resource: PERMISSIONS.VENDORS
  },
  {
    name: "Customers",
    href: "/customers",
    icon: CircleUser,
    resource: PERMISSIONS.CUSTOMERS
  },
  {
    name: "Advance Khata",
    href: "/advance-khata",
    icon: HandCoins,
    resource: PERMISSIONS.LEDGER
  },
  {
    name: "Vehicles",
    href: "/vehicles",
    icon: Truck,
    resource: PERMISSIONS.VEHICLES
  },
  {
    name: "Employees",
    icon: CircleUser,
    resource: PERMISSIONS.EMPLOYEES,
    children: [
      {
        name: "Employees",
        href: "/employees",
        resource: PERMISSIONS.EMPLOYEES
      },
      {
        name: "Staff & Salary",
        href: "/staff",
        resource: PERMISSIONS.EMPLOYEES
      }
    ]
  },
  {
    name: "Accounting",
    icon: BookOpen,
    resource: PERMISSIONS.CHART_OF_ACCOUNTS,
    children: [
      {
        name: "Ledger",
        href: "/ledger",
        resource: PERMISSIONS.LEDGER
      },
      {
        name: "Trade Advances",
        href: "/advances",
        resource: PERMISSIONS.LEDGER
      },
      {
        name: "Cash/Bank Ledger",
        href: "/cash-bank-ledger",
        resource: PERMISSIONS.CASH_BANK_LEDGER
      },
      {
        name: "Trial Balance",
        href: "/trial-balance",
        resource: PERMISSIONS.TRIAL_BALANCE
      },
      {
        name: "Profit & Loss",
        href: "/profit",
        icon: DollarSign,
        resource: PERMISSIONS.PROFIT
      }
    ]
  },
  {
    name: "Messaging",
    href: "/messaging",
    icon: MessageCircle,
    resource: PERMISSIONS.SETTINGS_SYSTEM
  },
  {
    name: "Activity Logs",
    href: "/activity-logs",
    icon: History,
    resource: PERMISSIONS.ACTIVITY_LOG
  },
  {
    name: "Restore Center",
    href: "/restore-center",
    icon: RotateCcw,
    resource: PERMISSIONS.ACTIVITY_LOG
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
    resource: PERMISSIONS.SETTINGS
  }
];
function canView(user, resource) {
  return !resource || hasPermission(user, resource, "canView");
}
export function Sidebar({ session, companyName }: { session?: any; companyName?: string }) {
  const pathname = usePathname();
  const { mode } = useBusinessMode();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  // Today's Ledgers badge: parties with activity today whose ledger is not shared yet.
  const [toShare, setToShare] = useState(0);
  const canSeeLedger = canView(session, PERMISSIONS.LEDGER);
  useEffect(() => {
    if (!canSeeLedger) return;
    let active = true;
    const load = () =>
      fetch(`/api/today-ledgers/count?mode=${encodeURIComponent(mode)}`)
        .then(response => (response.ok ? response.json() : null))
        .then(data => active && data && setToShare(data.pending ?? 0))
        .catch(() => undefined);
    load();
    window.addEventListener("today-ledgers-changed", load);
    const timer = window.setInterval(load, 120000);
    return () => {
      active = false;
      window.removeEventListener("today-ledgers-changed", load);
      window.clearInterval(timer);
    };
  }, [canSeeLedger, mode, pathname]);
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const expanded = [];
    navigation.forEach(item => {
      if (item.children && item.children.some(child => pathname === child.href)) {
        expanded.push(item.name);
      }
    });
    return expanded;
  });
  const visibleNavigation = navigation
    .map(item => {
      if (item.name === "Restore Center" && !session.isFirstAdmin) {
        return null;
      }
      if (item.resource === PERMISSIONS.SETTINGS) {
        if (canAccessSettings(session)) {
          return item;
        } else {
          return null;
        }
      }
      if (item.children) {
        const visibleChildren = item.children.filter(child => canView(session, child.resource));
        if (visibleChildren.length === 0) {
          return null;
        } else {
          return {
            ...item,
            children: visibleChildren
          };
        }
      }
      if (canView(session, item.resource)) {
        return item;
      } else {
        return null;
      }
    })
    .filter(Boolean);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden fixed top-4 left-4 z-50 glass-card"
        onClick={() => setIsMobileOpen(!isMobileOpen)}
      >
        {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 glass border-r transition-transform duration-300 ease-in-out md:translate-x-0 md:static",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-border/50">
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 p-0 flex items-center justify-center bg-transparent">
                <Image
                  src="/icon_pwa_192x192.png"
                  alt="App Icon"
                  width={50}
                  height={50}
                  className="object-contain rounded-md"
                  priority
                />
              </div>
              <div>
                <h1 className="text-lg text-center font-bold bg-linear-to-r from-emerald-600 to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent">
                  {companyName}
                </h1>
              </div>
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {visibleNavigation.map(item => {
              if (item.children) {
                const isExpanded = expandedGroups.includes(item.name);
                const hasActiveChild = item.children.some(child => pathname === child.href);
                return (
                  <div key={item.name}>
                    <button
                      onClick={() => {
                        const groupName = item.name;
                        setExpandedGroups(groups =>
                          groups.includes(groupName)
                            ? groups.filter(name => name !== groupName)
                            : [...groups, groupName]
                        );
                        return;
                      }}
                      className={cn(
                        "w-full flex items-center cursor-pointer justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                        hasActiveChild
                          ? "bg-linear-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20"
                          : "text-foreground/70 hover:text-foreground hover:bg-muted/50"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon className="h-5 w-5" />
                        {item.name}
                      </div>
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    {isExpanded && (
                      <div className="ml-8 mt-1 space-y-1">
                        {item.children.map(child => {
                          const isActive = pathname === child.href;
                          return (
                            <Link
                              key={child.href}
                              href={`${child.href}?mode=${mode}`}
                              onClick={() => setIsMobileOpen(false)}
                              className={cn(
                                "block px-3 py-2 rounded-lg text-sm transition-all duration-200",
                                isActive
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium"
                                  : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                              )}
                            >
                              {child.name}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              const isCurrent = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={`${item.href}?mode=${mode}`}
                  onClick={() => setIsMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                    isCurrent
                      ? "bg-linear-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20"
                      : "text-foreground/70 hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                  {item.href === "/today-ledgers" && toShare > 0 && (
                    <span
                      className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white"
                      title={`${toShare} ledger${toShare === 1 ? "" : "s"} to share today`}
                    >
                      {toShare}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </>
  );
}
