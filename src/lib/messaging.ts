// Customer/vendor messaging helpers: one-tap WhatsApp/SMS links and the shared ledger PDF.
import { format } from "date-fns";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export type PublicLedgerEntry = {
  id: string;
  date: string;
  description: string;
  number: string | null;
  weightKg: number | null;
  ratePerKg: number | null;
  bill: number;
  paid: number;
  balance: number;
};

export type PublicLedger = {
  company: { name: string; address?: string | null; phone?: string | null; email?: string | null };
  party: { type: "CUSTOMER" | "VENDOR"; name: string };
  mode: string;
  modeLabel: string;
  showMode: boolean;
  fromDate: string | null;
  toDate: string | null;
  openingBalance: number;
  closingBalance: number;
  totals: { bill: number; paid: number; weightKg: number };
  entries: PublicLedgerEntry[];
  truncated: boolean;
  currentBalance: { label: string; amount: number };
  generatedAt: string;
};

/** Opens WhatsApp (app or web) with the text ready; the user only taps Send. phone = international digits. */
export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/** Opens the phone's SMS app with the text ready (works on Android and iPhone). */
export function smsLink(phone: string, text: string) {
  const separator = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "&" : "?";
  return `sms:+${phone.replace(/\D/g, "")}${separator}body=${encodeURIComponent(text)}`;
}

export function rupees(value: number) {
  return "Rs " + new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(value);
}

/** The balance from the party's side, e.g. "Rs 42,725 due" / "Rs 20,000 advance". */
export function balanceText(ledger: Pick<PublicLedger, "party">, balance: number) {
  if (Math.abs(balance) < 0.005) return "Settled";
  const customer = ledger.party.type === "CUSTOMER";
  if (balance > 0) return `${rupees(balance)} ${customer ? "due" : "payable to you"}`;
  return `${rupees(-balance)} advance`;
}

export function ledgerFileName(ledger: Pick<PublicLedger, "party">) {
  const name = ledger.party.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "ledger";
  return `${name}-ledger-${format(new Date(), "yyyy-MM-dd")}.pdf`;
}

function periodText(ledger: PublicLedger) {
  const day = (value: string) => format(new Date(value + "T12:00:00"), "dd MMM yyyy");
  if (ledger.fromDate && ledger.toDate) return `${day(ledger.fromDate)} to ${day(ledger.toDate)}`;
  if (ledger.fromDate) return `From ${day(ledger.fromDate)}`;
  if (ledger.toDate) return `Up to ${day(ledger.toDate)}`;
  return "All transactions";
}

/** The ledger statement as a PDF (portrait A4), the same for the customer's page and the app's share button. */
export function buildLedgerPdf(ledger: PublicLedger) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" }) as jsPDF & { lastAutoTable?: { finalY: number } };
  const width = pdf.internal.pageSize.width;
  const customer = ledger.party.type === "CUSTOMER";

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.text(ledger.company.name, width / 2, 16, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  const contact = [ledger.company.address, ledger.company.phone, ledger.company.email].filter(Boolean).join("  |  ");
  if (contact) pdf.text(contact, width / 2, 21, { align: "center" });
  pdf.setFontSize(12);
  pdf.setFont("helvetica", "bold");
  pdf.text("Account Statement", width / 2, 29, { align: "center" });

  pdf.setFontSize(10);
  pdf.setFont("helvetica", "normal");
  pdf.text(`${customer ? "Customer" : "Vendor"}: ${ledger.party.name}`, 14, 38);
  pdf.text(`Period: ${periodText(ledger)}`, 14, 43);
  if (ledger.showMode) pdf.text(`Business: ${ledger.modeLabel}`, 14, 48);
  pdf.text(`Printed: ${format(new Date(), "dd MMM yyyy, hh:mm a")}`, width - 14, 38, { align: "right" });
  pdf.setFont("helvetica", "bold");
  pdf.text(`${ledger.currentBalance.amount === 0 ? "Balance: Settled" : `${ledger.currentBalance.label}: ${rupees(ledger.currentBalance.amount)}`}`, width - 14, 43, { align: "right" });
  pdf.setFont("helvetica", "normal");

  const body: (string | number)[][] = [];
  if (ledger.fromDate) body.push(["", "Opening balance", "", "", "", "", "", balanceText(ledger, ledger.openingBalance)]);
  for (const e of ledger.entries) {
    body.push([
      format(new Date(e.date + "T12:00:00"), "dd MMM yy"),
      e.description,
      e.number ?? "",
      e.weightKg != null ? e.weightKg.toLocaleString("en-PK", { maximumFractionDigits: 3 }) : "",
      e.ratePerKg != null ? e.ratePerKg.toLocaleString("en-PK", { maximumFractionDigits: 2 }) : "",
      e.bill ? e.bill.toLocaleString("en-PK", { maximumFractionDigits: 2 }) : "",
      e.paid ? e.paid.toLocaleString("en-PK", { maximumFractionDigits: 2 }) : "",
      balanceText(ledger, e.balance)
    ]);
  }
  autoTable(pdf, {
    startY: ledger.showMode ? 53 : 49,
    head: [["Date", "Details", "Ref", "Weight (kg)", "Rate", "Bill", customer ? "Paid" : "Paid to you", "Balance"]],
    body,
    foot: [[
      "",
      "Total",
      "",
      ledger.totals.weightKg ? ledger.totals.weightKg.toLocaleString("en-PK", { maximumFractionDigits: 3 }) : "",
      "",
      ledger.totals.bill.toLocaleString("en-PK", { maximumFractionDigits: 2 }),
      ledger.totals.paid.toLocaleString("en-PK", { maximumFractionDigits: 2 }),
      balanceText(ledger, ledger.closingBalance)
    ]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 1.6 },
    headStyles: { fillColor: [16, 185, 129] },
    footStyles: { fillColor: [236, 253, 245], textColor: [6, 78, 59], fontStyle: "bold" },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" } },
    didDrawPage: () => {
      pdf.setFontSize(8);
      pdf.text(`Page ${pdf.getNumberOfPages()}`, width / 2, pdf.internal.pageSize.height - 8, { align: "center" });
    }
  });
  if (ledger.truncated) {
    pdf.setFontSize(8);
    pdf.text("Only the first 3,000 entries are shown. Choose a shorter period for the rest.", 14, (pdf.lastAutoTable?.finalY ?? 60) + 6);
  }
  return pdf;
}

/** Base64 of the PDF (without the data: prefix), for sending through the API. */
export function pdfToBase64(pdf: jsPDF) {
  return pdf.output("datauristring").split(",")[1];
}

/** Shares the PDF through the phone's share sheet (WhatsApp, etc.) where the browser supports files. */
export async function sharePdfFile(pdf: jsPDF, fileName: string, text: string) {
  const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text, title: fileName });
    return true;
  }
  return false;
}

export function canSharePdfFiles() {
  try {
    const probe = new File(["x"], "x.pdf", { type: "application/pdf" });
    return !!navigator.canShare?.({ files: [probe] });
  } catch {
    return false;
  }
}
