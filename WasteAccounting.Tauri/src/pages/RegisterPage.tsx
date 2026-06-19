import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";

import { FilterResetButton } from "../components/FilterResetButton";
import { VirtualTableBody } from "../components/VirtualTableBody";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import {
  documentBasename,
  generateReceptionAct,
  pickConfirmingDocument,
  storeConfirmingCopy,
  tryUploadBatchDocument,
} from "../lib/batchDocuments";
import { createBatch, getBatches, getDepartments } from "../lib/api";
import { loadBatchMeta, saveBatchMeta } from "../lib/batchMetaStore";
import { filterWasteTypes, loadRegistrationCatalog } from "../lib/fkkoCatalog";
import { hazardToRoman } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import { nextBatchCode, volumeToTons } from "../lib/volumeUtils";
import { formatPositionsCount } from "../lib/utils";
import type { BatchMeta, WasteTypeDto } from "../types/api";

interface RegisterPageProps {
  refreshToken: number;
  onDone: () => void;
  isActive?: boolean;
}

export function RegisterPage({ refreshToken, onDone, isActive = true }: RegisterPageProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const codeInitialized = useRef(false);
  const { data, loading, refreshing, error: loadError } = useRefreshableData(
    async () => {
      const [typesResult, [batches, deps]] = await Promise.all([
        loadRegistrationCatalog(),
        Promise.all([getBatches().catch(() => []), getDepartments().catch(() => [])]),
      ]);
      return {
        catalog: typesResult.items,
        departments: deps,
        batches,
        nextCode: nextBatchCode(batches.map((b) => b.code ?? "")),
      };
    },
    [refreshToken],
    { enabled: isActive },
  );

  const catalog = data?.catalog ?? [];
  const departments = data?.departments ?? [];

  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selected, setSelected] = useState<WasteTypeDto | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [code, setCode] = useState("P1");
  const [volume, setVolume] = useState("1");
  const [unit, setUnit] = useState("тонн");
  const [deadlineHours, setDeadlineHours] = useState("48");
  const [department, setDepartment] = useState("");
  const [composition, setComposition] = useState("");
  const [confirmingSource, setConfirmingSource] = useState<string | null>(null);
  const [confirmingLabel, setConfirmingLabel] = useState("");
  const [autoAct, setAutoAct] = useState(true);

  useEffect(() => {
    if (!data?.nextCode || codeInitialized.current) return;
    setCode(data.nextCode);
    codeInitialized.current = true;
  }, [data?.nextCode]);

  const filtered = useMemo(() => filterWasteTypes(catalog, deferredSearch), [catalog, deferredSearch]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [deferredSearch]);

  function selectWaste(item: WasteTypeDto) {
    if ((item.hazard_class ?? 0) < 1 || (item.hazard_class ?? 0) > 5) {
      setError("Выберите отход с классом опасности I–V");
      return;
    }
    setSelected(item);
    setError("");
  }

  async function handleRegister() {
    if (!selected) {
      setError("Выберите отход из справочника");
      return;
    }
    const vol = Number.parseFloat(volume.replace(",", "."));
    if (!Number.isFinite(vol) || vol <= 0) {
      setError("Укажите корректный объём");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      const volumeTons = volumeToTons(vol, unit);
      const compositionText = composition.trim();
      const batch = await createBatch({
        code: code.trim(),
        name: selected.name ?? "",
        fkko_code: selected.fkko_code ?? "",
        hazard_class: selected.hazard_class ?? 5,
        volume: vol,
        volume_unit: unit === "тонн" ? "t" : unit === "кг" ? "kg" : unit === "м³" ? "m3" : "l",
        volume_tons: volumeTons,
        storage_deadline_hours: Number.parseFloat(deadlineHours) || 48,
        source_department: department || undefined,
        composition: compositionText || undefined,
      });

      const batchCode = batch.code ?? code.trim();
      let meta: BatchMeta = {
        batchId: batch.id,
        batchCode,
        composition: compositionText || batch.composition?.trim(),
        updatedAt: new Date().toISOString(),
      };

      if (confirmingSource) {
        meta.confirmingDocumentPath = await storeConfirmingCopy(confirmingSource, batchCode);
        await tryUploadBatchDocument(batch.id, meta.confirmingDocumentPath, "confirming");
      }

      if (autoAct) {
        try {
          await generateReceptionAct({ ...batch, composition: meta.composition }, meta, {
            upload: true,
          });
          meta = loadBatchMeta(batch.id) ?? meta;
        } catch {
          saveBatchMeta(meta);
        }
      } else {
        saveBatchMeta(meta);
      }

      const parts = [`Партия ${batchCode} зарегистрирована`];
      if (meta.actDocumentPath) {
        parts.push(`Акт: ${documentBasename(meta.actDocumentPath)}`);
      }
      if (meta.confirmingDocumentPath) {
        parts.push(`Документ: ${documentBasename(meta.confirmingDocumentPath)}`);
      }
      setMessage(parts.join(" · "));

      setSelected(null);
      setComposition("");
      setConfirmingSource(null);
      setConfirmingLabel("");
      setAutoAct(true);
      const freshBatches = await getBatches().catch(() => []);
      setCode(nextBatchCode(freshBatches.map((b) => b.code ?? "")));
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка регистрации");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  const displayError = error || loadError?.message;

  return (
    <div
      className={`grid min-h-0 flex-1 gap-4 xl:grid-cols-2 ${
        refreshing ? "opacity-90 transition-opacity" : ""
      }`}
    >
      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0">
          <CardTitle>Справочник ФККО ({formatPositionsCount(filtered.length)})</CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex shrink-0 flex-wrap gap-2">
            <input
              className="input-ref min-w-[200px] flex-1"
              placeholder="Поиск по коду ФККО или названию..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <FilterResetButton onClick={() => setSearch("")} />
          </div>
          <p className="text-sm text-ref-muted shrink-0">
            Для регистрации доступны отходы классов I–V. Используйте поиск для быстрого отбора.
          </p>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-ref-card-border"
          >
            <table className="fkko-table-fit">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[70%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead>
                <tr>
                  <th>Код по ФККО</th>
                  <th>Наименование вида отхода</th>
                  <th>Кл.</th>
                </tr>
              </thead>
              <VirtualTableBody rowCount={filtered.length} colSpan={3} scrollRef={scrollRef}>
                {(start, end) =>
                  filtered.slice(start, end).map((item) => (
                    <tr
                      key={item.id}
                      className={`fkko-virtual-row cursor-pointer ${selected?.id === item.id ? "row-selected" : ""}`}
                      onClick={() => selectWaste(item)}
                    >
                      <td className="font-mono">{item.fkko_code}</td>
                      <td>{item.name}</td>
                      <td>{hazardToRoman(item.hazard_class)}</td>
                    </tr>
                  ))
                }
              </VirtualTableBody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="flex h-full min-h-0 flex-col">
        <CardHeader className="shrink-0">
          <CardTitle>Регистрация партии</CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="space-y-3">
            {displayError && (
              <p className="alert-error rounded-xl px-3 py-2 text-base">{displayError}</p>
            )}
            {message && (
              <p className="alert-success rounded-xl px-3 py-2 text-base">{message}</p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-base">
                <span className="text-ref-muted">Код партии</span>
                <input className="input-ref" value={code} onChange={(e) => setCode(e.target.value)} />
              </label>
              <label className="space-y-1 text-base">
                <span className="text-ref-muted">Срок хранения (ч)</span>
                <input className="input-ref" value={deadlineHours} onChange={(e) => setDeadlineHours(e.target.value)} />
              </label>
            </div>

            <label className="block space-y-1 text-base">
              <span className="text-ref-muted">Наименование</span>
              <input className="input-ref" readOnly value={selected?.name ?? ""} placeholder="Выберите из справочника" />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-base">
                <span className="text-ref-muted">Объём</span>
                <input className="input-ref" value={volume} onChange={(e) => setVolume(e.target.value)} />
              </label>
              <label className="space-y-1 text-base">
                <span className="text-ref-muted">Единица</span>
                <select className="input-ref" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option>тонн</option>
                  <option>кг</option>
                  <option>м³</option>
                  <option>л</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-base">
              <span className="text-ref-muted">Подразделение</span>
              <select className="input-ref" value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option value="">—</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name ?? ""}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-base">
              <span className="text-ref-muted">Состав отходов</span>
              <textarea
                className="input-ref min-h-[88px] py-2"
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                placeholder="Компонентный состав партии..."
              />
            </label>

            <div className="surface-panel space-y-2 rounded-xl border border-ref-card-border px-3 py-3">
              <p className="text-ref-muted">Подтверждающий документ</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void (async () => {
                      const path = await pickConfirmingDocument();
                      if (!path) return;
                      setConfirmingSource(path);
                      setConfirmingLabel(documentBasename(path));
                    })();
                  }}
                >
                  <Paperclip className="mr-1 h-4 w-4" />
                  Выбрать файл
                </Button>
                {confirmingSource && (
                  <>
                    <span className="text-sm">{confirmingLabel}</span>
                    <button
                      type="button"
                      className="rounded-lg p-1 text-ref-muted hover:bg-ref-card"
                      aria-label="Убрать документ"
                      onClick={() => {
                        setConfirmingSource(null);
                        setConfirmingLabel("");
                      }}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
              {!confirmingSource && (
                <p className="text-sm text-ref-muted">PDF, Word или изображение (до 20 МБ на сервере)</p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-base">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-ref-card-border"
                checked={autoAct}
                onChange={(e) => setAutoAct(e.target.checked)}
              />
              <span>Сформировать акт приёмки-передачи после регистрации</span>
            </label>

            <Button onClick={() => void handleRegister()} disabled={saving}>
              {saving ? "Сохранение..." : "Зарегистрировать партию"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
