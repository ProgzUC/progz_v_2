const CLASS_TZ = "Asia/Kolkata";

/** Format a class start instant in India time (e.g. "Fri, 4 Dec, 5:56 pm IST"). */
export function formatNextClass(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.toLocaleString("en-IN", {
        timeZone: CLASS_TZ,
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    })} IST`;
}

/** Format an ISO instant as clock time in India (e.g. "5:56 pm"). */
export function formatClassClock(iso) {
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
 * Format HH:mm or "h:mm AM/PM" schedule strings for display (12h, Asia/Kolkata label).
 * Does not convert zones — batch classTiming is already stored as IST wall clock.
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
    let hour = Number(match[1]);
    const minute = match[2];
    const mer = hour >= 12 ? "pm" : "am";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minute} ${mer}`;
}

/**
 * End of today's class window from nextClassAt + classTiming.endTime (Asia/Kolkata).
 * Returns epoch ms, or null if unknown.
 */
export function getClassWindowEndMs(nextClassAt, endTimeHm, timeZone = CLASS_TZ) {
    if (!nextClassAt || !endTimeHm) return null;
    try {
        const start = new Date(nextClassAt);
        if (Number.isNaN(start.getTime())) return null;

        const raw = String(endTimeHm).trim();
        let hour;
        let minute;
        const ampm = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (ampm) {
            hour = Number(ampm[1]);
            minute = Number(ampm[2]);
            const mer = ampm[3].toUpperCase();
            if (mer === "PM" && hour !== 12) hour += 12;
            if (mer === "AM" && hour === 12) hour = 0;
        } else {
            const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
            if (!match) return null;
            hour = Number(match[1]);
            minute = Number(match[2]);
        }
        if (hour > 23 || minute > 59) return null;

        // Interpret end HH:mm on the same calendar day as start, in class TZ
        const startParts = new Intl.DateTimeFormat("en-GB", {
            timeZone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
        }).formatToParts(start);
        const map = {};
        for (const p of startParts) {
            if (p.type !== "literal") map[p.type] = p.value;
        }

        // Build UTC guess then correct against Intl (same approach as backend)
        let guess = new Date(
            Date.UTC(
                Number(map.year),
                Number(map.month) - 1,
                Number(map.day),
                hour,
                minute,
                0
            )
        );
        for (let i = 0; i < 3; i++) {
            const parts = new Intl.DateTimeFormat("en-GB", {
                timeZone,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
            }).formatToParts(guess);
            const pm = {};
            for (const p of parts) {
                if (p.type !== "literal") pm[p.type] = p.value;
            }
            const asUtc = Date.UTC(
                Number(pm.year),
                Number(pm.month) - 1,
                Number(pm.day),
                Number(pm.hour),
                Number(pm.minute),
                Number(pm.second || 0)
            );
            const wanted = Date.UTC(
                Number(map.year),
                Number(map.month) - 1,
                Number(map.day),
                hour,
                minute,
                0
            );
            guess = new Date(guess.getTime() + (wanted - asUtc));
        }

        if (guess.getTime() <= start.getTime()) {
            guess = new Date(guess.getTime() + 24 * 60 * 60 * 1000);
        }
        return guess.getTime();
    } catch {
        return null;
    }
}

export { CLASS_TZ };
