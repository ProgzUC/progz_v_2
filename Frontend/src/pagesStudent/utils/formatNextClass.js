const CLASS_TZ = "Asia/Kolkata";

const DAY_INDEX = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const zonedParts = (date, timeZone = CLASS_TZ) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    // Avoid hour "24" from h24 cycle — breaks IST wall-clock math
    hourCycle: "h23",
  }).formatToParts(date);
  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  // Normalize rare "24:xx" → "00:xx"
  if (map.hour === "24") map.hour = "00";
  return map;
};

/** Build a Date for yyyy-mm-dd + HH:mm as Asia/Kolkata wall clock → UTC instant */
const zonedDateTimeToUtc = (year, month, day, hour, minute, timeZone = CLASS_TZ) => {
  let guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  for (let i = 0; i < 3; i++) {
    const parts = zonedParts(guess, timeZone);
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second || 0)
    );
    const wanted = Date.UTC(year, month - 1, day, hour, minute, 0);
    guess = new Date(guess.getTime() + (wanted - asUtc));
  }
  return guess;
};

const parseHm = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const ampm = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = Number(ampm[2]);
    const mer = ampm[3].toUpperCase();
    if (mer === "PM" && hour !== 12) hour += 12;
    if (mer === "AM" && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) return null;
    return { hour, minute };
  }

  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
};

/**
 * Re-align an API nextClassAt instant to the batch's IST start HH:mm
 * on the same India calendar day (fixes 10:00 stored as UTC → 3:30 pm IST).
 */
