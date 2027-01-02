const DAY_INDEX = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const DEFAULT_TZ = "Asia/Kolkata";
/** Fallback live window after start when endTime is missing (matches FE popup). */
const DEFAULT_LIVE_WINDOW_MS = 90 * 60 * 1000;
/** Extra time after scheduled class end so overtime teaching is not auto-closed. */
export const LIVE_OVERTIME_GRACE_MS = 3 * 60 * 60 * 1000;

const zonedParts = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timeZone || DEFAULT_TZ,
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
  if (map.hour === "24") map.hour = "00";
  return map;
};

/**
 * Build a Date for yyyy-mm-dd + HH:mm in a given IANA timezone.
 */
const zonedDateTimeToUtc = (year, month, day, hour, minute, timeZone) => {
  const tz = timeZone || DEFAULT_TZ;
  // Approximate with iterative correction against Intl parts
  let guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  for (let i = 0; i < 3; i++) {
    const parts = zonedParts(guess, tz);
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

/** Inclusive start and exclusive end of the current India calendar day. */
export function istDayRange(now = new Date()) {
  const parts = zonedParts(now, DEFAULT_TZ);
  const start = zonedDateTimeToUtc(
    Number(parts.year),
    Number(parts.month),
    Number(parts.day),
    0,
    0,
    DEFAULT_TZ
  );
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

/**
 * Next (or currently live) class Date for a batch schedule.
 * Returns today's start while the session is still within endTime / live window,
 * so student "Join class" popup stays visible during class.
 * Pass `{ skipToday: true }` after today's class has been ended so the next session is returned.
 */
export function getNextClassDate(daysOfWeek, classTiming, options = {}) {
  const days = Array.isArray(daysOfWeek) ? daysOfWeek : [];
  if (!days.length) return null;

  const start = parseHm(classTiming?.startTime);
  if (!start) return null;

  const end = parseHm(classTiming?.endTime);
  // Class schedule is always India Standard Time (ignore stale/wrong stored zones)
  const tz = DEFAULT_TZ;
  const now = options.now instanceof Date ? options.now : new Date();
  const skipToday = Boolean(options.skipToday);
  const nowParts = zonedParts(now, tz);
  const todayIndex = DAY_INDEX[nowParts.weekday];

  // i=0..7 covers the rest of this week and the same weekday next week
  // (needed when today's class already ended and the batch meets only once a week).
  for (let i = 0; i <= 7; i++) {
    if (skipToday && i === 0) continue;
    const dayIndex = (todayIndex + i) % 7;
    const dayName = Object.keys(DAY_INDEX).find((key) => DAY_INDEX[key] === dayIndex);
    if (!days.includes(dayName)) continue;

    const baseParts =
      i === 0
        ? nowParts
        : (() => {
            const probe = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
            return zonedParts(probe, tz);
          })();

    const startAt = zonedDateTimeToUtc(
      Number(baseParts.year),
      Number(baseParts.month),
      Number(baseParts.day),
      start.hour,
      start.minute,
      tz
    );

    let liveUntil;
    if (end) {
      liveUntil = zonedDateTimeToUtc(
        Number(baseParts.year),
        Number(baseParts.month),
        Number(baseParts.day),
        end.hour,
        end.minute,
        tz
      );
      // Overnight class (end before start) → end next calendar day
      if (liveUntil <= startAt) {
        liveUntil = new Date(liveUntil.getTime() + 24 * 60 * 60 * 1000);
      }
    } else {
      liveUntil = new Date(startAt.getTime() + DEFAULT_LIVE_WINDOW_MS);
    }

    // Upcoming, or still in the live window for today's session
    if (now < liveUntil) {
      return startAt;
    }
  }

  return null;
}

/**
 * End of the live window for a session start + batch classTiming.
 */
export function getLiveWindowEnd(sessionStart, classTiming) {
  const startAt = sessionStart instanceof Date ? sessionStart : new Date(sessionStart);
  if (Number.isNaN(startAt.getTime())) return null;

  const end = parseHm(classTiming?.endTime);
  const tz = DEFAULT_TZ;

  if (!end) {
    return new Date(startAt.getTime() + DEFAULT_LIVE_WINDOW_MS);
  }

  const parts = zonedParts(startAt, tz);
  let liveUntil = zonedDateTimeToUtc(
    Number(parts.year),
    Number(parts.month),
    Number(parts.day),
    end.hour,
    end.minute,
    tz
  );
  if (liveUntil <= startAt) {
    liveUntil = new Date(liveUntil.getTime() + 24 * 60 * 60 * 1000);
  }
  return liveUntil;
}

/**
 * True while an open ClassSession is still inside the schedule window
 * plus overtime grace. Trainer End Class still closes it immediately.
 * Stale leftover sessions after grace, or from a previous window, are NOT live.
 */
export function isSessionCurrentlyLive(session, classTiming, now = new Date()) {
  if (!session || session.endTime) return false;
  const startAt = session.startTime ? new Date(session.startTime) : null;
  if (!startAt || Number.isNaN(startAt.getTime())) return false;
  if (now < startAt) return false;

  const liveUntil = getLiveWindowEnd(startAt, classTiming);
  if (!liveUntil) return now - startAt < DEFAULT_LIVE_WINDOW_MS + LIVE_OVERTIME_GRACE_MS;
  return now.getTime() <= liveUntil.getTime() + LIVE_OVERTIME_GRACE_MS;
}

export { parseHm as parseClassHm, zonedParts as classZonedParts, DEFAULT_LIVE_WINDOW_MS };
