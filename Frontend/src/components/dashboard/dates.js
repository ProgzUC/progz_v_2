const TZ = "Asia/Kolkata";
const DAY_MS = 24 * 60 * 60 * 1000;

const keyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD of an instant in India time. */
export const dayKey = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : keyFormat.format(date);
};

/** Monday to Sunday of the current week in India time. */
export const currentWeek = (now = new Date()) => {
  const todayKey = dayKey(now);
  // Noon UTC keeps the calendar date stable while stepping through days.
  const noon = new Date(`${todayKey}T12:00:00Z`);
  const fromMonday = (noon.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(noon.getTime() + (index - fromMonday) * DAY_MS);
    const key = date.toISOString().slice(0, 10);
    const named = (weekday) => date.toLocaleDateString("en-US", { timeZone: "UTC", weekday });
    return {
      key,
      weekday: named("short"),
      weekdayLong: named("long"),
      day: date.getUTCDate(),
      isToday: key === todayKey,
      isPast: key < todayKey,
    };
  });
};

/** True when the batch meets on that day and the day is inside its date range. */
export const batchMeetsOn = (batch, day) =>
  (batch.daysOfWeek || []).includes(day.weekdayLong) &&
  (!batch.startDate || dayKey(batch.startDate) <= day.key) &&
  (!batch.endDate || dayKey(batch.endDate) >= day.key);

export const formatDay = (value) =>
  new Date(value).toLocaleDateString("en-IN", { timeZone: TZ, day: "numeric", month: "long" });

export const formatClock = (value) =>
  new Date(value).toLocaleTimeString("en-IN", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

export const greeting = (now = new Date()) => {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(now)
  );
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
