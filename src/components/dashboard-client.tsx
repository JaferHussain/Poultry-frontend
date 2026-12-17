import {
  LoaderCircle,
  TrendingUp,
  TrendingDown,
  Landmark,
  Receipt,
  Boxes,
  CreditCard,
  DollarSign,
  Eye
} from "lucide-react";
import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getBusinessModeDisplayLabel, getBusinessModeSubtleClassName } from "@/lib/business-mode";
import { formatCurrency } from "@/lib/utils";
export function DashboardClient({ sessionName }: { sessionName?: string }) {
  const { mode } = useBusinessMode();
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAccounts, setShowAccounts] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    (async function () {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/dashboard/stats?mode=${mode}`, {
          signal: controller.signal
        });
        if (response.ok) {
          const data = await response.json();
          if (isActive) {
            setStats(data);
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch dashboard stats", error);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [mode]);
  if (isLoading) {
    return (
      <div className="flex h-100 items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!stats) {
    return null;
  }
  const netReceivable = stats.arBalance - stats.apBalance;
  const lifetimeNetProfit = stats.lifetimeNetProfit;
  const cashAccounts = stats.liquidAccounts.filter(account => account.accountSubType === "CASH");
  const bankAccounts = stats.liquidAccounts.filter(account => account.accountSubType === "BANK");
  const todayStats = stats.todayByMode[mode] || {
    sales: 0,
    purchases: 0,
    expenses: 0,
    revenue: 0,
    costOfSales: 0,
    operatingExpenses: 0,
    netProfit: 0
  };
  const todayCards = [
    {
      title: "Today Sales",
      value: formatCurrency(todayStats.sales),
      icon: Receipt,
      bgGradient: "from-emerald-500/10 to-teal-600/10"
    },
    {
      title: "Today Purchases",
      value: formatCurrency(todayStats.purchases),
      icon: Boxes,
      bgGradient: "from-orange-500/10 to-amber-600/10"
    },
    {
      title: "Today Expenses",
      value: formatCurrency(todayStats.expenses),
      icon: CreditCard,
      bgGradient: "from-rose-500/10 to-pink-600/10"
    },
    {
      title: "Today Earnings",
      subtitle: "Revenue - Cost of Sales - Operating Expenses",
      value: formatCurrency(todayStats.netProfit),
      icon: DollarSign,
      bgGradient: "from-emerald-600/10 to-green-600/10"
    }
  ];
  const todayTitle = `Today ${getBusinessModeDisplayLabel(mode)} Summary`;
  const modeClassName = getBusinessModeSubtleClassName(mode);
  const lifetimeCards = [
    {
      title: "Lifetime Receivable",
      subtitle:
        stats.totalAdvancesFromCustomers > 0
          ? `Customer advances: ${formatCurrency(stats.totalAdvancesFromCustomers)}`
          : undefined,
      value: formatCurrency(stats.totalReceivables),
      icon: TrendingUp,
      gradient: "from-blue-500 to-cyan-600",
      bgGradient: "from-blue-500/10 to-cyan-600/10"
    },
    {
      title: "Lifetime Payable",
      subtitle:
        stats.totalAdvancesToVendors > 0
          ? `Vendor advances: ${formatCurrency(stats.totalAdvancesToVendors)}`
          : undefined,
      value: formatCurrency(stats.totalPayables),
      icon: TrendingDown,
      gradient: "from-red-500 to-rose-600",
      bgGradient: "from-red-500/10 to-rose-600/10"
    },
    {
      title: "Net Amount to Receive or Pay",
      subtitle: "Positive means customers need to pay you; negative means you need to pay vendors/suppliers",
      value: formatCurrency(netReceivable),
      icon: Landmark,
      gradient: "from-blue-600 to-indigo-600",
      bgGradient: "from-blue-600/10 to-indigo-600/10"
    },
    {
      title: "Lifetime Total Sales",
      value: formatCurrency(stats.lifetimeSales),
      icon: Receipt,
      gradient: "from-emerald-500 to-teal-600",
      bgGradient: "from-emerald-500/10 to-teal-600/10"
    },
    {
      title: "Lifetime Total Purchase",
      value: formatCurrency(stats.lifetimePurchases),
      icon: Boxes,
      gradient: "from-orange-500 to-amber-600",
      bgGradient: "from-orange-500/10 to-amber-600/10"
    },
    {
      title: "Lifetime Total Expenses",
      value: formatCurrency(stats.lifetimeExpenses),
      icon: CreditCard,
      gradient: "from-rose-500 to-pink-600",
      bgGradient: "from-rose-500/10 to-pink-600/10"
    },
    {
      title: "Lifetime Total Earnings",
      subtitle: "Revenue - Cost of Sales - Operating Expenses",
      value: formatCurrency(lifetimeNetProfit),
      icon: DollarSign,
      gradient: "from-emerald-600 to-green-600",
      bgGradient: "from-emerald-600/10 to-green-600/10"
    },
    {
      title: "Liquid Funds",
      subtitle: `Cash: ${formatCurrency(stats.cashBalance || 0)} • Bank: ${formatCurrency(stats.bankBalance || 0)}`,
      value: formatCurrency(stats.liquidBalance || stats.cashBalance || 0),
      icon: Landmark,
      gradient: "from-indigo-500 to-purple-600",
      bgGradient: "from-indigo-500/10 to-purple-600/10"
    },
    {
      title: "Available Poultry Stock",
      subtitle: "From poultry inventory movements",
      value: `${stats.currentStock.toFixed(3)} KG`,
      icon: Boxes,
      gradient: "from-amber-500 to-orange-600",
      bgGradient: "from-amber-500/10 to-orange-600/10"
    }
  ];
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Welcome back,{" "}
          <span className="bg-linear-to-r from-emerald-600 to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent">
            {sessionName}
          </span>
        </h1>
        <p className="text-muted-foreground">
          Here's an overview of your business performance ({mode}
          {" Mode)"}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {lifetimeCards.map((card, index) => (
          <Card
            key={card.title}
            className="glass-card hover:shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-4"
            style={{
              animationDelay: `${index * 50}ms`,
              animationFillMode: "both"
            }}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="space-y-1">
                <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
                {card.subtitle && <p className="text-xs text-muted-foreground">{card.subtitle}</p>}
              </div>
              <div className={`p-2.5 rounded-xl bg-linear-to-br ${card.bgGradient}`}>
                <card.icon className="h-5 w-5 text-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div
                className={`text-2xl md:text-3xl font-bold ${card.title === "Net Amount to Receive or Pay" || card.title === "Lifetime Total Earnings" || card.title === "Lifetime Receivable" || card.title === "Lifetime Payable" ? (Number(card.value.replace(/[^0-9.-]+/g, "")) >= 0 ? (card.title === "Lifetime Payable" ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400") : "text-red-600 dark:text-red-400") : card.title === "Available Poultry Stock" ? (Number(card.value.split(" ")[0]) > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400") : ""}`}
              >
                {card.value}
              </div>
              {card.title === "Liquid Funds" && stats.liquidAccounts.length > 0 && (
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowAccounts(true)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Account Balances
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="space-y-4 mt-12">
        <h2 className={`text-2xl font-semibold tracking-tight p-2 rounded-md inline-block ${modeClassName}`}>
          {todayTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {todayCards.map((card, index) => (
            <Card key={card.title} className="glass-card hover:shadow-lg transition-all">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
                  {card.subtitle && <p className="text-xs text-muted-foreground">{card.subtitle}</p>}
                </div>
                <div className={`p-2.5 rounded-xl bg-linear-to-br ${card.bgGradient}`}>
                  <card.icon className="h-5 w-5 text-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <Drawer
        open={showAccounts}
        onOpenChange={setShowAccounts}
        title="Liquid Funds Detail"
        description={`Account-wise liquid funds for ${mode} mode. The total below matches the dashboard liquid funds card.`}
        maxWidth="lg"
      >
        <div className="space-y-6 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Cash Accounts</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(stats.cashBalance)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Bank Accounts</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {formatCurrency(stats.bankBalance)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Total Liquid Funds</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">{formatCurrency(stats.liquidBalance)}</CardContent>
            </Card>
          </div>
          {[
            {
              title: "Cash In Hand",
              accounts: cashAccounts
            },
            {
              title: "Bank Accounts",
              accounts: bankAccounts
            }
          ].map(group => (
            <div key={group.title} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{group.title}</h3>
                <Badge variant="outline">
                  {group.accounts.length}
                  {" account(s)"}
                </Badge>
              </div>
              {group.accounts.length === 0 ? (
                <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  No accounts are available in this section for the current mode.
                </div>
              ) : (
                <div className="rounded-xl border overflow-hidden">
                  <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4 bg-muted/40 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                    <div>Account</div>
                    <div className="text-right">Balance</div>
                  </div>
                  {group.accounts.map(account => (
                    <div
                      key={account.id}
                      className="grid gap-3 border-t px-4 py-4 first:border-t-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-center"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">
                            {account.code}
                            {" - "}
                            {account.name}
                          </span>
                          {!account.isActive && <Badge variant="secondary">Inactive</Badge>}
                        </div>
                        {(account.bankAccountNumber || account.bankIban || account.description) && (
                          <p className="text-sm text-muted-foreground">
                            {account.bankAccountNumber
                              ? `A/C ${account.bankAccountNumber}`
                              : account.bankIban
                                ? `IBAN ${account.bankIban}`
                                : account.description}
                          </p>
                        )}
                      </div>
                      <div
                        className={`text-right text-lg font-bold ${account.balance >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
                      >
                        {formatCurrency(account.balance)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
