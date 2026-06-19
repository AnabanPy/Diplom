export type UserRole = "operator" | "chief" | "ecologist" | "admin" | "";

export type TabKey =
  | "dashboard"
  | "register"
  | "history"
  | "operations"
  | "reports"
  | "control"
  | "classhistory"
  | "fkko"
  | "recycling";

export interface TabDef {
  key: TabKey;
  label: string;
}

export function normalizeRole(role?: string | null): UserRole {
  if (!role) return "";
  return role.trim().toLowerCase() as UserRole;
}

export function canViewDashboard(role: UserRole): boolean {
  return role === "chief" || role === "ecologist" || role === "admin";
}

export function canViewHistory(role: UserRole): boolean {
  return role === "operator" || role === "chief" || role === "ecologist" || role === "admin";
}

export function canRegisterBatch(role: UserRole): boolean {
  return role === "operator";
}

export function canViewOperations(role: UserRole): boolean {
  return role === "chief";
}

export function canViewReporting(role: UserRole): boolean {
  return role === "chief" || role === "ecologist" || role === "admin";
}

export function canViewControl(role: UserRole): boolean {
  return role === "ecologist";
}

export function canClassifyOrReject(role: UserRole): boolean {
  return role === "ecologist";
}

export function canViewClassHistory(role: UserRole): boolean {
  return role === "ecologist";
}

export function canViewFkko(role: UserRole): boolean {
  return role === "chief" || role === "ecologist" || role === "admin";
}

export function canViewRecyclingTech(role: UserRole): boolean {
  return role === "chief" || role === "ecologist" || role === "admin";
}

export function roleHint(role: UserRole): string {
  switch (role) {
    case "operator":
      return "Приём партий на склад: регистрация, документы, просмотр истории.";
    case "chief":
      return "Управление складом: операции, отчёты, партии и справочник ФККО.";
    case "ecologist":
      return "Классификация отходов: очередь, журнал решений, отчёты.";
    case "admin":
      return "Обзор системы: аналитика, партии, справочник ФККО.";
    default:
      return "";
  }
}

export function roleDisplayName(role: UserRole): string {
  switch (role) {
    case "operator":
      return "Оператор склада";
    case "chief":
      return "Начальник склада";
    case "ecologist":
      return "Эколог";
    case "admin":
      return "Администратор";
    default:
      return role || "—";
  }
}

export function tabsForRole(role: UserRole): TabDef[] {
  const tabs: TabDef[] = [];
  if (canViewDashboard(role)) tabs.push({ key: "dashboard", label: "Обзор" });
  if (canRegisterBatch(role)) tabs.push({ key: "register", label: "Регистрация" });
  if (canViewHistory(role)) tabs.push({ key: "history", label: "Партии" });
  if (canViewOperations(role)) tabs.push({ key: "operations", label: "Операции" });
  if (canViewReporting(role)) tabs.push({ key: "reports", label: "Отчёты" });
  if (canViewControl(role)) tabs.push({ key: "control", label: "Классификация" });
  if (canViewClassHistory(role)) tabs.push({ key: "classhistory", label: "Журнал классификации" });
  if (canViewFkko(role)) tabs.push({ key: "fkko", label: "Справочник ФККО" });
  if (canViewRecyclingTech(role)) tabs.push({ key: "recycling", label: "Технологии переработки" });
  if (tabs.length === 0) tabs.push({ key: "history", label: "Партии" });
  return tabs;
}
