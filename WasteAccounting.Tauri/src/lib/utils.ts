import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** «9083 позиций», «2 позиции», «1 позиция» */
export function formatPositionsCount(count: number): string {
  const n = Math.abs(Math.trunc(count));
  const mod10 = n % 10;
  const mod100 = n % 100;
  let word: string;
  if (mod100 >= 11 && mod100 <= 14) {
    word = "позиций";
  } else if (mod10 === 1) {
    word = "позиция";
  } else if (mod10 >= 2 && mod10 <= 4) {
    word = "позиции";
  } else {
    word = "позиций";
  }
  return `${count} ${word}`;
}
