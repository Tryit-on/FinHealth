import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined) return "£0.00";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "£0.00";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(num);
}

export function getTaxYear(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const afterTaxYearStart = month > 4 || (month === 4 && day >= 6);
  const startYear = afterTaxYearStart ? year : year - 1;
  return `${startYear}/${String(startYear + 1).slice(2)}`;
}

export function getTaxYearStart(date: Date = new Date()): Date {
  const taxYear = getTaxYear(date);
  const startYear = parseInt(taxYear.split("/")[0]);
  return new Date(startYear, 3, 6); // April 6
}

export function getTaxYearEnd(date: Date = new Date()): Date {
  const taxYear = getTaxYear(date);
  const startYear = parseInt(taxYear.split("/")[0]);
  return new Date(startYear + 1, 3, 5); // April 5 next year
}

export function daysUntilTaxYearEnd(date: Date = new Date()): number {
  const end = getTaxYearEnd(date);
  return Math.ceil((end.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}
