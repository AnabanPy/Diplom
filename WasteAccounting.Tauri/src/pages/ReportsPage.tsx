import { useMemo, useState } from "react";

import { ExportFormatDialog } from "../components/ExportFormatDialog";
import { FilterResetButton } from "../components/FilterResetButton";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import {
  getBatches,
  getReportingDashboard,
} from "../lib/api";
import { batchDateIso, formatBatchDate } from "../lib/dateFormat";
import { exportTable, type ExportFormat } from "../lib/exportReport";
import {
  hazardToRoman,
  STATUS_FILTER_OPTIONS,
  statusBadgeClass,
  statusToRu,
} from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";

interface ReportsPageProps {
  refreshToken: number;
}

export function ReportsPage({ refreshToken }: ReportsPageProps) {
  const [statusFilter, setStatusFilter] = useState("Все");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const { data, loading, refreshing } = useRefreshableData(async () => {
    const [rows, dash] = await Promise.all([
      getBatches(),
      getReportingDashboard().catch(() => null),
    ]);
    return { batches: rows, dashboard: dash };
  }, [refreshToken]);

  const batches = data?.batches ?? [];
  const dashboard = data?.dashboard ?? null;

  const filtered = useMemo(() => {
    let rows = batches;
    if (statusFilter !== "Все") {
      rows = rows.filter((b) => statusToRu(b.status) === statusFilter);
    }
    if (dateFrom) {
      rows = rows.filter((b) => batchDateIso(b.received_at) >= dateFrom);
    }
    if (dateTo) {
      rows = rows.filter((b) => batchDateIso(b.received_at) <= dateTo);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (b) =>
          b.code?.toLowerCase().includes(q) ||
          b.name?.toLowerCase().includes(q) ||
          b.source_department?.toLowerCase().includes(q) ||
          statusToRu(b.status).toLowerCase().includes(q),
      );
    }
    return rows;
  }, [batches, statusFilter, dateFrom, dateTo, search]);

  const summary = useMemo(() => {
    const volumeTons = filtered.reduce((sum, b) => sum + (b.volume_tons ?? 0), 0);
    return {
      batches: filtered.length,
      volumeTons,
      operations: dashboard?.operations_count ?? 0,
    };
  }, [filtered, dashboard]);

  const exportHeader = ["Код", "Название", "ФККО", "Класс", "Статус", "Дата", "Объём т", "Подразделение"];
  const exportRows = useMemo(
    () =>
      filtered.map((b) => [
        b.code ?? "",
        b.name ?? "",
        b.fkko_code ?? "",
        hazardToRoman(b.hazard_class),
        statusToRu(b.status),
        formatBatchDate(b.received_at),
        b.volume_tons?.toFixed(3) ?? "",
        b.source_department ?? "",
      ]),
    [filtered],
  );

  function resetFilters() {
    setStatusFilter("Все");
    setDateFrom("");
    setDateTo("");
    setSearch("");
  }

  async function handleExportFormat(format: ExportFormat) {
    setExportMessage("");
    const message = await exportTable("ecodesk-otchet", exportHeader, exportRows, format, {
      batchesReport: true,
      title: `Реестр партий EcoDesk ${new Date().toISOString().slice(0, 10)}`,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      uploadToServer: true,
    });
    setExportMessage(message);
  }

  if (loading && !data) return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col gap-4 ${
        refreshing ? "opacity-90 transition-opacity" : ""
      }`}
    >
      <div className="grid shrink-0 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium text-ref-muted">Партий</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-ref-heading">{summary.batches}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium text-ref-muted">Объём, т</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-ref-violet">{summary.volumeTons.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium text-ref-muted">Операций</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold text-ref-heading">{summary.operations}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader className="shrink-0 flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle>Отчёт по партиям</CardTitle>
          <div className="flex flex-col items-end gap-1">
            <Button variant="secondary" size="sm" onClick={() => setExportDialogOpen(true)}>
              Экспорт
            </Button>
            {exportMessage && (
              <p className="max-w-md text-right text-sm text-ref-muted">{exportMessage}</p>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="grid shrink-0 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
            <select className="input-ref" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              {STATUS_FILTER_OPTIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <input type="date" className="input-ref" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <input type="date" className="input-ref" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <input className="input-ref" placeholder="Поиск..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <FilterResetButton onClick={resetFilters} className="shrink-0" />
          </div>

          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-ref-card-border">
            <table className="table-ref">
              <thead>
                <tr>
                  <th>Код</th>
                  <th>Название</th>
                  <th>ФККО</th>
                  <th>Кл.</th>
                  <th>Статус</th>
                  <th>Дата</th>
                  <th>т</th>
                  <th>Подразделение</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td>{b.code}</td>
                    <td>{b.name}</td>
                    <td className="font-mono text-sm">{b.fkko_code}</td>
                    <td>{hazardToRoman(b.hazard_class)}</td>
                    <td><span className={statusBadgeClass(b.status)}>{statusToRu(b.status)}</span></td>
                    <td>{formatBatchDate(b.received_at)}</td>
                    <td>{b.volume_tons?.toFixed(3)}</td>
                    <td>{b.source_department || "—"}</td>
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
    </div>
  );
}
