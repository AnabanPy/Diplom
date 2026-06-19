import { useState } from "react";
import { FileText, Paperclip } from "lucide-react";

import { Button } from "./ui/button";
import {
  documentBasename,
  documentTypeLabel,
  downloadServerDocument,
  generateReceptionAct,
  openDocument,
  pickConfirmingDocument,
  storeConfirmingCopy,
  tryUploadBatchDocument,
} from "../lib/batchDocuments";
import { loadBatchMeta, saveBatchMeta } from "../lib/batchMetaStore";
import type { BatchDto } from "../types/api";

interface BatchDocumentsPanelProps {
  batch: BatchDto;
  canAttachConfirming?: boolean;
}

export function BatchDocumentsPanel({ batch, canAttachConfirming }: BatchDocumentsPanelProps) {
  const [meta, setMeta] = useState(() => loadBatchMeta(batch.id));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const composition =
    batch.composition?.trim() || meta?.composition?.trim() || "";
  const serverDocs = batch.documents ?? [];
  const hasAct = Boolean(meta?.actDocumentPath);
  const hasConfirming = Boolean(meta?.confirmingDocumentPath);

  async function handleDownloadServer(docId: number, fileName?: string) {
    setBusy(true);
    setNote("");
    try {
      const path = await downloadServerDocument(batch.id, docId, fileName);
      await openDocument(path);
      setNote(`Скачано с сервера: ${documentBasename(path)}`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Не удалось скачать документ");
    } finally {
      setBusy(false);
    }
  }

  async function refreshMeta() {
    setMeta(loadBatchMeta(batch.id));
  }

  async function handleGenerateAct() {
    setBusy(true);
    setNote("");
    try {
      const baseMeta = {
        batchId: batch.id,
        batchCode: batch.code ?? "",
        composition,
        confirmingDocumentPath: meta?.confirmingDocumentPath,
        actDocumentPath: meta?.actDocumentPath,
        updatedAt: new Date().toISOString(),
      };
      const path = await generateReceptionAct(batch, baseMeta);
      await refreshMeta();
      setNote(`Акт сохранён: ${documentBasename(path)}`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Не удалось сформировать акт");
    } finally {
      setBusy(false);
    }
  }

  async function handleAttachConfirming() {
    const source = await pickConfirmingDocument();
    if (!source) return;
    setBusy(true);
    setNote("");
    try {
      const path = await storeConfirmingCopy(source, batch.code ?? String(batch.id));
      const next = {
        batchId: batch.id,
        batchCode: batch.code ?? "",
        composition,
        confirmingDocumentPath: path,
        actDocumentPath: meta?.actDocumentPath,
        updatedAt: new Date().toISOString(),
      };
      saveBatchMeta(next);
      setMeta(next);
      const uploaded = await tryUploadBatchDocument(batch.id, path, "confirming");
      setNote(
        uploaded
          ? `Документ прикреплён и отправлен на сервер: ${documentBasename(path)}`
          : `Документ сохранён локально: ${documentBasename(path)}`,
      );
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Не удалось прикрепить документ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="surface-panel space-y-2 rounded-xl border border-ref-card-border px-3 py-3">
      <p className="flex items-center gap-2 font-semibold text-ref-heading">
        <FileText className="h-4 w-4" />
        Документы
      </p>

      {!hasAct && !hasConfirming && serverDocs.length === 0 && (
        <p className="text-sm text-ref-muted">Приемо-сдаточный акт и подтверждающие документы не прикреплены</p>
      )}

      {serverDocs.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm text-ref-muted">На сервере:</p>
          {serverDocs.map((doc) => (
            <p key={doc.id} className="text-sm">
              {documentTypeLabel(doc.document_type)}:{" "}
              <button
                type="button"
                className="text-ref-accent underline-offset-2 hover:underline"
                disabled={busy}
                onClick={() => void handleDownloadServer(doc.id, doc.file_name)}
              >
                {doc.file_name ?? `Документ #${doc.id}`}
              </button>
            </p>
          ))}
        </div>
      )}

      {(hasAct || hasConfirming) && serverDocs.length > 0 && (
        <p className="text-sm text-ref-muted">Локальные копии на этом ПК:</p>
      )}

      {hasAct && (
        <p className="text-sm">
          Акт:{" "}
          <button
            type="button"
            className="text-ref-accent underline-offset-2 hover:underline"
            onClick={() => void openDocument(meta!.actDocumentPath!)}
          >
            {documentBasename(meta?.actDocumentPath)}
          </button>
        </p>
      )}

      {hasConfirming && (
        <p className="text-sm">
          Подтверждение:{" "}
          <button
            type="button"
            className="text-ref-accent underline-offset-2 hover:underline"
            onClick={() => void openDocument(meta!.confirmingDocumentPath!)}
          >
            {documentBasename(meta?.confirmingDocumentPath)}
          </button>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleGenerateAct()}>
          {hasAct ? "Пересформировать акт" : "Сформировать акт приёмки-передачи"}
        </Button>
        {canAttachConfirming && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void handleAttachConfirming()}>
            <Paperclip className="mr-1 h-4 w-4" />
            Прикрепить подтверждение
          </Button>
        )}
      </div>

      {note && <p className="text-sm text-ref-muted">{note}</p>}
    </div>
  );
}
