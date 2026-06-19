import type { BatchMeta } from "../types/api";

const META_PREFIX = "ecodesk:batch-meta:";

export function loadBatchMeta(batchId: number): BatchMeta | null {
  try {
    const raw = localStorage.getItem(`${META_PREFIX}${batchId}`);
    if (!raw) return null;
    return JSON.parse(raw) as BatchMeta;
  } catch {
    return null;
  }
}

export function saveBatchMeta(meta: BatchMeta): void {
  localStorage.setItem(`${META_PREFIX}${meta.batchId}`, JSON.stringify(meta));
}

export function loadComposition(batchId: number, serverComposition?: string | null): string {
  const fromServer = serverComposition?.trim();
  if (fromServer) return fromServer;
  return loadBatchMeta(batchId)?.composition?.trim() ?? "";
}

export function mergeBatchMeta(
  batchId: number,
  batchCode: string,
  serverComposition?: string | null,
): BatchMeta | null {
  const existing = loadBatchMeta(batchId);
  const composition = serverComposition?.trim() || existing?.composition;
  if (!existing && !composition) return null;
  return {
    batchId,
    batchCode: existing?.batchCode ?? batchCode,
    composition,
    confirmingDocumentPath: existing?.confirmingDocumentPath,
    actDocumentPath: existing?.actDocumentPath,
    updatedAt: existing?.updatedAt ?? new Date().toISOString(),
  };
}
