// Application shell: what app/layout.tsx, app/(backend)/layout.tsx, proxy.ts and the app/**/page.tsx server
// components did in the original Next.js app. Page data (the server components' props) comes from
// GET /api/__pages/<page>, the access guard from /api/__pages/guard.
import { Suspense, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { PWARegister } from "@/app/pwa-register";
import ForgotPasswordClient from "@/app/(auth)/forgot-password/client";
import LoginClient from "@/app/(auth)/login/client";
import SignupClient from "@/app/(auth)/signup/client";
import CashBankLedgerClient from "@/app/(backend)/cash-bank-ledger/client";
import CustomersClient from "@/app/(backend)/customers/client";
import EmployeesClient from "@/app/(backend)/employees/client";
import ExpensesClient from "@/app/(backend)/expenses/client";
import LedgerClient from "@/app/(backend)/ledger/client";
import MessagingClient from "@/app/(backend)/messaging/client";
import AdvancesClient from "@/app/(backend)/advances/client";
import TodayLedgersClient from "@/app/(backend)/today-ledgers/client";
import AdvanceKhataClient from "@/app/(backend)/advance-khata/client";
import StaffClient from "@/app/(backend)/staff/client";
import NoAccessPage from "@/app/(backend)/no-access/page";
import ProfitClient from "@/app/(backend)/profit/client";
import PurchasesClient from "@/app/(backend)/purchases/client";
import SalesClient from "@/app/(backend)/sales/client";
import SettingsClient from "@/app/(backend)/settings/client";
import TrialBalanceClient from "@/app/(backend)/trial-balance/client";
import VehiclesClient from "@/app/(backend)/vehicles/client";
import VendorsClient from "@/app/(backend)/vendors/client";
import OfflinePage from "@/app/(frontend)/offline/page";
import PublicLedgerPage from "@/app/(public)/ledger-link/page";
import CheckInPage from "@/app/(public)/check-in/page";
import { ActivityLogClient } from "@/components/activity-log/activity-log-client";
import ResetPasswordForm from "@/components/auth/reset-password-form";
import { DashboardClient } from "@/components/dashboard-client";
import { Header } from "@/components/header";
import Link from "@/components/link";
import { RestoreCenterClient } from "@/components/restore-center/restore-center-client";
import { MessageComposerHost } from "@/components/message-composer";
import { Sidebar } from "@/components/sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { TopLoader } from "@/components/top-loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Toaster } from "@/components/ui/sonner";
import { BusinessModeProvider } from "@/contexts/business-mode-context";
import { SettingsProvider, type CompanySettings } from "@/contexts/settings-context";
import { router, useLocation } from "@/lib/navigation";

type Props = Record<string, any>;
type PageResult = { redirect?: string; props?: Props };

/** JSON.parse reviver: {"$D": iso} -> Date (the server components passed Date objects to client components). */
function reviveDates(_key: string, value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === "$D") return new Date((value as { $D: string }).$D);
  }
  return value;
}

async function loadPage(path: string): Promise<PageResult> {
  const response = await fetch(path, { credentials: "include", cache: "no-store" });
  const text = await response.text();
  if (!response.ok) throw new Error(text || `Request failed (${response.status})`);
  return JSON.parse(text, reviveDates) as PageResult;
}

type Route = {
  title: string;
  /** Rendered inside the backend layout (sidebar + header). */
  backend?: boolean;
  /** Page data endpoint under /api/__pages. */
  data?: string;
  render: (props: Props, query: URLSearchParams) => ReactNode;
};

const withProps = (Component: ComponentType<any>) => (props: Props) => <Component {...props} />;

function Spinner() {
  return (
    <div className="flex justify-center p-8">
      <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
    </div>
  );
}

