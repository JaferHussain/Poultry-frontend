// Share one invoice (sale/purchase) or the welcome message of a new customer/vendor with the numbers on their profile:
// one tap opens WhatsApp or SMS on this device with the message ready, or it is sent automatically when SMS/WhatsApp
// is on in Messaging. Open it from anywhere with openMessageComposer(kind, id); <MessageComposerHost /> is in the layout.
import { ChevronDown, Copy, Download, LoaderCircle, MessageCircle, MessageSquareText, Phone, Send, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  buildLedgerPdf,
  canSharePdfFiles,
  ledgerFileName,
  rupees,
  sharePdfFile,
  smsLink,
  whatsappLink,
  type PublicLedger
} from "@/lib/messaging";

export type ComposeKind = "sale" | "purchase" | "welcome-customer" | "welcome-vendor" | "welcome-employee" | "daily";

const EVENT = "open-message-composer";

export function openMessageComposer(kind: ComposeKind, id: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { kind, id } }));
}

type Composed = {
  kind: ComposeKind;
  title: string;
  partyType: "CUSTOMER" | "VENDOR" | "EMPLOYEE";
  partyName: string;
  url: string | null;
  balance: { label: string; amount: number } | null;
  whatsappText: string;
  smsText: string;
  phones: { raw: string; phone: string | null }[];
  testMode: boolean;
  testPhone: string | null;
  autoSent: boolean;
  channels: { sms: boolean; whatsapp: boolean; whatsappStatus: string | null };
};

async function readJson(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
  return data;
}

