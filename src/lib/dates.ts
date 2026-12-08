import { addDays as dfAddDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

/** All dates in the app are local calendar days as 'yyyy-MM-dd' strings. */
export type DateStr = string;

export const toDateStr = (d: Date): DateStr => format(d, 'yyyy-MM-dd');
export const todayStr = (): DateStr => toDateStr(new Date());
export const addDays = (d: DateStr, n: number): DateStr => toDateStr(dfAddDays(parseISO(d), n));
export const daysBetween = (from: DateStr, to: DateStr): number =>
  differenceInCalendarDays(parseISO(to), parseISO(from));
export const maxDate = (a: DateStr, b: DateStr) => (a > b ? a : b);
export const formatShort = (d: DateStr) => format(parseISO(d), 'EEE MMM d');

export const QUART_IN_L = 0.946353;
export const quartsToL = (q: number) => q * QUART_IN_L;
export const lToQuarts = (l: number) => l / QUART_IN_L;
