import { invoke } from "@tauri-apps/api/core";



import { ApiError, getAllWasteTypes } from "./api";

import type { WasteTypeDto } from "../types/api";

import type { FkkoEntry, FkkoRowSource } from "../types/fkko";



const LEGACY_DEMO_CODES = new Set(["WT-SLUDGE", "WT-OIL", "WT-CHEM"]);

const SEARCH_RESULT_LIMIT = 500;



let cachedCatalog: FkkoEntry[] | null = null;

let cachedRegistrationCatalog: WasteTypeDto[] | null = null;

let preloadPromise: Promise<void> | null = null;



function fkkoSortKey(fkkoCode?: string): string {

  return (fkkoCode ?? "").replace(/\D/g, "");

}



function stripLegacyDemo(items: WasteTypeDto[]): WasteTypeDto[] {

  if (items.length <= 100) return items;

  return items.filter((item) => !item.code || !LEGACY_DEMO_CODES.has(item.code));

}



function orderByFkkoCode<T extends { fkko_code?: string; name?: string }>(items: T[]): T[] {

  return [...items].sort((a, b) => {

    const byCode = fkkoSortKey(a.fkko_code).localeCompare(fkkoSortKey(b.fkko_code), "ru");

    if (byCode !== 0) return byCode;

    return (a.name ?? "").localeCompare(b.name ?? "", "ru", { sensitivity: "base" });

  });

}



export function prepareForDisplay(items: FkkoEntry[]): FkkoEntry[] {

  return orderByFkkoCode(items);

}



export function prepareForRegistration(items: FkkoEntry[]): WasteTypeDto[] {
  const registrable = items.filter((item) => isRegistrableWaste(item));
  return orderByFkkoCode(stripLegacyDemo(registrable.map(toWasteTypeDto)));
}



function toWasteTypeDto(row: FkkoEntry): WasteTypeDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    fkko_code: row.fkko_code,
    hazard_class: row.hazard_class ?? undefined,
  };
}

export function isRegistrableWaste(item: Pick<WasteTypeDto, "hazard_class"> | Pick<FkkoEntry, "hazard_class">): boolean {
  const hazard = item.hazard_class ?? 0;
  return hazard >= 1 && hazard <= 5;
}

/** Полный локальный каталог для просмотра (все позиции ФККО). */
export async function loadRegistrationBrowseCatalog(): Promise<WasteTypeDto[]> {
  const local = await loadLocalFkkoCatalog();
  return orderByFkkoCode(stripLegacyDemo(local.map(toWasteTypeDto)));
}



function mapRows(rows: FkkoRowSource[]): FkkoEntry[] {

  return rows.map((row, index) => ({

    id: index + 1,

    code: row.code,

    name: row.name,

    fkko_code: row.fkko_code,

    hazard_class: row.hazard_class ?? null,

    production: row.production,

    process: row.process,

    aggregate_state: row.aggregate_state,

    criterion: row.criterion,

    document_basis: row.document_basis,

    recycling_technology: row.recycling_technology,

    economic_note: row.economic_note,

  }));

}



function cacheFromRows(rows: FkkoRowSource[]): FkkoEntry[] {

  const mapped = mapRows(rows);

  cachedCatalog = prepareForDisplay(mapped);

  cachedRegistrationCatalog = prepareForRegistration(mapped);

  return cachedCatalog;

}



export async function loadLocalFkkoCatalog(): Promise<FkkoEntry[]> {

  if (cachedCatalog) return cachedCatalog;



  const text = await invoke<string>("load_fkko_catalog");

  const rows = JSON.parse(text) as FkkoRowSource[];

  if (!Array.isArray(rows) || rows.length === 0) {

    throw new Error("Локальный справочник ФККО пуст");

  }



  return cacheFromRows(rows);

}



export function preloadFkkoCatalog(): Promise<void> {

  if (cachedCatalog) return Promise.resolve();

  if (!preloadPromise) {

    preloadPromise = loadLocalFkkoCatalog()

      .then(() => undefined)

      .catch(() => undefined)

      .finally(() => {

        preloadPromise = null;

      });

  }

  return preloadPromise;

}



async function getWasteTypesWithTimeout(): Promise<WasteTypeDto[]> {
  return Promise.race([
    getAllWasteTypes(),
    new Promise<WasteTypeDto[]>((_, reject) => {
      window.setTimeout(() => reject(new Error("timeout")), 30_000);
    }),
  ]);
}