function ResetPasswordPage({ token }: { token: string | null }) {
  if (token) return <ResetPasswordForm token={token} />;
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 space-y-6">
        <h2 className="text-2xl font-bold">Invalid or missing token</h2>
        <p className="text-muted-foreground">A valid reset token is required to update your password.</p>
        <div className="pt-4">
          <Link href="/auth/forgot-password">
            <Button>Request new reset link</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

function ActivityLogsPage({ users }: { users: unknown[] }) {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Activity Logs</h2>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>System Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Spinner />}>
            <ActivityLogClient users={users} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

function RestoreCenterPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Restore Center</h2>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Archived Records Management</CardTitle>
          <p className="text-sm text-muted-foreground">
            View and restore archived records. Restoring a main record also restores all its connected transactions.
          </p>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Spinner />}>
            <RestoreCenterClient />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

const routes: Record<string, Route> = {
  "/login": { title: "Login", render: () => <LoginClient /> },
  "/signup": { title: "Register", render: () => <SignupClient /> },
  "/forgot-password": { title: "Forgot Password", render: () => <ForgotPasswordClient /> },
  "/reset-password": { title: "Reset Password", render: (_props, query) => <ResetPasswordPage token={query.get("token")} /> },
  "/offline": { title: "", render: () => <OfflinePage /> },
  "/no-access": { title: "", backend: true, render: () => <NoAccessPage /> },
  "/dashboard": { title: "Dashboard", backend: true, data: "dashboard", render: withProps(DashboardClient) },
  "/sales": { title: "Sales", backend: true, data: "sales", render: withProps(SalesClient) },
  "/purchases": { title: "Purchases", backend: true, data: "purchases", render: withProps(PurchasesClient) },
  "/expenses": { title: "Expenses", backend: true, data: "expenses", render: withProps(ExpensesClient) },
  "/customers": { title: "Customers", backend: true, data: "customers", render: withProps(CustomersClient) },
  "/vendors": { title: "Vendors", backend: true, data: "vendors", render: withProps(VendorsClient) },
  "/vehicles": { title: "Vehicles", backend: true, data: "vehicles", render: withProps(VehiclesClient) },
  "/employees": { title: "Employees", backend: true, data: "employees", render: withProps(EmployeesClient) },
  "/ledger": { title: "Ledger", backend: true, data: "ledger", render: withProps(LedgerClient) },
  "/cash-bank-ledger": { title: "Cash & Bank Ledger", backend: true, data: "cash-bank-ledger", render: withProps(CashBankLedgerClient) },
  "/trial-balance": { title: "Trial Balance", backend: true, data: "trial-balance", render: withProps(TrialBalanceClient) },
  "/profit": { title: "Profit & Loss", backend: true, data: "profit", render: withProps(ProfitClient) },
  "/advances": { title: "Advances", backend: true, data: "advances", render: () => <AdvancesClient /> },
  "/staff": { title: "Staff & Salary", backend: true, data: "staff", render: () => <StaffClient /> },
  "/advance-khata": { title: "Advance Khata", backend: true, data: "advance-khata", render: () => <AdvanceKhataClient /> },
  "/today-ledgers": { title: "Today's Ledgers", backend: true, data: "today-ledgers", render: () => <TodayLedgersClient /> },
  "/settings": { title: "Settings", backend: true, data: "settings", render: withProps(SettingsClient) },
  "/messaging": { title: "Messaging", backend: true, data: "messaging", render: withProps(MessagingClient) },
  "/activity-logs": { title: "Activity Logs", backend: true, data: "activity-logs", render: props => <ActivityLogsPage users={props.users} /> },
  "/restore-center": { title: "Restore Center", backend: true, data: "restore-center", render: () => <RestoreCenterPage /> }
};

type Layout = { session: Props; settings: CompanySettings };
type View = { pathname: string; query: URLSearchParams; route: Route | null; props: Props; layout?: Layout };

/** app/(backend)/layout.tsx */
function BackendLayout({ layout, children }: { layout: Layout; children: ReactNode }) {
  return (
    <SettingsProvider initialSettings={layout.settings}>
      <div className="flex h-screen overflow-hidden">
        <Sidebar session={layout.session} companyName={layout.settings.companyName} />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header user={layout.session} />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto animate-fade-in">{children}</div>
          </main>
        </div>
      </div>
      <MessageComposerHost />
    </SettingsProvider>
  );
}

