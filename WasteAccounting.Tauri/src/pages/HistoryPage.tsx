import { useEffect, useMemo, useState } from "react";

import { BatchDocumentsPanel } from "../components/BatchDocumentsPanel";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../lib/authContext";
import { getBatches, getClassificationHistory } from "../lib/api";
import { loadComposition } from "../lib/batchMetaStore";
import { canRegisterBatch } from "../lib/rolePermissions";
import { getStorageAlert } from "../lib/storageDeadline";
import {
  hazardToRoman,
  operationTypeToRu,
  statusBadgeClass,
  statusToRu,
  unitToDisplay,
} from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import type { WasteOperationDto } from "../types/api";

interface HistoryPageProps {
  refreshToken: number;
  search: string;
}

export function HistoryPage({ refreshToken, search }: HistoryPageProps) {
  const { user } = useAuth();
  const role = (user?.role ?? "") as import("../lib/rolePermissions").UserRole;
  const { data: batches = [], loading, refreshing } = useRefreshableData(getBatches, [refreshToken]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [history, setHistory] = useState<WasteOperationDto[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.code?.toLowerCase().includes(q) ||
        b.name?.toLowerCase().includes(q) ||
        b.source_department?.toLowerCase().includes(q) ||
        statusToRu(b.status).toLowerCase().includes(q),
    );
  }, [batches, search]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (selectedId == null || !filtered.some((batch) => batch.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selected = filtered.find((b) => b.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) {
      setHistory([]);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const rows = await getClassificationHistory(selected.id);
        if (active) setHistory(rows.slice(0, 4));
      } catch {
        if (active) setHistory([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [selected]);

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  return (
    <div
      className={`grid min-h-0 flex-1 gap-4 xl:grid-cols-[1.1fr_1fr] ${
        refreshing ? "opacity-90 transition-opacity" : ""
      }`}
    >
      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0">
          <CardTitle>Партии ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto p-0">
          <table className="table-ref">
            <thead>
              <tr>
                <th>Код</th>
                <th>Название</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((batch) => (
                <tr
                  key={batch.id}
                  className={`cursor-pointer ${selected?.id === batch.id ? "row-selected" : ""}`}
                  onClick={() => setSelectedId(batch.id)}
                >
                  <td className="font-semibold">{batch.code}</td>
                  <td>{batch.name}</td>
                  <td><span className={statusBadgeClass(batch.status)}>{statusToRu(batch.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0">
          <CardTitle>Карточка партии</CardTitle>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto space-y-4 text-base">
          {!selected ? (
            <p className="text-ref-muted">Выберите партию</p>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><span className="text-ref-muted">Код:</span> {selected.code}</div>
                <div><span className="text-ref-muted">ФККО:</span> {selected.fkko_code}</div>
                <div><span className="text-ref-muted">Класс:</span> {hazardToRoman(selected.hazard_class)}</div>
                <div><span className="text-ref-muted">Статус:</span> {statusToRu(selected.status)}</div>
                <div>
                  <span className="text-ref-muted">Объём:</span> {selected.volume}{" "}
                  {unitToDisplay(selected.volume_unit)} ({selected.volume_tons?.toFixed(3)} т)
                </div>
                <div><span className="text-ref-muted">Подразделение:</span> {selected.source_department || "—"}</div>
              </div>

              {(() => {
                const alert = getStorageAlert(selected.received_at, selected.storage_deadline_hours);
                if (!alert.label) return null;
                const cls =
                  alert.alert === "overdue"
                    ? "alert-error"
                    : alert.alert === "warning"
                      ? "alert-warning"
                      : "alert-info";
                return <p className={`rounded-xl px-3 py-2 ${cls}`}>{alert.label}</p>;
              })()}

              <div>
                <p className="mb-1 font-semibold text-ref-heading">Состав отходов</p>
                <p className="surface-muted rounded-xl px-3 py-2">
                  {loadComposition(selected.id, selected.composition) || "—"}
                </p>
              </div>

              <BatchDocumentsPanel batch={selected} canAttachConfirming={canRegisterBatch(role)} />

              <div>
                <p className="mb-2 font-semibold text-ref-heading">Баланс, т</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="surface-muted rounded-xl p-2">
                    <p className="text-sm text-ref-muted">Поступило</p>
                    <p className="font-bold">{selected.volume_tons?.toFixed(2) ?? "—"}</p>
                  </div>
                  <div className="surface-muted rounded-xl p-2">
                    <p className="text-sm text-ref-muted">Обработано</p>
                    <p className="font-bold">{selected.processed_tons?.toFixed(2) ?? "0"}</p>
                  </div>
                  <div className="surface-muted rounded-xl p-2">
                    <p className="text-sm text-ref-muted">Остаток</p>
                    <p className="font-bold">{selected.remaining_tons?.toFixed(2) ?? "—"}</p>
                  </div>
                </div>
              </div>

              {history.length > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-ref-heading">Классификация</p>
                  <div className="space-y-2">
                    {history.map((row) => (
                      <div key={row.id} className="surface-panel rounded-xl border border-ref-card-border px-3 py-2">
                        <p>{operationTypeToRu(row.operation_type)} · {row.operation_at?.slice(0, 16)}</p>
                        <p className="text-sm text-ref-muted">{row.notes || row.user_name || "—"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
