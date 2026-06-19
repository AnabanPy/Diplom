import type { BatchDto, BatchMeta } from "../types/api";
import { hazardToLongText, statusToRu, unitToDisplay } from "./statusTranslations";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  if (value.length >= 16) return value.slice(0, 16).replace("T", " ");
  if (value.length >= 10) return value.slice(0, 10);
  return value;
}

function confirmingFileName(meta?: BatchMeta | null): string | null {
  if (!meta?.confirmingDocumentPath) return null;
  const parts = meta.confirmingDocumentPath.split(/[/\\]/);
  return parts[parts.length - 1] || null;
}

export function buildReceptionActHtml(batch: BatchDto, meta?: BatchMeta | null): string {
  const now = new Date();
  const composedAt = `${now.toLocaleDateString("ru-RU")} ${now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}`;
  const composition = meta?.composition?.trim() || batch.composition?.trim() || "";
  const confirming = confirmingFileName(meta);

  const lines = [
    `<h1 style="text-align:center;font-size:18px;">АКТ ПРИЁМА-ПЕРЕДАЧИ ОТХОДОВ №${escapeHtml(batch.code ?? "—")}</h1>`,
    `<p>Дата составления: ${escapeHtml(composedAt)}</p>`,
    `<p><strong>1. Сведения о партии отходов</strong></p>`,
    `<p>Код партии: ${escapeHtml(batch.code ?? "—")}</p>`,
    `<p>Наименование отхода: ${escapeHtml(batch.name ?? "—")}</p>`,
    `<p>Код ФККО: ${escapeHtml(batch.fkko_code ?? "—")}</p>`,
    `<p>Класс опасности: ${escapeHtml(hazardToLongText(batch.hazard_class))}</p>`,
    `<p>Объём: ${(batch.volume_tons ?? 0).toFixed(3)} т</p>`,
  ];

  if (batch.volume != null && batch.volume > 0 && batch.volume_unit) {
    lines.push(
      `<p>Объём (как введено): ${batch.volume} ${escapeHtml(unitToDisplay(batch.volume_unit))}</p>`,
    );
  }

  lines.push(
    `<p>Дата поступления: ${escapeHtml(formatDate(batch.received_at))}</p>`,
    `<p>Цех-источник: ${escapeHtml(batch.source_department ?? "—")}</p>`,
  );

  if (composition) {
    lines.push(`<p>Состав отходов: ${escapeHtml(composition)}</p>`);
  }
  if (confirming) {
    lines.push(`<p>Подтверждающий документ: ${escapeHtml(confirming)}</p>`);
  }

  lines.push(
    `<p>Статус: ${escapeHtml(statusToRu(batch.status))}</p>`,
    `<p><strong>2. Передача на склад</strong></p>`,
    `<p>От оператора склада: ___________________&nbsp;&nbsp;&nbsp;Подпись: _____________</p>`,
    `<p>От представителя цеха-источника: ___________________&nbsp;&nbsp;&nbsp;Подпись: _____________</p>`,
  );

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>Акт ${escapeHtml(batch.code ?? "")}</title></head>
<body style="font-family: Times New Roman, serif; font-size: 12pt; line-height: 1.4;">
${lines.join("\n")}
</body>
</html>`;
}

export function buildReceptionActBytes(batch: BatchDto, meta?: BatchMeta | null): Uint8Array {
  return new TextEncoder().encode(buildReceptionActHtml(batch, meta));
}

export function receptionActFilename(batchCode: string): string {
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
  const safe = batchCode.replace(/[^\p{L}\p{N}_-]+/gu, "_") || "batch";
  return `Акт_${safe}_${stamp}.doc`;
}