function NotFound() {
  return (
    <div
      style={{
        fontFamily: 'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
        height: "100vh",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center"
      }}
    >
      <div>
        <h1
          className="next-error-h1"
          style={{
            display: "inline-block",
            margin: "0 20px 0 0",
            padding: "0 23px 0 0",
            fontSize: 24,
            fontWeight: 500,
            verticalAlign: "top",
            lineHeight: "49px",
            borderRight: "1px solid rgba(0,0,0,.3)"
          }}
        >
          404
        </h1>
        <div style={{ display: "inline-block" }}>
          <h2 style={{ fontSize: 14, fontWeight: 400, lineHeight: "49px", margin: 0 }}>This page could not be found.</h2>
        </div>
      </div>
    </div>
  );
}

/** Loads the guard and page data for the current URL, keeping the previous screen until it is ready. */
function Pages({ companyName }: { companyName: string }) {
  const location = useLocation();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const { pathname, search } = location;
    (async () => {
      const guard = await loadPage(`/api/__pages/guard?path=${encodeURIComponent(pathname)}`);
      if (cancelled) return;
      if (guard.redirect) {
        router.replace(guard.redirect);
        return;
      }
      if (pathname === "/") {
        router.replace("/dashboard");
        return;
      }
      const query = new URLSearchParams(search);
      // A customer's/vendor's private ledger link: /l/<token> (no login, no app layout).
      const ledgerToken = /^\/l\/([\w-]+)\/?$/.exec(pathname)?.[1];
      if (ledgerToken) {
        setError(null);
        setView({ pathname, query, route: { title: "", render: () => <PublicLedgerPage token={ledgerToken} /> }, props: {} });
        return;
      }
      // An employee's check-in link: /a/<token> (no login, no app layout).
      const checkInToken = /^\/a\/([\w-]+)\/?$/.exec(pathname)?.[1];
      if (checkInToken) {
        setError(null);
        setView({ pathname, query, route: { title: "Check In", render: () => <CheckInPage token={checkInToken} /> }, props: {} });
        return;
      }
      const route = routes[pathname] ?? null;
      if (!route) {
        setView({ pathname, query, route: null, props: {} });
        return;
      }
      let layout: Layout | undefined;
      let props: Props = {};
      if (route.backend) {
        const [layoutResult, pageResult] = await Promise.all([
          loadPage("/api/__pages/layout"),
          route.data ? loadPage(`/api/__pages/${route.data}${search}`) : Promise.resolve<PageResult>({ props: {} })
        ]);
        if (cancelled) return;
        const redirect = layoutResult.redirect ?? pageResult.redirect;
        if (redirect) {
          router.replace(redirect);
          return;
        }
        layout = layoutResult.props as Layout;
        props = pageResult.props ?? {};
      }
      setError(null);
      setView({ pathname, query, route, props, layout });
    })().catch(e => {
      if (!cancelled) setError(e instanceof Error ? e.message : String(e));
    });
    return () => {
      cancelled = true;
    };
  }, [location]);

  useEffect(() => {
    if (!view) return;
    const title = view.route?.title;
    document.title = title
      ? `${title} | ${companyName}`
      : view.route
        ? companyName
        : `404: This page could not be found. | ${companyName}`;
  }, [view, companyName]);

  if (error) return <div className="p-8 text-destructive">Application error: {error}</div>;
  if (!view) return null;
  if (!view.route) return <NotFound />;
  const page = view.route.render(view.props, view.query);
  return view.route.backend && view.layout ? <BackendLayout layout={view.layout}>{page}</BackendLayout> : <>{page}</>;
}

/** app/layout.tsx */
export function App() {
  const [companyName, setCompanyName] = useState("Poultry ERP");
  const location = useLocation();
  useEffect(() => {
    loadPage("/api/__pages/root")
      .then(result => {
        const name = (result.props?.settings as { companyName?: string } | undefined)?.companyName;
        if (name) setCompanyName(name);
      })
      .catch(() => undefined);
  }, [location.version]);

  return (
    <>
      <PWARegister />
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <BusinessModeProvider>
          <TopLoader color="#10b981" showSpinner={false} />
          <Pages companyName={companyName} />
          <Toaster position="bottom-right" richColors />
        </BusinessModeProvider>
      </ThemeProvider>
    </>
  );
}
