import { DateTime } from 'luxon';
import { dayToLuxonWeekday, endOfMonthDate, parseSlot } from '../utils/time.js';

export type ScheduleSlot = {
  scheduledTime: string;
};

export function computeScheduleSlots(options: {
  monthTarget: string;
  timezone: string;
  fallbackSlots: string[];
  blackoutDates: string[];
  nowIso: string;
}) {
  const { monthTarget, timezone, fallbackSlots, blackoutDates, nowIso } = options;
  const endOfMonth = endOfMonthDate(monthTarget, timezone);
  const start = DateTime.fromISO(nowIso).setZone(timezone);
  const blackoutSet = new Set(blackoutDates);

  const slots: ScheduleSlot[] = [];
  for (const slot of fallbackSlots) {
    const parsed = parseSlot(slot);
    const weekday = dayToLuxonWeekday(parsed.day);
    let cursor = start;

    // move to next occurrence of weekday
    const delta = (weekday - cursor.weekday + 7) % 7;
    cursor = cursor.plus({ days: delta }).set({ hour: parsed.hour, minute: parsed.minute, second: 0, millisecond: 0 });
    if (cursor < start) {
      cursor = cursor.plus({ days: 7 });
    }

    while (cursor <= endOfMonth) {
      const dateKey = cursor.toFormat('yyyy-LL-dd');
      if (!blackoutSet.has(dateKey)) {
        slots.push({ scheduledTime: cursor.toISO() ?? cursor.toString() });
      }
      cursor = cursor.plus({ days: 7 });
    }
  }

  slots.sort((a, b) => new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime());
  return slots;
}
