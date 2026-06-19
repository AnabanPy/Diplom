import { uiUnitToApi } from "./statusTranslations";

export function volumeToTons(volume: number, uiUnit: string): number {
  const apiUnit = uiUnitToApi(uiUnit);
  switch (apiUnit) {
    case "kg":
    case "l":
      return volume / 1000;
    case "m3":
      return volume * 1.5;
    default:
      return volume;
  }
}

export function nextBatchCode(existingCodes: string[]): string {
  let max = 0;
  for (const code of existingCodes) {
    const match = /^P(\d+)$/i.exec(code.trim());
    if (match) max = Math.max(max, Number.parseInt(match[1], 10));
  }
  return `P${max + 1}`;
}
