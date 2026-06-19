import { useMemo } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { getBatches, getReportingDashboard } from "../lib/api";
import { getStorageAlert } from "../lib/storageDeadline";
import { ALL_BATCH_STATUSES, statusToRu } from "../lib/statusTranslations";
import { useRefreshableData } from "../lib/useRefreshableData";
import { useAuth } from "../lib/authContext";
import { canViewControl, type TabKey, type UserRole } from "../lib/rolePermissions";

interface DashboardPageProps {
  refreshToken: number;
  onNavigate: (tab: TabKey) => void;
}

export function DashboardPage({ refreshToken, onNavigate }: DashboardPageProps) {
  const { user } = useAuth();
  const role = (user?.role ?? "") as UserRole;
  const showControlTab = canViewControl(role);
  const { data, loading, refreshing } = useRefreshableData(
    async () => {
      const [batchList, dashboard] = await Promise.all([
        getBatches(),
        getReportingDashboard().catch(() => null),
      ]);
      return { batches: batchList, dashboard };
    },
    [refreshToken],
  );
  const batches = data?.batches ?? [];
  const dashboard = data?.dashboard ?? null;

  const metrics = useMemo(() => {
    const pending =
      dashboard?.pending_classification_count ??
      batches.filter((b) => b.status === "accepted").length;
    const overdue =
      dashboard?.overdue_storage_count ??
      batches.filter(
        (b) => getStorageAlert(b.received_at, b.storage_deadline_hours).alert === "overdue",
      ).length;
    const totalTons = batches.reduce((sum, b) => sum + (b.volume_tons ?? 0), 0);
    const byStatus = batches.reduce<Record<string, number>>((acc, b) => {
      const key = (b.status ?? "unknown").toLowerCase();
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    return { pending, overdue, totalTons, byStatus };
  }, [batches, dashboard]);

  if (loading) {
    return <Skeleton className="h-full min-h-[480px] w-full rounded-2xl" />;
  }

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col gap-4 ${
        refreshing ? "opacity-90 transition-opacity" : ""
      }`}
    >
      <div className="gradient-hero shrink-0 rounded-2xl p-6 text-white shadow-[0_10px_28px_rgba(155,111,212,0.32)]">
        <h2 className="text-3xl font-bold">Панель управления отходами</h2>
      </div>

      <div className="grid shrink-0 gap-4 md:grid-cols-3">
        <Card
          className={showControlTab ? "card-hover cursor-pointer" : ""}
          onClick={showControlTab ? () => onNavigate("control") : undefined}
        >
          <CardHeader><CardTitle>Очередь классификации</CardTitle></CardHeader>
          <CardContent><p className="text-4xl font-bold text-ref-violet">{metrics.pending}</p></CardContent>
        </Card>
        <Card className="card-hover cursor-pointer" onClick={() => onNavigate("history")}>
          <CardHeader><CardTitle>Просрочено хранение</CardTitle></CardHeader>
          <CardContent><p className="text-4xl font-bold text-rose-500">{metrics.overdue}</p></CardContent>
        </Card>
        <Card className="card-hover cursor-pointer" onClick={() => onNavigate("reports")}>
          <CardHeader><CardTitle>Всего партий</CardTitle></CardHeader>
          <CardContent><p className="text-4xl font-bold text-ref-heading">{batches.length}</p></CardContent>
        </Card>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader className="shrink-0"><CardTitle>По статусам</CardTitle></CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ALL_BATCH_STATUSES.map((status) => (
              <div key={status} className="surface-muted rounded-xl border border-ref-card-border px-4 py-3">
                <p className="text-sm text-ref-muted">{statusToRu(status)}</p>
                <p className="text-2xl font-bold">{metrics.byStatus[status] ?? 0}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
