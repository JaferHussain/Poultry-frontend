// "Share ledger" for one customer or vendor: send the private ledger link (and the PDF on WhatsApp) automatically,
// or open WhatsApp/SMS on this device with the message ready (one tap), copy the link, download the PDF.
import { Copy, Download, LoaderCircle, MessageCircle, MessageSquareText, Phone, RefreshCw, Send, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  buildLedgerPdf,
  canSharePdfFiles,
  ledgerFileName,
  pdfToBase64,
  rupees,
  sharePdfFile,
  smsLink,
  whatsappLink,
  type PublicLedger
} from "@/lib/messaging";

type ShareInfo = {
  partyName: string;
  url: string | null;
  phones: { raw: string; phone: string | null }[];
  balance: { label: string; amount: number };
  whatsappText: string;
  smsText: string;
  channels: { sms: boolean; whatsapp: boolean; whatsappStatus: string | null };
  testMode?: boolean;
  testPhone?: string | null;
};

async function readJson(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
  return data;
}

export function ShareLedgerDialog({
  open,
  onOpenChange,
  partyType,
  partyId,
  partyName,
  canReset = false,
  onShared
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partyType: "customer" | "vendor";
  partyId: string | null;
  partyName?: string;
  canReset?: boolean;
  /** Called when the ledger is sent, copied or shared (Today's Ledgers marks the party as shared). */
  onShared?: () => void;
}) {
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [sendSms, setSendSms] = useState(true);
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [attachPdf, setAttachPdf] = useState(true);
  const canShareFiles = useMemo(() => canSharePdfFiles(), []);

  useEffect(() => {
    if (!open || !partyId) return;
    let cancelled = false;
    setLoading(true);
    setInfo(null);
    fetch(`/api/messaging/share/${partyType}/${partyId}`, { credentials: "include" })
      .then(readJson)
      .then(data => {
        if (cancelled) return;
        setInfo(data);
        setSendSms(data.channels.sms);
        setSendWhatsApp(data.channels.whatsapp);
      })
      .catch(e => !cancelled && toast.error(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, partyId, partyType]);

  const validPhones = info?.phones.filter(p => p.phone) ?? [];
  const token = info?.url?.split("/l/")[1];

  /** The same data the customer sees, for the PDF. */
  const loadLedger = async (): Promise<PublicLedger> => {
    if (!token) throw new Error("Set the website address in Messaging settings first");
    return readJson(await fetch(`/api/public/ledger/${encodeURIComponent(token)}`, { cache: "no-store" }));
  };

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    try {
      await work();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const sendAutomatically = () =>
    run("send", async () => {
      const channels = [...(sendSms ? ["SMS"] : []), ...(sendWhatsApp ? ["WHATSAPP"] : [])];
      if (channels.length === 0) throw new Error("Choose SMS and/or WhatsApp");
      const body: Record<string, unknown> = { channels };
      if (sendWhatsApp && attachPdf) {
        const ledger = await loadLedger();
        body.pdfBase64 = pdfToBase64(buildLedgerPdf(ledger));
        body.fileName = ledgerFileName(ledger);
      }
      const result = await readJson(
        await fetch(`/api/messaging/share/${partyType}/${partyId}/send`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        })
      );
      toast.success(`${result.count} message${result.count === 1 ? "" : "s"} queued. You can follow them in Messaging.`);
      onShared?.();
      onOpenChange(false);
    });

  const download = () =>
    run("pdf", async () => {
      const ledger = await loadLedger();
      buildLedgerPdf(ledger).save(ledgerFileName(ledger));
      onShared?.();
    });

  const sharePdf = () =>
    run("share", async () => {
      const ledger = await loadLedger();
      const shared = await sharePdfFile(buildLedgerPdf(ledger), ledgerFileName(ledger), info?.whatsappText.replace(/\*/g, "") ?? "");
      if (!shared) buildLedgerPdf(ledger).save(ledgerFileName(ledger));
      onShared?.();
    });

  const copyLink = async () => {
    if (!info?.url) return;
    await navigator.clipboard.writeText(info.url);
    toast.success("Link copied");
    onShared?.();
  };

  const resetLink = () =>
    run("reset", async () => {
      if (!confirm("Make a new link? The old link will stop working for this party.")) return;
      const result = await readJson(
        await fetch(`/api/messaging/share/${partyType}/${partyId}/reset`, { method: "POST", credentials: "include" })
      );
      setInfo(current => (current ? { ...current, url: result.url } : current));
      toast.success("New link created. The old link no longer works.");
    });

  const autoAvailable = !!info && (info.channels.sms || info.channels.whatsapp);
  const whatsappOffline = !!info?.channels.whatsapp && info.channels.whatsappStatus !== "connected";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share ledger</DialogTitle>
          <DialogDescription>{info?.partyName ?? partyName}</DialogDescription>
        </DialogHeader>
        {loading || !info ? (
          <div className="flex justify-center py-8">
            <LoaderCircle className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        ) : (
          <div className="space-y-5">
            {info.testMode && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                <b>Test mode.</b>{" "}
                {info.testPhone
                  ? `All messages go to the test number +${info.testPhone}, not to this ${partyType}.`
                  : `Nothing is sent to anyone. Set MESSAGING_TEST_PHONE in the API .env to receive test messages.`}
              </div>
            )}
            <div className="rounded-lg bg-muted/60 p-3 text-sm flex justify-between">
              <span className="text-muted-foreground">{info.balance.amount === 0 ? "Balance" : info.balance.label}</span>
              <span className="font-semibold">{info.balance.amount === 0 ? "Settled" : rupees(info.balance.amount)}</span>
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Private ledger link</h3>
              {info.url ? (
                <div className="flex gap-2">
                  <input readOnly value={info.url} className="flex-1 min-w-0 rounded-md border bg-background px-3 text-sm h-10" />
                  <Button variant="outline" size="icon" className="h-10 w-10" onClick={copyLink} title="Copy link">
                    <Copy className="h-4 w-4" />
                  </Button>
                  {canReset && (
                    <Button variant="outline" size="icon" className="h-10 w-10" onClick={resetLink} disabled={busy === "reset"} title="Make a new link">
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-amber-600">Set the website address in Messaging settings so links can be shared.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={download} disabled={!info.url || busy === "pdf"}>
                  {busy === "pdf" ? <LoaderCircle className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                  Download PDF
                </Button>
                {canShareFiles && (
                  <Button variant="outline" onClick={sharePdf} disabled={!info.url || busy === "share"}>
                    <Share2 className="h-4 w-4 mr-2" />
                    Share PDF
                  </Button>
                )}
              </div>
            </section>

            {validPhones.length === 0 ? (
              <p className="text-sm text-amber-600">
                No valid mobile number on this {partyType}. Add one (e.g. 0300-1234567) on their profile to send messages.
              </p>
            ) : (
              <>
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">Send automatically</h3>
                  {autoAvailable ? (
                    <>
                      <div className="flex flex-wrap gap-4">
                        {info.channels.whatsapp && (
                          <Label className="flex items-center gap-2 font-normal">
                            <Checkbox checked={sendWhatsApp} onCheckedChange={v => setSendWhatsApp(v === true)} />
                            WhatsApp
                          </Label>
                        )}
                        {info.channels.whatsapp && sendWhatsApp && (
                          <Label className="flex items-center gap-2 font-normal">
                            <Checkbox checked={attachPdf} onCheckedChange={v => setAttachPdf(v === true)} />
                            Attach PDF on WhatsApp
                          </Label>
                        )}
                        {info.channels.sms && (
                          <Label className="flex items-center gap-2 font-normal">
                            <Checkbox checked={sendSms} onCheckedChange={v => setSendSms(v === true)} />
                            SMS (link)
                          </Label>
                        )}
                      </div>
                      {whatsappOffline && sendWhatsApp && (
                        <p className="text-xs text-amber-600">
                          WhatsApp is not linked right now. Messages will wait and go out once it is connected.
                        </p>
                      )}
                      <Button onClick={sendAutomatically} disabled={busy === "send"} className="bg-emerald-600 hover:bg-emerald-700">
                        {busy === "send" ? <LoaderCircle className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                        Send to {validPhones.map(p => p.raw).join(", ")}
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Turn on SMS or WhatsApp in Messaging to send automatically.</p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Send from this device (one tap)</h3>
                  <p className="text-xs text-muted-foreground">Opens WhatsApp or SMS with the message ready. You only press Send.</p>
                  {validPhones.map(p => (
                    <div key={p.phone} className="flex flex-wrap items-center gap-2">
                      <a href={`tel:+${p.phone}`} className="text-sm w-32 font-medium text-emerald-700 dark:text-emerald-400 underline-offset-2 hover:underline" title="Call">
                        {p.raw}
                      </a>
                      <Button asChild variant="outline" size="sm">
                        <a href={whatsappLink(p.phone!, info.whatsappText)} target="_blank" rel="noreferrer" onClick={() => onShared?.()}>
                          <MessageCircle className="h-4 w-4 mr-1.5 text-emerald-600" />
                          WhatsApp
                        </a>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a href={smsLink(p.phone!, info.smsText)} onClick={() => onShared?.()}>
                          <MessageSquareText className="h-4 w-4 mr-1.5" />
                          SMS
                        </a>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a href={`tel:+${p.phone}`}>
                          <Phone className="h-4 w-4 mr-1.5 text-sky-600" />
                          Call
                        </a>
                      </Button>
                    </div>
                  ))}
                </section>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
