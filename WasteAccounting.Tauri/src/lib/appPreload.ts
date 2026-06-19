import { getBatches, getDepartments, getOrganizations, getReportingDashboard } from "./api";

/** Параллельная предзагрузка данных после входа (дедупликация через queryCache). */
export function preloadAppData(): void {
  void Promise.all([
    getBatches().catch(() => []),
    getDepartments().catch(() => []),
    getOrganizations().catch(() => []),
    getReportingDashboard().catch(() => null),
  ]);
}