export function alignNextClassToSchedule(iso, classTiming) {
  if (!iso) return null;
  const start = parseHm(classTiming?.startTime);
  if (!start) {
    const fallback = new Date(iso);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const base = new Date(iso);
  if (Number.isNaN(base.getTime())) return null;
  const parts = zonedParts(base, CLASS_TZ);
  return zonedDateTimeToUtc(
    Number(parts.year),
    Number(parts.month),
    Number(parts.day),
    start.hour,
    start.minute,
    CLASS_TZ
  );
}

const ALL_WEEKDAYS = Object.keys(DAY_INDEX);

const istDayKey = (value) => {
  if (!value) return "";
  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: CLASS_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
};

/** Compute next/live class instant from days + classTiming (IST). */
export function getNextClassAtFromSchedule(daysOfWeek, classTiming, options = {}) {
  // Older APIs sometimes omit daysOfWeek — fall back to every day so we still
  // advance past today's ended window instead of sticking on a stale ISO.
  const days =
    Array.isArray(daysOfWeek) && daysOfWeek.length ? daysOfWeek : ALL_WEEKDAYS;
  const start = parseHm(classTiming?.startTime);
  if (!start) return null;

  const end = parseHm(classTiming?.endTime);
  const now = options.now instanceof Date ? options.now : new Date();
  const skipToday = Boolean(options.skipToday);
  const nowParts = zonedParts(now, CLASS_TZ);
  const todayIndex = DAY_INDEX[nowParts.weekday];

  for (let i = 0; i <= 7; i++) {
    if (skipToday && i === 0) continue;
    const dayIndex = (todayIndex + i) % 7;
    const dayName = Object.keys(DAY_INDEX).find((key) => DAY_INDEX[key] === dayIndex);
    if (!days.includes(dayName)) continue;

    const baseParts =
      i === 0
        ? nowParts
        : zonedParts(new Date(now.getTime() + i * 24 * 60 * 60 * 1000), CLASS_TZ);

    const startAt = zonedDateTimeToUtc(
      Number(baseParts.year),
      Number(baseParts.month),
      Number(baseParts.day),
      start.hour,
      start.minute,
      CLASS_TZ
    );

    let liveUntil;
    if (end) {
      liveUntil = zonedDateTimeToUtc(
        Number(baseParts.year),
        Number(baseParts.month),
        Number(baseParts.day),
        end.hour,
        end.minute,
        CLASS_TZ
      );
      if (liveUntil <= startAt) {
        liveUntil = new Date(liveUntil.getTime() + 24 * 60 * 60 * 1000);
      }
    } else {
      liveUntil = new Date(startAt.getTime() + 90 * 60 * 1000);
    }

    if (now < liveUntil) return startAt;
  }

  return null;
}

/**
 * Normalize classTiming from API object or "10:00 - 11:00 Asia/Kolkata" timing string.
 */
export function ensureClassTiming(classTiming, timingStr) {
  if (classTiming?.startTime) {
    return {
      startTime: classTiming.startTime,
      endTime: classTiming.endTime || null,
      timezone: classTiming.timezone || CLASS_TZ,
    };
  }
  const match = String(timingStr || "").match(
    /(\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?)\s*[-–]\s*(\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?)/
  );
  if (!match) return classTiming || null;
  return {
    startTime: match[1].trim(),
    endTime: match[2].trim(),
    timezone: CLASS_TZ,
  };
}

/**
 * Prefer schedule-based IST instant; fall back to aligning API nextClassAt.
 * When today's class was ended, skip that slot so the popup moves to the next class.
 * If the API already advanced to a later India day, trust that date.
 */
export function resolveClassInstant(nextClassAt, classTiming, daysOfWeek, timingStr, options = {}) {
  const timing = ensureClassTiming(classTiming, timingStr);
  const skipToday = Boolean(options.skipToday || options.classEndedToday);
  const fromSchedule = getNextClassAtFromSchedule(daysOfWeek, timing, { skipToday });
  const aligned = alignNextClassToSchedule(nextClassAt, timing);

  if (fromSchedule && aligned) {
    const scheduleDay = istDayKey(fromSchedule);
    const apiDay = istDayKey(aligned);
    if (apiDay && scheduleDay && apiDay > scheduleDay) return aligned;
    return fromSchedule;
  }
  if (fromSchedule) return fromSchedule;
  if (aligned) return aligned;

  if (!nextClassAt) return null;
  const raw = new Date(nextClassAt);
  return Number.isNaN(raw.getTime()) ? null : raw;
}

/** Format a class start instant in India time (e.g. "Fri, 4 Dec, 10:00 am IST"). */
export function formatNextClass(iso, classTiming, daysOfWeek, timingStr, options = {}) {
  const timing = ensureClassTiming(classTiming, timingStr);
  const instant = resolveClassInstant(iso, timing, daysOfWeek, timingStr, options);
  if (!instant) return "";

  if (timing?.startTime) {
    const datePart = instant.toLocaleDateString("en-IN", {
      timeZone: CLASS_TZ,
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    return `${datePart}, ${formatScheduleHm(timing.startTime)} IST`;
  }

  return `${instant.toLocaleString("en-IN", {
    timeZone: CLASS_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })} IST`;
}

/** Format an ISO instant as clock time in India (e.g. "10:00 am"). */
export function formatClassClock(iso, classTiming) {
  if (classTiming?.startTime) return formatScheduleHm(classTiming.startTime);
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", {
    timeZone: CLASS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Popup label: "Sat, 5 Dec at 10:00 am – 11:00 am IST"
 * Times always come from classTiming (IST wall clock).
 */
export function formatClassScheduleLabel(nextClassAt, classTiming, daysOfWeek, timingStr, options = {}) {
  const timing = ensureClassTiming(classTiming, timingStr);
  const instant = resolveClassInstant(nextClassAt, timing, daysOfWeek, timingStr, options);
  if (!instant && !timing?.startTime) return "";

  const when = instant
    ? instant.toLocaleDateString("en-IN", {
        timeZone: CLASS_TZ,
        weekday: "short",
        month: "short",
        day: "numeric",
      })
    : "";

  const startLabel = timing?.startTime
    ? formatScheduleHm(timing.startTime)
    : formatClassClock(nextClassAt);
  const endLabel = timing?.endTime ? formatScheduleHm(timing.endTime) : "";

  const range = endLabel ? `${startLabel} – ${endLabel}` : startLabel;
  return when ? `${when} at ${range} IST` : `${range} IST`;
}

/**
 * Format HH:mm or "h:mm AM/PM" schedule strings for display (12h).
 * Batch classTiming is stored as IST wall clock — no zone conversion.
 */
export function formatScheduleHm(value) {
  if (!value) return "";
  const raw = String(value).trim();
  const ampm = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    const hour = Number(ampm[1]);
    const minute = ampm[2];
    const mer = ampm[3].toUpperCase();
    return `${hour}:${minute} ${mer === "AM" ? "am" : "pm"}`;
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return raw;
  const hour = Number(match[1]);
  const minute = match[2];
  const mer = hour >= 12 ? "pm" : "am";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minute} ${mer}`;
}

/**
 * End of class window from schedule (Asia/Kolkata).
 * Returns epoch ms, or null if unknown.
 */
export function getClassWindowEndMs(nextClassAt, endTimeHm, timeZone = CLASS_TZ, classTiming, daysOfWeek, options = {}) {
  const parsed = nextClassAt ? new Date(nextClassAt) : null;
  const startInstant =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed
      : resolveClassInstant(
          nextClassAt,
          classTiming || (endTimeHm ? { endTime: endTimeHm } : null),
          daysOfWeek,
          undefined,
          options
        );
  if (!startInstant) return null;

  const endHm = endTimeHm || classTiming?.endTime;
  if (!endHm) return null;

  try {
    const end = parseHm(endHm);
    if (!end) return null;

    const map = zonedParts(startInstant, timeZone);
    let guess = zonedDateTimeToUtc(
      Number(map.year),
      Number(map.month),
      Number(map.day),
      end.hour,
      end.minute,
      timeZone
    );

    if (guess.getTime() <= startInstant.getTime()) {
      guess = new Date(guess.getTime() + 24 * 60 * 60 * 1000);
    }
    return guess.getTime();
  } catch {
    return null;
  }
}

export { CLASS_TZ };
