// Excel (.xlsx) and PDF exports of report tables.
import { format } from "date-fns";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

type Row = Record<string, unknown>;
type Cell = string | number | boolean | null | undefined;

export type ExportColumn<T = Row> = {
  header: string;
  accessor: keyof T | ((row: T) => unknown);
  format?: (value: any) => Cell;
};

export type ExportSection<T = Row> = {
  title: string;
  subtitle?: string;
  columns: ExportColumn<T>[];
  data: T[];
  foot?: Cell[][];
};

type PdfWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

function cellValue<T>(row: T, column: ExportColumn<T>) {
  let value = typeof column.accessor === "function" ? column.accessor(row) : (row as Row)[column.accessor as string];
  if (column.format && value != null) {
    value = column.format(value);
  }
  return (value ?? "") as Cell;
}

const today = () => format(new Date(), "yyyy-MM-dd");

export function exportToExcel<T>(data: T[], columns: ExportColumn<T>[], filename: string, extraRows?: Cell[][]) {
  const header = columns.map(column => column.header);
  const rows = data.map(row => columns.map(column => cellValue(row, column)));
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows, ...(extraRows || [])]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
  XLSX.writeFile(workbook, filename + "-" + today() + ".xlsx");
}

/** Several tables one below the other in one sheet, each with a title row (and optional subtitle and totals). */
export function exportSectionsToExcel(sections: ExportSection<any>[], filename: string, headerLines: string[] = []) {
  const rows: Cell[][] = [];
  if (headerLines.length > 0) {
    headerLines.forEach(line => rows.push([line]));
    rows.push([]);
  }
  sections.forEach((section, index) => {
    if (index > 0) {
      rows.push([]);
    }
    rows.push([section.title]);
    if (section.subtitle) {
      rows.push([section.subtitle]);
    }
    rows.push(section.columns.map(column => column.header));
    section.data.forEach(row => {
      rows.push(section.columns.map(column => cellValue(row, column)));
    });
    if (section.foot?.length) {
      rows.push(...section.foot);
    }
  });
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
  XLSX.writeFile(workbook, filename + "-" + today() + ".xlsx");
}

/** Title block: company name, report title and either the given lines or a "Generated:" timestamp. Returns the next Y. */
function drawTitle(pdf: jsPDF, companyName: string, title: string, headerLines: string[]) {
  const centerX = pdf.internal.pageSize.width / 2;
  pdf.setFontSize(18);
  pdf.text(companyName, centerX, 15, { align: "center" });
  pdf.setFontSize(12);
  pdf.text(title, centerX, 22, { align: "center" });
  let y = 28;
  if (headerLines.length > 0) {
    pdf.setFontSize(10);
    headerLines.forEach(line => {
      pdf.text(line, centerX, y, { align: "center" });
      y += 5;
    });
    y += 2;
  } else {
    pdf.setFontSize(10);
    pdf.text("Generated: " + format(new Date(), "PPpp"), centerX, y, { align: "center" });
    y += 7;
  }
  return y;
}

function drawPageNumber(pdf: jsPDF) {
  const page = pdf.getNumberOfPages();
  pdf.setFontSize(8);
  pdf.text("Page " + page, pdf.internal.pageSize.width / 2, pdf.internal.pageSize.height - 10, { align: "center" });
}

export function exportToPDF<T>(
  data: T[],
  columns: ExportColumn<T>[],
  title: string,
  filename: string,
  companyName = "Poultry ERP",
  orientation: "landscape" | "portrait" = "landscape",
  headerLines: string[] = [],
  foot: Cell[][] = []
) {
  const pdf = new jsPDF({ orientation });
  const startY = drawTitle(pdf, companyName, title, headerLines);
  const head = [columns.map(column => column.header)];
  const body = data.map(row =>
    columns.map(column => {
      let value = typeof column.accessor === "function" ? column.accessor(row) : (row as Row)[column.accessor as string];
      if (column.format && value != null) {
        value = column.format(value);
      }
      return (value ?? "-") as Cell;
    })
  );
  autoTable(pdf, {
    startY,
    head,
    body: body as any,
    foot: foot as any,
    theme: "grid",
    headStyles: { fillColor: [16, 185, 129] },
    styles: { fontSize: 8 },
    didDrawPage: () => drawPageNumber(pdf)
  });
  pdf.save(filename + "-" + today() + ".pdf");
}

export function exportSectionsToPDF(
  sections: ExportSection<any>[],
  title: string,
  filename: string,
  companyName = "Poultry ERP",
  orientation: "landscape" | "portrait" = "landscape",
  headerLines: string[] = []
) {
  const pdf = new jsPDF({ orientation }) as PdfWithTable;
  let y = drawTitle(pdf, companyName, title, headerLines);
  sections.forEach((section, index) => {
    const previousEnd = pdf.lastAutoTable?.finalY;
    if (index > 0 && previousEnd) {
      y = previousEnd + 10;
    }
    pdf.setFontSize(11);
    pdf.text(section.title, 14, y);
    y += 5;
    if (section.subtitle) {
      pdf.setFontSize(9);
      const lines = pdf.splitTextToSize(section.subtitle, pdf.internal.pageSize.width - 28);
      pdf.text(lines, 14, y);
      y += lines.length * 4 + 1;
    }
    autoTable(pdf, {
      startY: y,
      head: [section.columns.map(column => column.header)],
      body: section.data.map(row =>
        section.columns.map(column => {
          const value = cellValue(row, column);
          return value === "" ? "-" : value;
        })
      ) as any,
      foot: (section.foot || []).map(row => row.map(cell => (cell == null || cell === "" ? "" : String(cell)))),
      theme: "grid",
      headStyles: { fillColor: [16, 185, 129] },
      styles: { fontSize: 8 },
      didDrawPage: () => drawPageNumber(pdf)
    });
    y = (pdf.lastAutoTable?.finalY || y) + 6;
  });
  pdf.save(filename + "-" + today() + ".pdf");
}
