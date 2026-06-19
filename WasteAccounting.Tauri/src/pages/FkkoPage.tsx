import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { FilterResetButton } from "../components/FilterResetButton";
import { FKKO_ROW_HEIGHT, VirtualTableBody } from "../components/VirtualTableBody";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { loadLocalFkkoCatalog, applyFkkoFilters, FKKO_HAZARD_FILTER_OPTIONS, type FkkoHazardFilter } from "../lib/fkkoCatalog";
import { fkkoCriterionToFullText, hazardToRoman } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import { formatPositionsCount } from "../lib/utils";
import type { FkkoEntry } from "../types/fkko";

const FKKO_COLSPAN = 8;

const FKKO_HEADERS = [
  "Код по ФККО",
  "Наименование вида отхода",
  "Производство",
  "Процесс",
  "Агрегатное состояние, физическая форма",
  "Кл.",
  "Критерий отнесения",
  "Документ (основание)",
] as const;

interface FkkoTableProps {
  refreshToken: number;
  isActive?: boolean;
  mode: "reference" | "recycling";
}

function FkkoTable({ refreshToken, isActive = true, mode }: FkkoTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [hazardClass, setHazardClass] = useState<FkkoHazardFilter>("all");
  const [production, setProduction] = useState("");
  const [selected, setSelected] = useState<FkkoEntry | null>(null);
  const deferredSearch = useDeferredValue(search);
  const deferredProduction = useDeferredValue(production);
  const { data: catalog = [], loading, refreshing, error } = useRefreshableData(
    loadLocalFkkoCatalog,
    [refreshToken],
    { enabled: isActive },
  );

  const filtered = useMemo(
    () =>
      applyFkkoFilters(catalog, {
        query: deferredSearch,
        hazardClass,
        production: deferredProduction,
      }),
    [catalog, deferredSearch, hazardClass, deferredProduction],
  );

  function resetFilters() {
    setSearch("");
    setHazardClass("all");
    setProduction("");
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [deferredSearch, hazardClass, deferredProduction]);

  if (loading) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  const title =
    mode === "recycling"
      ? `Технологии переработки (${formatPositionsCount(filtered.length)})`
      : `Справочник ФККО (${formatPositionsCount(filtered.length)})`;

  return (
    <Card className={`flex h-full min-h-0 flex-col ${refreshing ? "opacity-90 transition-opacity" : ""}`}>
      <CardHeader className="shrink-0">
        <CardTitle className="flex items-center gap-2">
          {title}
          {refreshing && <span className="refresh-indicator" aria-hidden />}
        </CardTitle>
        <p className="text-xs text-ref-muted">
          Критерий отнесения: ф — по ФККО-2002; р — расчётный метод; э — экспериментальный метод.
        </p>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        {error && <p className="alert-error shrink-0 rounded-xl px-3 py-2 text-base">{error.message}</p>}
        <div className="grid shrink-0 gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
          <select
            className="input-ref"
            value={hazardClass}
            onChange={(e) => setHazardClass(e.target.value as FkkoHazardFilter)}
          >
            {FKKO_HAZARD_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <input
            className="input-ref"
            placeholder="Производство / отрасль..."
            value={production}
            onChange={(e) => setProduction(e.target.value)}
          />
          <input
            className="input-ref"
            placeholder="Поиск по коду, названию, процессу..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <FilterResetButton onClick={resetFilters} className="shrink-0" />
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-ref-card-border"
        >
          <table className="fkko-table-fit">
            <colgroup>
              <col className="w-[10%]" />
              <col className="w-[19%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[4%]" />
              <col className="w-[15%]" />
              <col className="w-[15%]" />
            </colgroup>
            <thead>
              <tr>
                {FKKO_HEADERS.map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <VirtualTableBody
              rowCount={filtered.length}
              colSpan={FKKO_COLSPAN}
              scrollRef={scrollRef}
              rowHeight={FKKO_ROW_HEIGHT}
            >
              {(start, end) =>
                filtered.slice(start, end).map((item) => (
                  <tr
                    key={`${item.id}-${item.fkko_code}`}
                    className={`fkko-virtual-row cursor-pointer ${selected?.id === item.id ? "row-selected" : ""}`}
                    onClick={() => setSelected(item)}
                  >
                    <td className="font-mono">{item.fkko_code}</td>
                    <td>{item.name}</td>
                    <td>{item.production || "—"}</td>
                    <td>{item.process || "—"}</td>
                    <td>{item.aggregate_state || "—"}</td>
                    <td>{hazardToRoman(item.hazard_class)}</td>
                    <td>{fkkoCriterionToFullText(item.criterion)}</td>
                    <td>{item.document_basis || "—"}</td>
                  </tr>
                ))
              }
            </VirtualTableBody>
          </table>
        </div>

        {mode === "recycling" && selected && (
          <div className="shrink-0 rounded-xl border border-ref-card-border surface-panel p-4">
            <p className="mb-2 font-semibold text-ref-heading">
              {selected.fkko_code} — {selected.name}
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              <div>
                <p className="mb-1 text-sm font-semibold text-ref-heading">Технология переработки</p>
                <p className="text-sm">{selected.recycling_technology || "—"}</p>
              </div>
              <div>
                <p className="mb-1 text-sm font-semibold text-ref-heading">Экономическая целесообразность</p>
                <p className="text-sm">{selected.economic_note || "—"}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface FkkoPageProps {
  refreshToken: number;
  isActive?: boolean;
}

export function FkkoPage({ refreshToken, isActive }: FkkoPageProps) {
  return <FkkoTable refreshToken={refreshToken} isActive={isActive} mode="reference" />;
}

interface RecyclingTechPageProps {
  refreshToken: number;
  isActive?: boolean;
}

export function RecyclingTechPage({ refreshToken, isActive }: RecyclingTechPageProps) {
  return <FkkoTable refreshToken={refreshToken} isActive={isActive} mode="recycling" />;
}
