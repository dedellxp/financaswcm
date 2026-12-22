import type { ExpenseType } from '../types/finance';

export const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(value: number): string {
  return brlFormatter.format(Number.isFinite(value) ? value : 0);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function buildClampedISODate(year: number, month1Based: number, day: number): string {
  const safeMonth = Math.min(12, Math.max(1, Math.trunc(month1Based)));
  const maxDay = getDaysInMonth(year, safeMonth);
  const safeDay = Math.min(maxDay, Math.max(1, Math.trunc(day)));
  return `${year}-${pad2(safeMonth)}-${pad2(safeDay)}`;
}

export function parseISODate(iso: string): { year: number; month: number; day: number } {
  const parts = iso.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }
  return { year: parts[0], month: parts[1], day: parts[2] };
}

export function formatDateBR(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const { year, month, day } = parseISODate(iso);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/**
 * Computes day difference between dueDate and today (local calendar day).
 * Positive: days remaining until due.
 * Zero: due today.
 * Negative: days overdue.
 */
export function getDaysDifferenceFromToday(isoDate: string): number {
  const { year, month, day } = parseISODate(isoDate);
  const target = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

export function addMonthsPreservingDay(
  isoDate: string,
  monthsToAdd: number,
  preferredDay?: number
): { nextDate: string; nextDay: number; nextMonth: number } {
  const { year, month, day } = parseISODate(isoDate);
  const targetDay = preferredDay ?? day;
  const zeroBasedMonth = month - 1 + monthsToAdd;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonth = ((zeroBasedMonth % 12) + 12) % 12 + 1;
  const nextDate = buildClampedISODate(targetYear, targetMonth, targetDay);
  return {
    nextDate,
    nextDay: targetDay,
    nextMonth: targetMonth,
  };
}

export function getRecurrenceMonths(type: ExpenseType): number {
  switch (type) {
    case 'Mensal':
      return 1;
    case 'Trimestral':
      return 3;
    case 'Semestral':
      return 6;
    case 'Anual':
      return 12;
    case 'Única':
    default:
      return 0;
  }
}

export function parseCurrencyInput(raw: string): number {
  const cleaned = raw.trim().replace(/\s/g, '');
  if (!cleaned) return NaN;
  // Support Brazilian format "1.234,56" or plain "1234.56" / "1234,56"
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    return Number(normalized);
  }
  return Number(cleaned);
}

export function formatHeaderClock(date: Date): string {
  const weekday = WEEKDAYS_SHORT_PT[date.getDay()];
  const day = pad2(date.getDate());
  const month = MONTHS_SHORT_PT[date.getMonth()];
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${weekday}, ${day} ${month} ${year} · ${hours}:${minutes}:${seconds}`;
}
