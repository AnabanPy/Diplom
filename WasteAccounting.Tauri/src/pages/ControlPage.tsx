import { useMemo, useState } from "react";

import { ClassifyDialog, RejectDialog } from "../components/ClassifyDialog";
import { FilterResetButton } from "../components/FilterResetButton";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../lib/authContext";
import {
  classifyBatch,
  getBatches,
  getClassificationHistory,
  rejectBatch,
} from "../lib/api";
import { localizeApiError } from "../lib/apiErrors";
import { canClassifyOrReject } from "../lib/rolePermissions";
import { hazardToRoman, operationTypeToRu } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import type { BatchDto, WasteOperationDto } from "../types/api";

interface ControlPageProps {
  refreshToken: number;
  onDone: () => void;
}

export function ControlPage({ refreshToken, onDone }: ControlPageProps) {
  const { user } = useAuth();
  const canAct = canClassifyOrReject((user?.role ?? "") as import("../lib/rolePermissions").UserRole);
  const { data: queue = [], loading, refreshing } = useRefreshableData(
    () => getBatches({ status: "accepted" }),
    [refreshToken],
  );
  const [search, setSearch] = useState("");
  const [historyBatchCode, setHistoryBatchCode] = useState<string | null>(null);
  const [history, setHistory] = useState<WasteOperationDto[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [classifyBatch_, setClassifyBatch] = useState<BatchDto | null>(null);
  const [rejectBatch_, setRejectBatch] = useState<BatchDto | null>(null);
  const [acting, setActing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return queue;
    return queue.filter(
      (b) =>
        b.code?.toLowerCase().includes(q) ||
        b.name?.toLowerCase().includes(q) ||
        b.fkko_code?.toLowerCase().includes(q) ||
        b.source_department?.toLowerCase().includes(q),
    );
  }, [queue, search]);

  async function openHistory(batch: BatchDto) {
    setHistoryBatchCode(batch.code ?? `P${batch.id}`);
    try {
      setHistory(await getClassificationHistory(batch.id));
    } catch {
      setHistory([]);
    }
  }

  async function confirmClassify(hazardClass: number, note: string) {
    if (!classifyBatch_) return;
    setActing(true);
    setError("");
    try {
      await classifyBatch(classifyBatch_.id, {
        hazard_class: hazardClass,
        classification_note: note,
      });
      setMessage(`Партия ${classifyBatch_.code} классифицирована`);
      setClassifyBatch(null);
      onDone();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : "Ошибка"));
    } finally {
      setActing(false);
    }
  }

  async function confirmReject(reason: string) {
    if (!rejectBatch_) return;
    setActing(true);
    setError("");
    try {
      await rejectBatch(rejectBatch_.id, { reason });
      setMessage(`Партия ${rejectBatch_.code} отклонена`);
      setRejectBatch(null);
      onDone();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : "Ошибка"));
    } finally {
      setActing(false);
    }
  }

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  return (
    <>
      <div className={`flex min-h-0 flex-1 flex-col gap-4 ${refreshing ? "opacity-95 transition-opacity" : ""}`}>
        {error && <p className="alert-error rounded-xl px-3 py-2 text-base">{error}</p>}
        {message && <p className="alert-success rounded-xl px-3 py-2 text-base">{message}</p>}

        <Card className="flex min-h-0 flex-1 flex-col">
          <CardHeader className="shrink-0">
            <CardTitle>Очередь классификации ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-5 pt-0">
            <div className="flex shrink-0 flex-wrap gap-2">
              <input
                className="input-ref min-w-[200px] flex-1"
                placeholder="Поиск по коду, названию или ФККО..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <FilterResetButton onClick={() => setSearch("")} />
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-ref-card-border">
              <table className="table-ref">
                <thead>
                  <tr>
                    <th>Код</th>
                    <th>Название</th>
                    <th>ФККО</th>
                    <th>Кл.</th>
                    <th>т</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((batch) => (
                    <tr key={batch.id}>
                      <td>{batch.code}</td>
                      <td>{batch.name}</td>
                      <td className="font-mono text-sm">{batch.fkko_code}</td>
                      <td>{hazardToRoman(batch.hazard_class)}</td>
                      <td>{batch.volume_tons?.toFixed(3)}</td>
                      <td className="space-x-2 whitespace-nowrap">
                        <Button variant="secondary" size="sm" onClick={() => void openHistory(batch)}>
                          История
                        </Button>
                        {canAct && (
                          <>
                            <Button size="sm" disabled={acting} onClick={() => setClassifyBatch(batch)}>
                              Подтвердить
                            </Button>
                            <Button variant="danger" size="sm" disabled={acting} onClick={() => setRejectBatch(batch)}>
                              Отклонить
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <p className="p-6 text-center text-base text-ref-muted">
                  {search.trim() ? "Партии не найдены" : "Очередь пуста"}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {historyBatchCode != null && (
          <Card className="shrink-0">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>История классификации {historyBatchCode}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setHistoryBatchCode(null)}>
                Закрыть
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.map((row) => (
                <div key={row.id} className="rounded-xl border border-ref-card-border bg-ref-card px-3 py-2 text-base">
                  <p>{operationTypeToRu(row.operation_type)} · {row.operation_at?.slice(0, 16)}</p>
                  <p className="text-ref-muted">{row.notes || "—"}</p>
                </div>
              ))}
              {history.length === 0 && <p className="text-ref-muted">Нет записей</p>}
            </CardContent>
          </Card>
        )}
      </div>

      <ClassifyDialog
        open={classifyBatch_ != null}
        batch={classifyBatch_}
        onClose={() => setClassifyBatch(null)}
        onConfirm={(hazardClass, note) => void confirmClassify(hazardClass, note)}
      />
      <RejectDialog
        open={rejectBatch_ != null}
        batch={rejectBatch_}
        onClose={() => setRejectBatch(null)}
        onConfirm={(reason) => void confirmReject(reason)}
      />
    </>
  );
}