export function MessageComposerHost() {
  const [target, setTarget] = useState<{ kind: ComposeKind; id: string } | null>(null);
  const [info, setInfo] = useState<Composed | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const canShareFiles = useMemo(() => canSharePdfFiles(), []);

  useEffect(() => {
    const open = (e: Event) => setTarget((e as CustomEvent).detail);
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, []);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setInfo(null);
    fetch(`/api/messaging/compose/${target.kind}/${encodeURIComponent(target.id)}`, { credentials: "include" })
      .then(readJson)
      .then((data: Composed) => {
        if (cancelled) return;
        setInfo(data);
        setText(data.whatsappText);
        setEditing(false);
      })
      .catch(e => {
        if (cancelled) return;
        toast.error(e.message === "Not found" ? "Nothing to share: this record was not found (or it has been archived)." : e.message);
        setTarget(null);
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  const close = () => {
    setTarget(null);
    setInfo(null);
  };
  const phones = info?.phones.filter(p => p.phone) ?? [];
  const party = info?.partyType === "VENDOR" ? "vendor" : info?.partyType === "EMPLOYEE" ? "employee" : "customer";
  const channels = info ? [...(info.channels.whatsapp ? ["WHATSAPP"] : []), ...(info.channels.sms ? ["SMS"] : [])] : [];
  // The SMS is the short version; when the long text was edited, the edited text is used for SMS too.
  const smsText = info && text !== info.whatsappText ? text.replace(/\*/g, "") : (info?.smsText ?? "");

  const copy = async () => {
    await navigator.clipboard.writeText(text.replace(/\*/g, ""));
    toast.success("Message copied");
  };

  /** The ledger the customer/vendor sees from their link, for the PDF. */
  const loadLedger = async (): Promise<PublicLedger> => {
    const token = info?.url?.split("/l/")[1];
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

  const download = () =>
    run("pdf", async () => {
      const ledger = await loadLedger();
      buildLedgerPdf(ledger).save(ledgerFileName(ledger));
    });

  const sharePdf = () =>
    run("share", async () => {
      const ledger = await loadLedger();
      const shared = await sharePdfFile(buildLedgerPdf(ledger), ledgerFileName(ledger), text.replace(/\*/g, ""));
      if (!shared) buildLedgerPdf(ledger).save(ledgerFileName(ledger));
    });

  const copyLink = async () => {
    if (!info?.url) return;
    await navigator.clipboard.writeText(info.url);
    toast.success("Link copied");
  };

  const sendAutomatically = async () => {
    if (!target || !info) return;
    setSending(true);
    try {
      const result = await readJson(
        await fetch(`/api/messaging/compose/${target.kind}/${encodeURIComponent(target.id)}/send`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ channels, whatsappText: text, smsText })
        })
      );
      toast.success(`${result.count} message${result.count === 1 ? "" : "s"} queued. You can follow them in Messaging.`);
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const title = !info
    ? "Share"
    : info.kind.startsWith("welcome")
      ? "Send welcome message"
      : info.kind === "daily"
        ? "Share today's statement"
        : `Share ${info.title.toLowerCase()}`;
  const hasLedger = info?.partyType !== "EMPLOYEE";

  return (
    <Dialog open={!!target} onOpenChange={open => !open && close()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{info?.partyName ?? "Loading…"}</DialogDescription>
        </DialogHeader>
        {!info ? (
          <div className="flex justify-center py-8">
            <LoaderCircle className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        ) : (
          <div className="space-y-5">
            {info.testMode && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                <b>Test mode.</b>{" "}
                {info.testPhone
                  ? `All messages go to the test number +${info.testPhone}, not to this ${party}.`
                  : "Nothing is sent to anyone. Set MESSAGING_TEST_PHONE in the API .env to receive test messages."}
              </div>
            )}
            {info.autoSent && (
              <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                This welcome message is sent automatically. Use the buttons below only to send it again.
              </p>
            )}

            {info.balance && (
              <div className="rounded-lg bg-muted/60 p-3 text-sm flex justify-between">
                <span className="text-muted-foreground">{info.balance.amount === 0 ? "Balance" : info.balance.label}</span>
                <span className="font-semibold">{info.balance.amount === 0 ? "Settled" : rupees(info.balance.amount)}</span>
              </div>
            )}

            {hasLedger && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Private ledger link</h3>
                {info.url ? (
                  <div className="flex gap-2">
                    <input readOnly value={info.url} className="flex-1 min-w-0 rounded-md border bg-background px-3 text-sm h-10" />
                    <Button variant="outline" size="icon" className="h-10 w-10" onClick={copyLink} title="Copy link">
                      <Copy className="h-4 w-4" />
                    </Button>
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
            )}

            <section className="space-y-2">
              <button
                type="button"
                onClick={() => setEditing(v => !v)}
                className="flex w-full items-center justify-between text-sm font-semibold"
              >
                Message
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                  {editing ? "Hide" : "View / edit"}
                  <ChevronDown className={`h-4 w-4 transition-transform ${editing ? "rotate-180" : ""}`} />
                </span>
              </button>
              {editing ? (
                <>
                  <Textarea dir="auto" value={text} onChange={e => setText(e.target.value)} rows={10} className="text-sm [unicode-bidi:plaintext]" />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">You can change the text before sending.</p>
                    <Button variant="ghost" size="sm" onClick={copy}>
                      <Copy className="h-4 w-4 mr-1.5" />
                      Copy
                    </Button>
                  </div>
                </>
              ) : (
                <p dir="auto" className="line-clamp-2 rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground whitespace-pre-line [unicode-bidi:plaintext]">
                  {text.replace(/\*/g, "")}
                </p>
              )}
            </section>

            {phones.length === 0 ? (
              <p className="text-sm text-amber-600">
                No valid mobile number on this {party}. Add one (e.g. 0300-1234567) on their profile to send messages.
              </p>
            ) : (
              <>
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">Send automatically</h3>
                  {channels.length > 0 ? (
                    <>
                      {info.channels.whatsapp && info.channels.whatsappStatus !== "connected" && (
                        <p className="text-xs text-amber-600">WhatsApp is not linked right now. Messages will wait and go out once it is connected.</p>
                      )}
                      <Button onClick={sendAutomatically} disabled={sending} className="bg-emerald-600 hover:bg-emerald-700">
                        {sending ? <LoaderCircle className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                        Send to {phones.map(p => p.raw).join(", ")}
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Turn on SMS or WhatsApp in Messaging to send automatically.</p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Send from this device (one tap)</h3>
                  <p className="text-xs text-muted-foreground">Opens WhatsApp or SMS with the message ready. You only press Send.</p>
                  {phones.map(p => (
                    <div key={p.raw} className="flex flex-wrap items-center gap-2">
                      <a href={`tel:+${p.phone}`} className="text-sm w-32 font-medium text-emerald-700 dark:text-emerald-400 underline-offset-2 hover:underline" title="Call">
                        {p.raw}
                      </a>
                      <Button asChild variant="outline" size="sm">
                        <a href={whatsappLink(p.phone!, text)} target="_blank" rel="noreferrer">
                          <MessageCircle className="h-4 w-4 mr-1.5 text-emerald-600" />
                          WhatsApp
                        </a>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a href={smsLink(p.phone!, smsText)}>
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
