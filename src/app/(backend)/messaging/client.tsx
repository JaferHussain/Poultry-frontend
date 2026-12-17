// Messaging: free SMS (Android phone as gateway) and WhatsApp (linked number) to customers and vendors,
// what to send, and the log of every message with retry and one-tap resend.
import { format, formatDistanceToNow } from "date-fns";
import {
  CircleCheck,
  CircleX,
  Clock,
  LoaderCircle,
  MessageCircle,
  MessageSquareText,
  Moon,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Share2,
  Smartphone,
  TriangleAlert,
  Unlink
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { openMessageComposer } from "@/components/message-composer";
import { smsLink, whatsappLink } from "@/lib/messaging";
import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Settings = {
  smsEnabled: boolean;
  smsGatewayUrl: string | null;
  smsGatewayUsername: string | null;
  hasSmsGatewayPassword: boolean;
  whatsappEnabled: boolean;
  notifyCustomers: boolean;
  notifyVendors: boolean;
  notifySales: boolean;
  notifyPurchases: boolean;
  notifyPayments: boolean;
  notifyAdjustments: boolean;
  notifyChanges: boolean;
  includeLedgerLink: boolean;
  notifyWelcome?: boolean;
  dailyStatements?: boolean;
  countryCode: string;
  publicUrl: string | null;
  footer: string | null;
  effectivePublicUrl: string | null;
  whatsappConfigured: boolean;
  testMode?: boolean;
  testPhone?: string | null;
  dailyRunAt?: string;
  dailyTestTime?: boolean;
  counts: Record<string, number>;
};

type WhatsAppStatus = { status: string; qr?: string | null; me?: { id?: string; name?: string } | null; lastError?: string | null };

type LogItem = {
  id: string;
  createdAt: string;
  event: string;
  partyName: string | null;
  phone: string;
  channel: "SMS" | "WHATSAPP";
  body: string;
  attachmentName: string | null;
  status: "PENDING" | "SENDING" | "SENT" | "FAILED";
  attempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  sentAt: string | null;
};

const EVENT_LABELS: Record<string, string> = {
  SALE_CREATE: "Sale",
  SALE_UPDATE: "Sale updated",
  SALE_ARCHIVE: "Sale cancelled",
  SALE_RESTORE: "Sale restored",
  PURCHASE_CREATE: "Purchase",
  PURCHASE_UPDATE: "Purchase updated",
  PURCHASE_ARCHIVE: "Purchase cancelled",
  PURCHASE_RESTORE: "Purchase restored",
  RECEIPT_CREATE: "Payment received",
  RECEIPT_UPDATE: "Receipt corrected",
  PAYMENT_CREATE: "Payment made",
  PAYMENT_UPDATE: "Payment corrected",
  ADJUSTMENT_CREATE: "Adjustment",
  ADJUSTMENT_UPDATE: "Adjustment corrected",
  LEDGER_ENTRY: "Ledger entry",
  OPENING_BALANCE: "Opening balance",
  LEDGER_LINK: "Ledger link",
  LEDGER_PDF: "Ledger PDF",
  TEST: "Test"
};

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers || {}) }
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
  return data;
}

