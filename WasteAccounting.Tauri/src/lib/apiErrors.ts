export function localizeApiError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("organization_id")) {
    return "Укажите организацию или привяжите партию к организации";
  }
  return message
    .replace(/organization_id/gi, "идентификатор организации")
    .replace(/batch_id/gi, "идентификатор партии");
}
