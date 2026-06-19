import { useMemo, useState } from "react";

import { ExportFormatDialog } from "../components/ExportFormatDialog";
import { FilterResetButton } from "../components/FilterResetButton";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { getBatches, getClassificationHistory } from "../lib/api";
import { exportTable, type ExportFormat } from "../lib/exportReport";
import { hazardToRoman, operationTypeToRu } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";

interface ClassHistoryPageProps {
  refreshToken: number;
  isActive?: boolean;
}

interface JournalRow {
  batchCode: string;
  batchName: string;
  operationAt: string;
  operationType: string;
  notes: string;
  userName: string;
  oldClass: string;
  newClass: string;
}

const RELEVANT_STATUSES = new Set(["classified", "processing", "completed", "confirmed"]);

async function mapInChunks<T, R>(
  items: T[],
  mapper: (item: T) => Promise<R>,
  chunkSize = 16,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(chunk.map(mapper));
    results.push(...chunkResults);
  }
  return results;
}

async function loadJournal(): Promise<JournalRow[]> {
  const batches = await getBatches();
  const relevant = batches.filter((batch) => RELEVANT_STATUSES.has(batch.status ?? ""));

  const chunks = await mapInChunks(relevant, async (batch) => {
    try {
      const history = await getClassificationHistory(batch.id);
      return history.map((h) => ({
        batchCode: batch.code ?? "",
        batchName: batch.name ?? "",
        operationAt: h.operation_at ?? "",
        operationType: operationTypeToRu(h.operation_type),
        notes: h.notes ?? "",
        userName: h.user_name ?? "",
        oldClass: hazardToRoman(h.old_hazard_class),
        newClass: hazardToRoman(h.new_hazard_class),
      }));
    } catch {
      return [];
    }
  });

  return chunks.flat().sort((a, b) => b.operationAt.localeCompare(a.operationAt));
}

export function ClassHistoryPage({ refreshToken, isActive = true }: ClassHistoryPageProps) {
  const [search, setSearch] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const { data: rows = [], loading, refreshing } = useRefreshableData(loadJournal, [refreshToken], {
    enabled: isActive,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.batchCode.toLowerCase().includes(q) ||
        r.batchName.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.userName.toLowerCase().includes(q),
    );
  }, [rows, search]);

  async function handleExportFormat(format: ExportFormat) {
    setExportMessage("");
    const header = ["Партия", "Название", "Дата", "Тип", "Было", "Стало", "Примечание", "Пользователь"];
    const data = filtered.map((r) => [
      r.batchCode,
      r.batchName,
      r.operationAt,
      r.operationType,
      r.oldClass,
      r.newClass,
      r.notes,
      r.userName,
    ]);
    const message = await exportTable("ecodesk-zhurnal", header, data, format, {
      batchesReport: false,
      title: `Журнал классификации ${new Date().toISOString().slice(0, 10)}`,
      uploadToServer: true,
    });
    setExportMessage(message);
  }

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  return (
    <>
    <Card className={`flex h-full min-h-0 flex-col ${refreshing ? "opacity-95 transition-opacity" : ""}`}>
      <CardHeader className="shrink-0 flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle>Журнал классификации ({filtered.length})</CardTitle>
        <div className="flex flex-col items-end gap-1">
          <Button variant="secondary" size="sm" onClick={() => setExportDialogOpen(true)}>
            Экспорт
          </Button>
          {exportMessage && <p className="text-sm text-ref-muted">{exportMessage}</p>}
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 flex-wrap gap-2">
          <input
            className="input-ref min-w-[200px] flex-1 max-w-md"
            placeholder="Поиск по партии, названию, примечанию..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <FilterResetButton onClick={() => setSearch("")} />
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-ref-card-border">
          <table className="table-ref">
            <thead>
              <tr>
                <th>Партия</th>
                <th>Дата</th>
                <th>Тип</th>
                <th>Было → Стало</th>
                <th>Примечание</th>
                <th>Пользователь</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, index) => (
                <tr key={`${row.batchCode}-${row.operationAt}-${index}`}>
                  <td>
                    <div className="font-semibold">{row.batchCode}</div>
                    <div className="text-sm text-ref-muted">{row.batchName}</div>
                  </td>
                  <td>{row.operationAt.slice(0, 16)}</td>
                  <td>{row.operationType}</td>
                  <td>{row.oldClass} → {row.newClass}</td>
                  <td>{row.notes || "—"}</td>
                  <td>{row.userName || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>

    <ExportFormatDialog
      open={exportDialogOpen}
      onClose={() => setExportDialogOpen(false)}
      onSelect={(format) => void handleExportFormat(format)}
    />
    </>
  );
}
