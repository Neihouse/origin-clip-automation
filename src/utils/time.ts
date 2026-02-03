import { DateTime } from 'luxon';

export function nowIso(tz: string) {
  return DateTime.now().setZone(tz).toISO();
}

export function monthTargetFromArg(monthArg?: string, tz = 'UTC') {
  if (!monthArg) {
    return DateTime.now().setZone(tz).toFormat('yyyy-LL');
  }
  if (!/^\d{4}-\d{2}$/.test(monthArg)) {
    throw new Error(`Invalid month format: ${monthArg}. Expected YYYY-MM`);
  }
  return monthArg;
}

export function endOfMonthDate(monthTarget: string, tz: string) {
  const [yearStr, monthStr] = monthTarget.split('-');
  const dt = DateTime.fromObject({
    year: Number(yearStr),
    month: Number(monthStr),
    day: 1,
    zone: tz
  }).endOf('month');
  return dt;
}

export function parseSlot(slot: string) {
  const parts = slot.trim().split(/\s+/);
  if (parts.length !== 2) {
    throw new Error(`Invalid schedule slot: ${slot}`);
  }
  const day = parts[0].toUpperCase();
  const time = parts[1];
  const [hourStr, minuteStr] = time.split(':');
  return {
    day,
    hour: Number(hourStr),
    minute: Number(minuteStr)
  };
}

const DayMap: Record<string, number> = {
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
  SUN: 7
};

export function dayToLuxonWeekday(day: string) {
  const value = DayMap[day];
  if (!value) {
    throw new Error(`Invalid weekday: ${day}`);
  }
  return value;
}
