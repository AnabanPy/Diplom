import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

import { downloadBatchDocument, uploadBatchDocument } from "./api";
import type { BatchMeta } from "../types/api";
import { buildReceptionActBytes, receptionActFilename } from "./receptionAct";
import type { BatchDto } from "../types/api";
import { saveBatchMeta } from "./batchMetaStore";

export type BatchDocumentKind = "confirming" | "reception_act";

export async function pickConfirmingDocument(): Promise<string | null> {
  const picked = await open({
    multiple: false,
    title: "Подтверждающий документ",
    filters: [
      {
        name: "Документы",
        extensions: ["pdf", "doc", "docx", "jpg", "jpeg", "png"],
      },
    ],
  });
  if (!picked) return null;
  return typeof picked === "string" ? picked : picked[0] ?? null;
}

export async function storeConfirmingCopy(
  sourcePath: string,
  batchCode: string,
): Promise<string> {
  return invoke<string>("store_batch_document", {
    sourcePath,
    batchCode,
    docKind: "confirming",
  });
}

export async function saveReceptionActFile(
  batch: BatchDto,
  meta: BatchMeta,
): Promise<string> {
  const bytes = buildReceptionActBytes(batch, meta);
  const path = await invoke<string>("save_document_bytes", {
    filename: receptionActFilename(batch.code ?? meta.batchCode),
    bytes: Array.from(bytes),
    subfolder: "acts",
  });
  return path;
}

export async function openDocument(path: string): Promise<void> {
  await invoke("open_document", { path });
}

export async function downloadServerDocument(
  batchId: number,
  docId: number,
  fileName?: string,
): Promise<string> {
  const path = await downloadBatchDocument(batchId, docId, fileName);
  return path;
}

export function documentTypeLabel(documentType?: string): string {
  if (documentType === "reception_act") return "Акт приёмки-передачи";
  if (documentType === "confirming") return "Подтверждающий документ";
  return "Документ";
}

export async function tryUploadBatchDocument(
  batchId: number,
  filePath: string,
  documentType: BatchDocumentKind,
): Promise<boolean> {
  try {
    await uploadBatchDocument(batchId, filePath, documentType);
    return true;
  } catch {
    return false;
  }
}

export async function generateReceptionAct(
  batch: BatchDto,
  meta: BatchMeta,
  options?: { upload?: boolean },
): Promise<string> {
  const path = await saveReceptionActFile(batch, meta);
  const updated: BatchMeta = {
    ...meta,
    actDocumentPath: path,
    updatedAt: new Date().toISOString(),
  };
  saveBatchMeta(updated);

  if (options?.upload !== false) {
    await tryUploadBatchDocument(batch.id, path, "reception_act");
  }

  return path;
}

export function documentBasename(path?: string | null): string {
  if (!path) return "";
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] ?? path;
}
