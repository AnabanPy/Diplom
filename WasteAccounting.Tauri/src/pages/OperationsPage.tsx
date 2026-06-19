import { useEffect, useRef, useState } from "react";

import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import {
  createOperation,
  getBatchBalance,
  getBatches,
  getOperations,
  getOrganizations,
} from "../lib/api";
import { localizeApiError } from "../lib/apiErrors";
import {
  getStoredOrganizationId,
  setStoredOrganizationId,
} from "../lib/organizationStore";
import { operationTypeToRu, statusToRu } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import type { BatchBalanceDto, OrganizationDto, WasteOperationDto } from "../types/api";

interface OperationsPageProps {
  refreshToken: number;
}

const OP_TYPES = [
  { value: "processing", label: "Переработка" },
  { value: "disposal", label: "Утилизация" },
  { value: "export", label: "Вывоз" },
  { value: "transfer", label: "Передача" },
];

export function OperationsPage({ refreshToken }: OperationsPageProps) {
  const { data, loading, refreshing } = useRefreshableData(async () => {
    const [batchList, orgList] = await Promise.all([
      getBatches().then((rows) => rows.filter((b) => b.status !== "rejected")),
      getOrganizations().catch(() => [] as OrganizationDto[]),
    ]);
    return { batches: batchList, organizations: orgList };
  }, [refreshToken]);

  const batches = data?.batches ?? [];
  const organizations = data?.organizations ?? [];

  const [selectedId, setSelectedId] = useState<number | "">("");
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [balance, setBalance] = useState<BatchBalanceDto | null>(null);
  const [operations, setOperations] = useState<WasteOperationDto[]>([]);
  const [opType, setOpType] = useState("processing");
  const [quantity, setQuantity] = useState("0.1");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selectedInitialized = useRef(false);
  const orgInitialized = useRef(false);

  useEffect(() => {
    if (organizations.length === 0 || orgInitialized.current) return;
    const stored = getStoredOrganizationId();
    const fromStore = stored != null && organizations.some((o) => o.id === stored) ? stored : organizations[0].id;
    setOrganizationId(fromStore);
    setStoredOrganizationId(fromStore);
    orgInitialized.current = true;
  }, [organizations]);

  useEffect(() => {
    if (batches.length === 0) return;
    if (!selectedInitialized.current) {
      setSelectedId(batches[0].id);
      selectedInitialized.current = true;
      return;
    }
    if (selectedId !== "" && !batches.some((b) => b.id === selectedId)) {
      setSelectedId(batches[0].id);
    }
  }, [batches, selectedId]);

  useEffect(() => {
    if (selectedId === "") return;
    const batch = batches.find((b) => b.id === selectedId);
    if (batch?.organization_id != null && batch.organization_id > 0) {
      setOrganizationId(batch.organization_id);
      setStoredOrganizationId(batch.organization_id);
    }
  }, [selectedId, batches]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void (async () => {
      try {
        const [bal, ops] = await Promise.all([
          getBatchBalance(Number(selectedId)),
          getOperations(Number(selectedId)),
        ]);
        if (active) {
          setBalance(bal);
          setOperations(ops);
        }
      } catch {
        const batch = batches.find((b) => b.id === selectedId);
        if (active && batch) {
          setBalance({
            batch_id: batch.id,
            batch_code: batch.code,
            received_tons: batch.volume_tons ?? 0,
            processed_tons: batch.processed_tons ?? 0,
            disposed_tons: batch.disposed_tons ?? 0,
            remaining_tons: batch.remaining_tons ?? batch.volume_tons ?? 0,
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedId, refreshToken, batches]);

  function handleOrganizationChange(value: string) {
    const id = value ? Number(value) : "";
    setOrganizationId(id);
    if (typeof id === "number") setStoredOrganizationId(id);
  }

  async function handleCreate() {
    if (!selectedId) return;
    if (organizationId === "") {
      setError("Выберите организацию");
      return;
    }
    const qty = Number.parseFloat(quantity.replace(",", "."));
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Укажите количество в тоннах");
      return;
    }
    setError("");
    setMessage("");
    try {
      await createOperation({
        batch_id: Number(selectedId),
        operation_type: opType,
        quantity_tons: qty,
        organization_id: Number(organizationId),
        notes,
      });
      setMessage("Операция записана");
      const [bal, ops] = await Promise.all([
        getBatchBalance(Number(selectedId)),
        getOperations(Number(selectedId)),
      ]);
      setBalance(bal);
      setOperations(ops);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Ошибка";
      setError(localizeApiError(raw));
    }
  }

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  return (
    <div
      className={`grid min-h-0 flex-1 gap-4 xl:grid-cols-2 ${
        refreshing ? "opacity-90 transition-opacity" : ""
      }`}
    >
      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0"><CardTitle>Новая операция</CardTitle></CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto space-y-3">
          {error && <p className="alert-error rounded-xl px-3 py-2 text-base">{error}</p>}
          {message && <p className="alert-success rounded-xl px-3 py-2 text-base">{message}</p>}

          <label className="block space-y-1 text-base">
            <span className="text-ref-muted">Организация</span>
            {organizations.length === 0 ? (
              <p className="alert-warning rounded-xl px-3 py-2">
                Список организаций недоступен. Обратитесь к администратору сервера.
              </p>
            ) : (
              <select
                className="input-ref"
                value={organizationId}
                onChange={(e) => handleOrganizationChange(e.target.value)}
              >
                <option value="">— выберите —</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            )}
          </label>

          <label className="block space-y-1 text-base">
            <span className="text-ref-muted">Партия</span>
            <select
              className="input-ref"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : "")}
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name} ({statusToRu(b.status)})
                </option>
              ))}
            </select>
          </label>

          {balance && (
            <div className="surface-muted grid grid-cols-2 gap-2 rounded-xl p-3 text-base sm:grid-cols-4">
              <div><p className="text-ref-muted">Поступило</p><p className="font-bold">{balance.received_tons.toFixed(2)} т</p></div>
              <div><p className="text-ref-muted">Обработано</p><p className="font-bold">{balance.processed_tons.toFixed(2)} т</p></div>
              <div><p className="text-ref-muted">Утилизировано</p><p className="font-bold">{balance.disposed_tons.toFixed(2)} т</p></div>
              <div><p className="text-ref-muted">Остаток</p><p className="font-bold">{balance.remaining_tons.toFixed(2)} т</p></div>
            </div>
          )}

          <label className="block space-y-1 text-base">
            <span className="text-ref-muted">Тип операции</span>
            <select className="input-ref" value={opType} onChange={(e) => setOpType(e.target.value)}>
              {OP_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-base">
            <span className="text-ref-muted">Количество, т</span>
            <input className="input-ref" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </label>

          <label className="block space-y-1 text-base">
            <span className="text-ref-muted">Примечание</span>
            <input className="input-ref" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <Button onClick={() => void handleCreate()} disabled={organizations.length === 0}>
            Записать операцию
          </Button>
        </CardContent>
      </Card>

      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0"><CardTitle>История операций</CardTitle></CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto p-0">
          <table className="table-ref">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Тип</th>
                <th>т</th>
              </tr>
            </thead>
            <tbody>
              {operations.map((op) => (
                <tr key={op.id}>
                  <td>{op.operation_at?.slice(0, 16) ?? "—"}</td>
                  <td>{operationTypeToRu(op.operation_type)}</td>
                  <td>{op.quantity_tons?.toFixed(3) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
