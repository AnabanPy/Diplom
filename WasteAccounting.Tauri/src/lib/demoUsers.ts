import type { UserRole } from "./rolePermissions";

export interface DemoUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  password: string;
  description: string;
}

export const DEMO_USERS: DemoUser[] = [
  {
    id: "operator",
    role: "operator",
    fullName: "Оператор склада",
    email: "operator@eco.local",
    password: "operator123",
    description: "Регистрация партий и просмотр истории",
  },
  {
    id: "chief",
    role: "chief",
    fullName: "Начальник склада",
    email: "chief@eco.local",
    password: "chief123",
    description: "Операции, отчёты, контроль очереди",
  },
  {
    id: "ecologist",
    role: "ecologist",
    fullName: "Эколог",
    email: "ecologist@eco.local",
    password: "ecologist123",
    description: "Классификация, журнал решений",
  },
  {
    id: "admin",
    role: "admin",
    fullName: "Администратор",
    email: "admin@eco.local",
    password: "admin123",
    description: "Обзор системы и справочники",
  },
];

export function getDemoUser(id: string): DemoUser | undefined {
  return DEMO_USERS.find((user) => user.id === id);
}
