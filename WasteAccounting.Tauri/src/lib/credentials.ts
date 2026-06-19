/** Убирает все пробелы из логина (как в десктоп-клиенте C#). */
export function normalizeLogin(value: string): string {
  return value.replace(/\s+/g, "").trim();
}

/** Обрезает пробелы по краям пароля. */
export function normalizePassword(value: string): string {
  return value.trim();
}
