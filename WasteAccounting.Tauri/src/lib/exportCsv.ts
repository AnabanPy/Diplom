import { invoke } from "@tauri-apps/api/core";

function buildCsvContent(header: string[], rows: string[][]): string {
  const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((row) => row.map(escape).join(";"));
  return `\uFEFF${[header.map(escape).join(";"), ...lines].join("\n")}`;
}

function downloadInBrowser(filename: string, content: string): string {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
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

export async function exportCsvFile(
  filename: string,
  header: string[],
  rows: string[][],
): Promise<string> {
  const content = buildCsvContent(header, rows);
  try {
    const savedPath = await invoke<string | null>("export_csv_file", { filename, content });
    if (!savedPath) return "Сохранение отменено";
    return `Файл сохранён: ${savedPath}`;
  } catch {
    return downloadInBrowser(filename, content);
  }
}
