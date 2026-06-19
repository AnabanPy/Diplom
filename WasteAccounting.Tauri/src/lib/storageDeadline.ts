export type StorageAlert = "ok" | "warning" | "overdue" | "unknown";

export function getStorageAlert(
  receivedAt?: string | null,
  deadlineHours?: number | null,
): { alert: StorageAlert; label: string } {
  if (!receivedAt || deadlineHours == null) {
    return { alert: "unknown", label: "" };
  }

  const received = new Date(receivedAt);
  if (Number.isNaN(received.getTime())) {
    return { alert: "unknown", label: "" };
  }

  const deadlineMs = received.getTime() + deadlineHours * 3600_000;
  const now = Date.now();
  const hoursLeft = (deadlineMs - now) / 3600_000;

  if (hoursLeft < 0) {
    return { alert: "overdue", label: "Срок хранения истёк" };
  }
  if (hoursLeft <= 6) {
    return { alert: "warning", label: `До срока: ${Math.ceil(hoursLeft)} ч` };
  }
  return { alert: "ok", label: `Срок: ${Math.ceil(hoursLeft)} ч` };
}