function shouldUseLocalFallback(error: unknown): boolean {

  if (error instanceof ApiError) {

    return error.status === 403 || error.status === 401 || error.status >= 500;

  }

  return true;

}



export async function loadRegistrationCatalog(): Promise<{

  items: WasteTypeDto[];

}> {

  if (cachedRegistrationCatalog) {

    return { items: cachedRegistrationCatalog };

  }



  try {

    const local = await loadLocalFkkoCatalog();

    if (cachedRegistrationCatalog) {

      return { items: cachedRegistrationCatalog };

    }

    return { items: prepareForRegistration(local) };

  } catch {

    try {

      const apiItems = await getWasteTypesWithTimeout();

      if (apiItems.length > 0) {
        const registrable = apiItems.filter(
          (item) =>
            item.registration_allowed === true ||
            ((item.hazard_class ?? 0) >= 1 && (item.hazard_class ?? 0) <= 5),
        );
        return { items: orderByFkkoCode(stripLegacyDemo(registrable)) };
      }

    } catch (error) {

      if (!shouldUseLocalFallback(error)) throw error;

    }

    throw new Error("Не удалось загрузить справочник ФККО");

  }

}



/** Справочник для вкладки «Справочник» — только локальный файл в приложении */

export async function loadFkkoDisplayCatalog(): Promise<FkkoEntry[]> {

  return loadLocalFkkoCatalog();

}



export function filterFkkoEntries(items: FkkoEntry[], query: string): FkkoEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;

  if (q.length < 2 && items.length > 100) {
    return items
      .filter(
        (item) =>
          item.name?.toLowerCase().startsWith(q) ||
          item.fkko_code?.toLowerCase().startsWith(q) ||
          item.code?.toLowerCase().startsWith(q) ||
          item.production?.toLowerCase().startsWith(q) ||
          item.process?.toLowerCase().startsWith(q),
      )
      .slice(0, 80);
  }

  return items
    .filter(
      (item) =>
        item.name?.toLowerCase().includes(q) ||
        item.fkko_code?.toLowerCase().includes(q) ||
        item.code?.toLowerCase().includes(q) ||
        item.production?.toLowerCase().includes(q) ||
        item.process?.toLowerCase().includes(q) ||
        item.aggregate_state?.toLowerCase().includes(q) ||
        item.recycling_technology?.toLowerCase().includes(q),
    )
    .slice(0, SEARCH_RESULT_LIMIT);
}

export type FkkoHazardFilter = "all" | "1" | "2" | "3" | "4" | "5" | "none";

export interface FkkoFilters {
  query: string;
  hazardClass: FkkoHazardFilter;
  production: string;
}

export const FKKO_HAZARD_FILTER_OPTIONS: { value: FkkoHazardFilter; label: string }[] = [
  { value: "all", label: "Все классы" },
  { value: "1", label: "Класс I" },
  { value: "2", label: "Класс II" },
  { value: "3", label: "Класс III" },
  { value: "4", label: "Класс IV" },
  { value: "5", label: "Класс V" },
  { value: "none", label: "Без класса I–V" },
];

export function applyFkkoFilters(items: FkkoEntry[], filters: FkkoFilters): FkkoEntry[] {
  let rows = items;

  if (filters.hazardClass !== "all") {
    if (filters.hazardClass === "none") {
      rows = rows.filter((item) => {
        const hazard = item.hazard_class ?? 0;
        return hazard < 1 || hazard > 5;
      });
    } else {
      const hazard = Number(filters.hazardClass);
      rows = rows.filter((item) => item.hazard_class === hazard);
    }
  }

  const production = filters.production.trim().toLowerCase();
  if (production) {
    rows = rows.filter((item) => item.production?.toLowerCase().includes(production));
  }

  return filterFkkoEntries(rows, filters.query);
}



export function filterWasteTypes(

  items: WasteTypeDto[],

  query: string,

): WasteTypeDto[] {

  const q = query.trim().toLowerCase();

  if (!q) return items;



  if (q.length < 2 && items.length > 100) {

    return items

      .filter(

        (item) =>

          item.name?.toLowerCase().startsWith(q) ||

          item.fkko_code?.toLowerCase().startsWith(q) ||

          item.code?.toLowerCase().startsWith(q),

      )

      .slice(0, 80);

  }



  return items

    .filter(

      (item) =>

        item.name?.toLowerCase().includes(q) ||

        item.fkko_code?.toLowerCase().includes(q) ||

        item.code?.toLowerCase().includes(q),

    )

    .slice(0, SEARCH_RESULT_LIMIT);

}


