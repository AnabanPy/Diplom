import { invoke } from "@tauri-apps/api/core";

import { uploadStoredReport } from "./api";
import type { ReportType } from "../types/api";

export type ExportFormat = "excel" | "word" | "pdf";

export interface TableExportPayload {
  fileName: string;
  bytes: Uint8Array;
  reportType: ReportType;
  title: string;
}

async function saveBytes(filename: string, bytes: Uint8Array): Promise<string> {
  try {
    const savedPath = await invoke<string | null>("export_file_bytes", {
      filename,
      bytes: Array.from(bytes),
    });
    if (!savedPath) return "Сохранение отменено";
    return `Файл сохранён: ${savedPath}`;
  } catch {
    const blob = new Blob([bytes]);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return "Файл загружен";
  }
}

async function buildExcelBytes(header: string[], rows: string[][]): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Отчёт");
  const buffer = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(buffer);
}

function buildWordBytes(header: string[], rows: string[][]): Uint8Array {
  const escape = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const headHtml = header.map((cell) => `<th>${escape(cell)}</th>`).join("");
  const bodyHtml = rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escape(String(cell ?? ""))}</td>`).join("")}</tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>Отчёт</title></head>
<body>
<table border="1" cellspacing="0" cellpadding="4">
<thead><tr>${headHtml}</tr></thead>
<tbody>${bodyHtml}</tbody>
</table>
</body>
</html>`;

  return new TextEncoder().encode(html);
}

async function buildPdfBytes(header: string[], rows: string[][]): Promise<Uint8Array> {
  const html2pdf = (await import("html2pdf.js")).default;
  const escape = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const container = document.createElement("div");
  container.style.fontFamily = "Arial, sans-serif";
  container.style.fontSize = "11px";
  container.style.color = "#1f2937";
  container.innerHTML = `
    <h2 style="margin:0 0 12px;font-size:16px;">Отчёт EcoDesk</h2>
    <table style="border-collapse:collapse;width:100%;">
      <thead>
        <tr>${header.map((c) => `<th style="border:1px solid #ccc;padding:6px;background:#ebe6f7;">${escape(c)}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr>${row.map((c) => `<td style="border:1px solid #ccc;padding:5px;">${escape(String(c ?? ""))}</td>`).join("")}</tr>`,
          )
          .join("")}
      </tbody>
    </table>`;

  document.body.appendChild(container);
  try {
    const blob = await html2pdf()
      .set({
        margin: [10, 10, 10, 10],
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
      })
      .from(container)
      .outputPdf("blob");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    container.remove();
  }
}

function reportTypeForFormat(format: ExportFormat, batchesReport: boolean): ReportType {
  if (format === "pdf") return batchesReport ? "batches_excel" : "classification_excel";
  return batchesReport ? "batches_excel" : "classification_excel";
}

export async function buildTableExport(
  baseName: string,
  header: string[],
  rows: string[][],
  format: ExportFormat,
  options?: { batchesReport?: boolean; title?: string },
): Promise<TableExportPayload> {
  const stamp = new Date().toISOString().slice(0, 10);
  const safeBase = baseName.replace(/[^\p{L}\p{N}_-]+/gu, "-");
  const batchesReport = options?.batchesReport ?? true;
  const title = options?.title ?? `Отчёт EcoDesk ${stamp}`;

  switch (format) {
    case "excel":
      return {
        fileName: `${safeBase}-${stamp}.xlsx`,
        bytes: await buildExcelBytes(header, rows),
        reportType: reportTypeForFormat(format, batchesReport),
        title,
      };
    case "word":
      return {
        fileName: `${safeBase}-${stamp}.doc`,
        bytes: buildWordBytes(header, rows),
        reportType: reportTypeForFormat(format, batchesReport),
        title,
      };
    case "pdf":
      return {
        fileName: `${safeBase}-${stamp}.pdf`,
        bytes: await buildPdfBytes(header, rows),
        reportType: "operations_pdf",
        title,
      };
  }
}

export async function exportTable(
  baseName: string,
  header: string[],
  rows: string[][],
  format: ExportFormat,
  options?: {
    batchesReport?: boolean;
    title?: string;
    dateFrom?: string;
    dateTo?: string;
    uploadToServer?: boolean;
  },
): Promise<string> {
  const payload = await buildTableExport(baseName, header, rows, format, options);
  const localMessage = await saveBytes(payload.fileName, payload.bytes);

  if (options?.uploadToServer === false) {
    return localMessage;
  }

  try {
    const uploaded = await uploadStoredReport({
      fileName: payload.fileName,
      bytes: payload.bytes,
      reportType: payload.reportType,
      title: payload.title,
      dateFrom: options?.dateFrom,
      dateTo: options?.dateTo,
    });
    if (uploaded) {
      return `${localMessage} · Загружено на сервер (#${uploaded.id})`;
    }
    return localMessage;
  } catch (error) {
    const note = error instanceof Error ? error.message : "Ошибка загрузки на сервер";
    return `${localMessage} · ${note}`;
  }
}