export default function MessagingClient({ session }: { session?: any }) {
  const canEdit = hasPermission(session, PERMISSIONS.SETTINGS_SYSTEM, "canEdit");
  const [tab, setTab] = useState("setup");
  const [settings, setSettings] = useState<Settings | null>(null);

  const loadSettings = useCallback(() => api("/api/messaging/settings").then(setSettings).catch(e => toast.error(e.message)), []);
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const counts = settings?.counts ?? {};
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Messaging</h1>
          <p className="text-muted-foreground mt-1">
            Free SMS and WhatsApp to customers and vendors for every sale, purchase and payment, with a link to their own ledger.
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <Stat icon={<CircleCheck className="h-4 w-4 text-emerald-600" />} label="Sent (30 days)" value={counts.SENT ?? 0} />
          <Stat icon={<Clock className="h-4 w-4 text-amber-500" />} label="Waiting" value={(counts.PENDING ?? 0) + (counts.SENDING ?? 0)} />
          <Stat icon={<CircleX className="h-4 w-4 text-red-500" />} label="Failed" value={counts.FAILED ?? 0} />
        </div>
      </div>
      {settings?.testMode && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
          <b>Test mode is on.</b>{" "}
          {settings.testPhone
            ? `Every SMS and WhatsApp goes to the test number +${settings.testPhone}. Customers and vendors receive nothing.`
            : "Nothing is sent to anyone. Set MESSAGING_TEST_PHONE in the API .env to receive test messages."}
        </div>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="setup">Setup</TabsTrigger>
          <TabsTrigger value="daily">Today&apos;s statements</TabsTrigger>
          <TabsTrigger value="log">Message log</TabsTrigger>
        </TabsList>
        <TabsContent value="setup" className="mt-4">
          {settings ? (
            <SetupTab settings={settings} canEdit={canEdit} onSaved={setSettings} />
          ) : (
            <LoaderCircle className="h-6 w-6 animate-spin text-emerald-600 mx-auto my-10" />
          )}
        </TabsContent>
        <TabsContent value="daily" className="mt-4">
          <DailyTab active={tab === "daily"} />
        </TabsContent>
        <TabsContent value="log" className="mt-4">
          <LogTab canEdit={canEdit} onChanged={loadSettings} active={tab === "log"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2 flex items-center gap-2">
      {icon}
      <div>
        <div className="text-[11px] text-muted-foreground leading-none">{label}</div>
        <div className="font-semibold">{value}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ setup

function SetupTab({ settings, canEdit, onSaved }: { settings: Settings; canEdit: boolean; onSaved: (s: Settings) => void }) {
  const [form, setForm] = useState({ ...settings, smsGatewayPassword: "" });
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm({ ...settings, smsGatewayPassword: "" }), [settings]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(f => ({ ...f, [key]: value }));

  const save = async (patch?: Partial<typeof form>) => {
    const values = { ...form, ...patch };
    setSaving(true);
    try {
      const saved = await api("/api/messaging/settings", {
        method: "PUT",
        body: JSON.stringify({
          smsEnabled: values.smsEnabled,
          whatsappEnabled: values.whatsappEnabled,
          smsGatewayUrl: values.smsGatewayUrl ?? "",
          smsGatewayUsername: values.smsGatewayUsername ?? "",
          smsGatewayPassword: values.smsGatewayPassword || undefined,
          notifyCustomers: values.notifyCustomers,
          notifyVendors: values.notifyVendors,
          notifySales: values.notifySales,
          notifyPurchases: values.notifyPurchases,
          notifyPayments: values.notifyPayments,
          notifyAdjustments: values.notifyAdjustments,
          notifyChanges: values.notifyChanges,
          includeLedgerLink: values.includeLedgerLink,
          notifyWelcome: values.notifyWelcome,
          dailyStatements: values.dailyStatements,
          countryCode: values.countryCode,
          publicUrl: values.publicUrl ?? "",
          footer: values.footer ?? ""
        })
      });
      onSaved(saved);
      toast.success("Messaging settings saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const linkUrl = settings.effectivePublicUrl;
  const localLink = !!linkUrl && /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\.|\.local\b/i.test(linkUrl);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <WhatsAppCard
        enabled={form.whatsappEnabled}
        configured={settings.whatsappConfigured}
        canEdit={canEdit}
        onToggle={value => {
          set("whatsappEnabled", value);
          save({ whatsappEnabled: value });
        }}
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="h-5 w-5" />
                SMS (from your own SIM)
              </CardTitle>
              <CardDescription className="mt-1">
                An Android phone with a SIM sends the SMS. Free with your SIM's SMS package.
              </CardDescription>
            </div>
            <Switch
              checked={form.smsEnabled}
              disabled={!canEdit}
              onCheckedChange={value => {
                set("smsEnabled", value);
                save({ smsEnabled: value });
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="text-sm text-muted-foreground list-decimal pl-5 space-y-1">
            <li>
              On an Android phone with a SIM, install <b>SMS Gateway for Android</b> (free, open source:{" "}
              <a className="underline" href="https://sms-gate.app" target="_blank" rel="noreferrer">
                sms-gate.app
              </a>
              ).
            </li>
            <li>
              Open it and turn on <b>Cloud server</b> (works from anywhere) or <b>Local server</b> (same Wi-Fi as this computer).
            </li>
            <li>Copy the address, username and password it shows into the boxes below, then send a test.</li>
          </ol>
          <Field label="Gateway address" hint="Cloud: https://api.sms-gate.app/3rdparty/v1/message · Local: http://<phone IP>:8080/message">
            <Input
              value={form.smsGatewayUrl ?? ""}
              disabled={!canEdit}
              placeholder="https://api.sms-gate.app/3rdparty/v1/message"
              onChange={e => set("smsGatewayUrl", e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Username">
              <Input value={form.smsGatewayUsername ?? ""} disabled={!canEdit} onChange={e => set("smsGatewayUsername", e.target.value)} />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={form.smsGatewayPassword}
                disabled={!canEdit}
                placeholder={settings.hasSmsGatewayPassword ? "•••••• (saved)" : ""}
                onChange={e => set("smsGatewayPassword", e.target.value)}
              />
            </Field>
          </div>
          <TestSender channel="SMS" disabled={!canEdit} beforeSend={() => save()} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What to send</CardTitle>
          <CardDescription>Messages go to every mobile number saved on the customer or vendor.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Toggle label="Customers" hint="Sales, payments received" checked={form.notifyCustomers} disabled={!canEdit} onChange={v => set("notifyCustomers", v)} />
          <Toggle label="Vendors" hint="Purchases, payments made" checked={form.notifyVendors} disabled={!canEdit} onChange={v => set("notifyVendors", v)} />
          <div className="border-t pt-3 space-y-3">
            <Toggle label="Sales" hint="Weight, rate, amount and amount received" checked={form.notifySales} disabled={!canEdit} onChange={v => set("notifySales", v)} />
            <Toggle label="Purchases" hint="Weight, rate, amount and amount paid" checked={form.notifyPurchases} disabled={!canEdit} onChange={v => set("notifyPurchases", v)} />
            <Toggle label="Payments" hint="Money received from customers and paid to vendors" checked={form.notifyPayments} disabled={!canEdit} onChange={v => set("notifyPayments", v)} />
            <Toggle label="Adjustments & opening balances" checked={form.notifyAdjustments} disabled={!canEdit} onChange={v => set("notifyAdjustments", v)} />
            <Toggle label="Corrections & cancellations" hint="When a saved entry is edited or deleted" checked={form.notifyChanges} disabled={!canEdit} onChange={v => set("notifyChanges", v)} />
            <Toggle label="Welcome message" hint="When a new customer or vendor is added (B2B, B2C, Offal)" checked={!!form.notifyWelcome} disabled={!canEdit} onChange={v => set("notifyWelcome", v)} />
            <Toggle label={`Daily ledger at ${settings.dailyRunAt ?? "11:00 PM"}`} hint={`To customers with activity that day or money due${settings.dailyTestTime ? " (test time, live is 11 PM)" : ""}. See the list in Today's statements.`} checked={!!form.dailyStatements} disabled={!canEdit} onChange={v => set("dailyStatements", v)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ledger link & message text</CardTitle>
          <CardDescription>Every message ends with the new balance and a private link to the party's ledger.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Toggle label="Add the ledger link to messages" checked={form.includeLedgerLink} disabled={!canEdit} onChange={v => set("includeLedgerLink", v)} />
          <Field label="Website address" hint="The address customers open, e.g. https://erp.yourbusiness.com">
            <Input value={form.publicUrl ?? ""} disabled={!canEdit} placeholder={linkUrl ?? "https://"} onChange={e => set("publicUrl", e.target.value)} />
          </Field>
          {localLink && (
            <p className="text-xs text-amber-600 flex gap-1.5">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              Links now point to {linkUrl}, which only works on this computer or Wi-Fi. Customers need the live website address.
            </p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Country code">
              <Input value={form.countryCode} disabled={!canEdit} onChange={e => set("countryCode", e.target.value)} />
            </Field>
            <div className="col-span-2 text-xs text-muted-foreground self-end pb-2">0300-1234567 is sent to +{form.countryCode || "92"}3001234567</div>
          </div>
          <Field label="Footer (optional)" hint="Added to every message, e.g. a phone number for questions">
            <Textarea rows={2} maxLength={300} value={form.footer ?? ""} disabled={!canEdit} onChange={e => set("footer", e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      {canEdit && (
        <div className="lg:col-span-2 flex justify-end sticky bottom-4">
          <Button onClick={() => save()} disabled={saving} className="h-11 shadow-lg bg-emerald-600 hover:bg-emerald-700">
            {saving ? <LoaderCircle className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save settings
          </Button>
        </div>
      )}
    </div>
  );
}

function WhatsAppCard({
  enabled,
  configured,
  canEdit,
  onToggle
}: {
  enabled: boolean;
  configured: boolean;
  canEdit: boolean;
  onToggle: (value: boolean) => void;
}) {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const refresh = useCallback(() => api("/api/messaging/whatsapp/status").then(setStatus).catch(() => undefined), []);
  useEffect(() => {
    refresh();
    // The QR code changes every ~20 seconds until it is scanned.
    const timer = setInterval(refresh, status?.status === "connected" ? 15000 : 3000);
    return () => clearInterval(timer);
  }, [refresh, status?.status]);

  const unlink = async () => {
    if (!confirm("Unlink this WhatsApp number? You will need to scan a new QR code.")) return;
    try {
      await api("/api/messaging/whatsapp/logout", { method: "POST" });
      toast.success("WhatsApp unlinked");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const state = status?.status ?? "loading";
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              WhatsApp
            </CardTitle>
            <CardDescription className="mt-1">Link a WhatsApp number once, like WhatsApp Web. Messages and PDFs then go out by themselves.</CardDescription>
          </div>
          <Switch checked={enabled} disabled={!canEdit} onCheckedChange={onToggle} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Status:</span>
          {state === "connected" ? (
            <Badge className="bg-emerald-600">Connected{status?.me?.id ? ` · +${status.me.id}` : ""}</Badge>
          ) : state === "qr" ? (
            <Badge className="bg-amber-500 text-white">Waiting for QR scan</Badge>
          ) : state === "offline" || state === "not_configured" || state === "error" ? (
            <Badge variant="destructive">Service not running</Badge>
          ) : (
            <Badge variant="outline">{state === "loading" ? "Checking…" : state.replace("_", " ")}</Badge>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={refresh} title="Refresh">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {state === "qr" && status?.qr && (
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <img src={status.qr} alt="WhatsApp QR code" className="w-48 h-48 rounded-lg border bg-white p-2" />
            <ol className="text-sm text-muted-foreground list-decimal pl-5 space-y-1">
              <li>Open WhatsApp on the business phone.</li>
              <li>
                Tap <b>⋮ / Settings → Linked devices → Link a device</b>.
              </li>
              <li>Point the phone at this QR code.</li>
            </ol>
          </div>
        )}

        {(state === "offline" || state === "not_configured" || state === "error") && (
          <div className="text-sm rounded-lg bg-muted/60 p-3 space-y-1">
            <p>{status?.lastError}</p>
            {configured && (
              <p className="text-muted-foreground">
                Start it on the server: <code className="text-xs">cd whatsapp-service &amp;&amp; npm start</code>
              </p>
            )}
          </div>
        )}

        <p className="text-xs text-amber-600 flex gap-1.5">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          Free, but not an official WhatsApp API. Use a separate business number. WhatsApp may block numbers that send too much.
        </p>

        {state === "connected" && (
          <div className="flex flex-wrap gap-2 items-end">
            <TestSender channel="WHATSAPP" disabled={!canEdit} />
            {canEdit && (
              <Button variant="outline" onClick={unlink}>
                <Unlink className="h-4 w-4 mr-2" />
                Unlink
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TestSender({ channel, disabled, beforeSend }: { channel: "SMS" | "WHATSAPP"; disabled?: boolean; beforeSend?: () => Promise<void> }) {
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    try {
      await beforeSend?.();
      const result = await api("/api/messaging/test", { method: "POST", body: JSON.stringify({ channel, phone }) });
      toast.success(`Test queued to +${result.phone}. Check the Message log for the result.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="flex gap-2 items-end flex-1 min-w-60">
      <Field label="Send a test to">
        <Input value={phone} disabled={disabled} placeholder="0300-1234567" onChange={e => setPhone(e.target.value)} />
      </Field>
      <Button variant="outline" onClick={send} disabled={disabled || sending || !phone.trim()}>
        {sending ? <LoaderCircle className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
        Test
      </Button>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 flex-1">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer">
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

// ------------------------------------------------------------------ log

function LogTab({ canEdit, onChanged, active }: { canEdit: boolean; onChanged: () => void; active: boolean }) {
  const [status, setStatus] = useState("all");
  const [channel, setChannel] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: LogItem[]; total: number; pageSize: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = new URLSearchParams({ status, channel, page: String(page), pageSize: "50" });
    if (search.trim()) query.set("search", search.trim());
    return api(`/api/messaging/log?${query}`)
      .then(setData)
      .catch(e => toast.error(e.message));
  }, [status, channel, search, page]);

  useEffect(() => {
    if (!active) return;
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [active, load]);

  const retry = async (id?: string) => {
    try {
      const result = await api(id ? `/api/messaging/log/${id}/retry` : "/api/messaging/log/retry-failed", { method: "POST" });
      toast.success(id ? "Sending again" : `${result.count} message(s) will be sent again`);
      load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2 items-center">
          <Input
            className="w-full sm:w-64"
            placeholder="Search name, number or text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select value={status} onValueChange={v => (setStatus(v), setPage(1))}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="SENT">Sent</SelectItem>
              <SelectItem value="PENDING">Waiting</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={channel} onValueChange={v => (setChannel(v), setPage(1))}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">SMS + WhatsApp</SelectItem>
              <SelectItem value="SMS">SMS</SelectItem>
              <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex-1" />
          {canEdit && (
            <Button variant="outline" onClick={() => retry()}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Retry all failed
            </Button>
          )}
        </div>

        {!data ? (
          <LoaderCircle className="h-6 w-6 animate-spin text-emerald-600 mx-auto my-10" />
        ) : data.items.length === 0 ? (
          <p className="text-center text-muted-foreground py-10">No messages yet.</p>
        ) : (
          <div className="divide-y">
            {data.items.map(m => (
              <div key={m.id} className="py-3">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="w-36 text-xs text-muted-foreground">
                    <div>{format(new Date(m.createdAt), "dd MMM, hh:mm a")}</div>
                    <div className="flex items-center gap-1 mt-0.5">
                      {m.channel === "WHATSAPP" ? (
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Smartphone className="h-3.5 w-3.5" />
                      )}
                      {m.channel === "WHATSAPP" ? "WhatsApp" : "SMS"}
                    </div>
                  </div>
                  <button className="flex-1 min-w-48 text-left" onClick={() => setOpen(open === m.id ? null : m.id)}>
                    <div className="font-medium">
                      {m.partyName || "—"} <span className="text-muted-foreground font-normal">+{m.phone}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {EVENT_LABELS[m.event] ?? m.event}
                      {m.attachmentName ? ` · ${m.attachmentName}` : ""}
                    </div>
                  </button>
                  <div className="w-56">
                    <StatusBadge item={m} />
                    {m.lastError && m.status !== "SENT" && <p className="text-xs text-red-600 mt-1 line-clamp-2">{m.lastError}</p>}
                  </div>
                  <div className="flex gap-1">
                    {m.status === "FAILED" || m.status === "PENDING" ? (
                      <>
                        {canEdit && (
                          <Button variant="ghost" size="icon" title="Send again" onClick={() => retry(m.id)}>
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                        )}
                        <Button asChild variant="ghost" size="icon" title="Send from this device">
                          <a
                            href={m.channel === "WHATSAPP" ? whatsappLink(m.phone, m.body) : smsLink(m.phone, m.body)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {m.channel === "WHATSAPP" ? <MessageCircle className="h-4 w-4 text-emerald-600" /> : <MessageSquareText className="h-4 w-4" />}
                          </a>
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
                {open === m.id && <pre dir="auto" className="mt-2 ml-0 sm:ml-40 whitespace-pre-wrap text-sm bg-muted/50 rounded-lg p-3 font-sans [unicode-bidi:plaintext]">{m.body}</pre>}
              </div>
            ))}
          </div>
        )}

        {data && data.total > data.pageSize && (
          <div className="flex justify-between items-center pt-2">
            <span className="text-sm text-muted-foreground">
              Page {page} of {pages} · {data.total} messages
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ item }: { item: LogItem }) {
  if (item.status === "SENT")
    return (
      <Badge className="bg-emerald-600" title={item.sentAt ? format(new Date(item.sentAt), "PPpp") : undefined}>
        Sent
      </Badge>
    );
  if (item.status === "FAILED") return <Badge variant="destructive">Failed</Badge>;
  const waiting = item.attempts > 0 ? `retry ${formatDistanceToNow(new Date(item.nextAttemptAt), { addSuffix: true })}` : "sending";
  return (
    <Badge variant="secondary" className={cn(item.status === "SENDING" && "animate-pulse")}>
      Waiting · {waiting}
    </Badge>
  );
}

type DailyItem = {
  customerId: string;
  name: string;
  mode: string;
  phones: string[];
  hasActivity: boolean;
  todayBill: number;
  todayPaid: number;
  balanceLabel: string;
  balanceAmount: number;
};

type DailyList = { date: string; runAt: string; testTime: boolean; lastRun: string | null; automatic: boolean; items: DailyItem[] };

const rupees = (n: number) => "Rs " + Math.round(n).toLocaleString("en-PK");

/** Who gets the end-of-day statement today and what it says; send each by hand until automatic sending is on. */
function DailyTab({ active }: { active: boolean }) {
  const [data, setData] = useState<DailyList | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api("/api/messaging/daily-statements"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load today's statements");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  const sentToday = !!data && data.lastRun === data.date;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Moon className="h-5 w-5 text-indigo-500" /> Today&apos;s statements
            {data && <span className="text-sm font-normal text-muted-foreground">{format(new Date(data.date + "T00:00:00"), "dd MMM yyyy")}</span>}
          </CardTitle>
          <CardDescription>
            Customers with a sale or payment today, or money due. This is exactly the list the end-of-day message goes to.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {data && (
          <div
            className={cn(
              "rounded-lg border p-3 text-sm",
              data.automatic ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"
            )}
          >
            {data.automatic ? (
              sentToday ? (
                <>Today&apos;s statements were sent automatically at {data.runAt}. See the Message log.</>
              ) : (
                <>
                  These go out automatically at <b>{data.runAt}</b>
                  {data.testTime && <Badge variant="outline" className="ml-2">test time, live is 11:00 PM</Badge>}.
                </>
              )
            ) : (
              <>
                <b>Automatic sending is off</b> (no SMS or WhatsApp switched on in Setup, or the daily ledger switch is off).
                Send each one by hand with the share button: it opens WhatsApp or SMS on this device with the message ready.
              </>
            )}
          </div>
        )}
        {loading && !data ? (
          <LoaderCircle className="h-6 w-6 animate-spin text-emerald-600 mx-auto my-10" />
        ) : !data || data.items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nobody to send to today: no customer with a mobile number had activity today or owes money.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {data.items.length} customer{data.items.length === 1 ? "" : "s"}: {data.items.filter(i => i.hasActivity).length} with
              activity today, {data.items.filter(i => !i.hasActivity).length} with money due only.
            </p>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Bought today</TableHead>
                    <TableHead className="text-right">Paid today</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Send</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map(item => (
                    <TableRow key={item.customerId}>
                      <TableCell>
                        <div className="font-medium">{item.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.mode}
                          {!item.hasActivity && " · no entries today"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{item.hasActivity ? rupees(item.todayBill) : "-"}</TableCell>
                      <TableCell className="text-right">{item.hasActivity ? rupees(item.todayPaid) : "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className={cn("font-semibold", item.balanceLabel === "Balance due" ? "text-amber-600" : "text-emerald-600")}>
                          {item.balanceAmount === 0 ? "Settled" : rupees(item.balanceAmount)}
                        </div>
                        {item.balanceAmount !== 0 && <div className="text-xs text-muted-foreground">{item.balanceLabel}</div>}
                      </TableCell>
                      <TableCell>
                        {item.phones.map(p => (
                          <a key={p} href={`tel:+${p}`} className="flex items-center gap-1 text-primary hover:underline whitespace-nowrap">
                            <Phone className="h-3.5 w-3.5" /> +{p}
                          </a>
                        ))}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-emerald-600 hover:text-emerald-700"
                          title="Share today's statement"
                          onClick={() => openMessageComposer("daily", item.customerId)}
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
