const STATUS_RU: Record<string, string> = {
  accepted: "Принят",
  classified: "Классифицирован",
  ["confirmed"]: "Подтверждён",
  processing: "В обработке",
  completed: "Завершён",
  registered: "Зарегистрирован",
  verified: "Проверен",
  rejected: "Отклонён",
};

/** Все статусы партий для фильтров и сводки на обзоре */
export const ALL_BATCH_STATUSES = Object.keys(STATUS_RU);

export const STATUS_FILTER_OPTIONS = ["Все", ...Object.values(STATUS_RU)];
export function statusToRu(status?: string | null): string {
  if (!status) return "—";
  return STATUS_RU[status.toLowerCase()] ?? status;
}

export function statusToEn(russian: string): string | null {
  if (russian === "Все") return null;
  const entry = Object.entries(STATUS_RU).find(([, ru]) => ru === russian);
  return entry?.[0] ?? null;
}

export function hazardToLongText(hazard?: number | null): string {
  switch (hazard) {
    case 1:
      return "I — чрезвычайно опасные";
    case 2:
      return "II — высокоопасные";
    case 3:
      return "III — умеренно опасные";
    case 4:
      return "IV — малоопасные";
    case 5:
      return "V — практически неопасные";
    default:
      return hazard != null ? String(hazard) : "—";
  }
}

export function hazardToRoman(hazard?: number | null): string {
  switch (hazard) {
    case 1:
      return "I";
    case 2:
      return "II";
    case 3:
      return "III";
    case 4:
      return "IV";
    case 5:
      return "V";
    default:
      return hazard != null ? String(hazard) : "—";
  }
}

/** Расшифровка «Критерий отнесения» по db.wastebase.ru */
const FKKO_CRITERION_PARTS: Record<string, string> = {
  ф: "по ФККО-2002 (2003)",
  р: "расчётный метод (критерий 1)",
  э: "экспериментальный метод (критерий 2)",
  з: "по загрязняющим веществам",
};

export function fkkoCriterionToFullText(raw?: string | null): string {
  if (!raw?.trim() || raw === "—") return "—";
  const text = raw.trim().toLowerCase();
  if (text.includes("р, п")) {
    return "расчётный метод (критерий 1), IV класс при отсутствии подтверждения V класса (п. 17 Приказа № 536)";
  }
  const parts = text.split(/[,;]\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return raw;
  return parts.map((part) => FKKO_CRITERION_PARTS[part] ?? part).join("; ");
}

export function operationTypeToRu(type?: string | null): string {
  switch (type) {
    case "processing":
      return "Переработка";
    case "disposal":
      return "Утилизация";
    case "export":
      return "Вывоз";
    case "transfer":
      return "Передача";
    case "receipt":
      return "Поступление";
    case "classify":
      return "Классификация";
    case "reject":
      return "Отклонение";
    default:
      return type ?? "—";
  }
}

export function unitToDisplay(unit?: string | null): string {
  switch (unit) {
    case "t":
      return "т";
    case "kg":
      return "кг";
    case "m3":
      return "м³";
    case "l":
      return "л";
    default:
      return unit ?? "т";
  }
}

export function uiUnitToApi(uiUnit: string): string {
  switch (uiUnit) {
    case "тонн":
      return "t";
    case "кг":
      return "kg";
    case "м³":
      return "m3";
    case "л":
      return "l";
    default:
      return "t";
  }
}

export function statusBadgeClass(status?: string | null): string {
  switch (status?.toLowerCase()) {
    case "accepted":
      return "badge badge-accepted";
    case "classified":
    case "confirmed":
    case "processing":
      return "badge badge-classified";
    case "completed":
    case "verified":
      return "badge badge-completed";
    case "rejected":
      return "badge badge-rejected";
    default:
      return "badge badge-default";
  }
}
