import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import "./LiveClassReminder.css";
import { useStudentCourses, useStudentBatches } from "../../../hooks/useStudentCourses";
import { toast } from "react-toastify";
import {
  BiVideo,
  BiTimeFive,
  BiCalendar,
  BiCopy,
  BiX,
  BiMinus,
  BiChevronUp,
  BiBroadcast,
  BiCheck,
} from "react-icons/bi";
import {
  CLASS_TZ,
  ensureClassTiming,
  formatClassScheduleLabel,
  getClassWindowEndMs,
  resolveClassInstant,
} from "../../utils/formatNextClass";

const UPCOMING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
/** Trainer may open classroom a bit early — only then treat as LIVE before start */
const EARLY_LIVE_MS = 15 * 60 * 1000;
const MINIMIZED_KEY = "progz_live_minimized_v3";
const DISMISS_PREFIX = "progz_live_dismissed_v3:";
const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a newly created batch is spotlighted ahead of older batches */
const NEW_BATCH_WINDOW_MS = DAY_MS;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function istDayKey(value) {
  if (value == null || value === "") return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLASS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Batch creation time, read from the Mongo ObjectId when createdAt is absent. */
function batchCreatedMs(batch) {
  const created = batch?.createdAt ? new Date(batch.createdAt).getTime() : NaN;
  if (Number.isFinite(created)) return created;
  const id = String(batch?.batchId || "");
  return /^[a-f\d]{24}$/i.test(id) ? parseInt(id.slice(0, 8), 16) * 1000 : 0;
}

const newestFirst = (a, b) =>
  b._createdMs - a._createdMs || String(b.batchId).localeCompare(String(a.batchId));

/** True when no scheduled class of this batch has finished since it was created. */
function isFirstClassSinceCreation(batch) {
  const durationMs = batch._windowEndMs - batch._resolvedStartMs;
  const days = batch.daysOfWeek?.length ? batch.daysOfWeek : WEEKDAYS;
  for (let i = 1; i <= 7; i++) {
    const prevStart = batch._resolvedStartMs - i * DAY_MS;
    if (prevStart + durationMs <= batch._createdMs) return true;
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: CLASS_TZ, weekday: "long" }).format(prevStart);
    if (days.includes(weekday)) return false;
  }
  return true;
}

// Helper: Calculate diff and format components
function getTimeRemaining(targetDate) {
  const total = new Date(targetDate).getTime() - Date.now();
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));

  return {
    total,
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
    seconds: Math.max(0, seconds),
  };
}

// Helper: Check if date is today in Asia/Kolkata
function isToday(value) {
  if (!value) return false;
  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return false;
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: CLASS_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(date) === fmt.format(new Date());
  } catch {
    return false;
  }
}

export default function LiveClassReminder() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data, isSuccess: coursesOk } = useStudentCourses();
  const { data: batchesData, isSuccess: batchesOk, isError: batchesFailed } = useStudentBatches();
  const onClassroomPage = /\/classroom\//.test(location.pathname);
  const [refreshTick, setRefreshTick] = useState(0);

  // Popup only: pick a class from My Batches (same list as the cards),
  // then enrich names/meet from enrolled courses. Do not trust courses-only nextClass.
  const classInfo = useMemo(() => {
    const batchRows = batchesData?.activeBatches || [];
    const courseRows = data?.enrolledCourses || [];
    const byId = new Map();

    // 1) Primary source = my-batches (matches card "Next class" rows)
    for (const raw of batchRows) {
      const id = String(raw?.batchId || raw?._id || raw?.id || "");
      if (!id) continue;
      byId.set(id, { ...raw, batchId: id });
    }

    // 2) Enrich / fill gaps from enrolled courses + API nextClass
    for (const raw of [...courseRows, data?.nextClass]) {
      if (!raw) continue;
      const id = String(raw.batchId || raw._id || raw.id || "");
      if (!id) continue;
      const prev = byId.get(id);
      if (!prev) {
        // Only add enrollment-only batches when my-batches hasn't loaded yet
        if (!batchRows.length) byId.set(id, { ...raw, batchId: id });
        continue;
      }
      byId.set(id, {
        ...prev,
        meetLink: prev.meetLink || raw.meetLink,
        isLiveSession: Boolean(prev.isLiveSession || raw.isLiveSession),
        courseName:
          prev.courseName ||
          prev.courseNames?.[0] ||
          prev.courses?.[0]?.courseName ||
          raw.courseName ||
          null,
        courseId: prev.courseId || raw.courseId,
        // Prefer my-batches schedule; fill gaps from courses only
        classTiming: prev.classTiming?.startTime ? prev.classTiming : (raw.classTiming || prev.classTiming),
        daysOfWeek: prev.daysOfWeek?.length ? prev.daysOfWeek : raw.daysOfWeek,
        timing: prev.timing || raw.timing,
        nextClassAt: prev.nextClassAt || raw.nextClassAt,
      });
    }

    const list = [];
    for (const raw of byId.values()) {
      const classTiming = ensureClassTiming(raw.classTiming, raw.timing);
      const daysOfWeek = Array.isArray(raw.daysOfWeek) ? raw.daysOfWeek : [];
      const start = resolveClassInstant(
        raw.nextClassAt,
        classTiming,
        daysOfWeek,
        raw.timing
      );
      if (!start) continue;

      // Skip batches whose schedule has already run past their end date
      const batchEndDay = istDayKey(raw.endDate);
      if (batchEndDay && istDayKey(start) > batchEndDay) continue;

      const nextClassAt = start.toISOString();
      const windowEndMs = getClassWindowEndMs(
        nextClassAt,
        classTiming?.endTime,
        CLASS_TZ,
        classTiming,
        daysOfWeek
      );
      const courseNames = (raw.courseNames || []).filter(Boolean);
      list.push({
        ...raw,
        batchId: raw.batchId,
        classTiming,
        daysOfWeek,
        courseName:
          courseNames.join(", ") ||
          raw.courseName ||
          raw.courses?.[0]?.courseName ||
          null,
        nextClassAt,
        _resolvedStartMs: start.getTime(),
        _windowEndMs: windowEndMs ?? start.getTime() + 90 * 60 * 1000,
        _createdMs: batchCreatedMs(raw),
      });
    }
    if (!list.length) return null;

    const now = Date.now();
    const live = list
      .filter((c) => {
        if (!isToday(c._resolvedStartMs)) return false;
        if (now > c._windowEndMs) return false;
        const untilStart = c._resolvedStartMs - now;
        // LIVE only after start, or ≤15 min early when trainer already opened session
        if (untilStart <= 0) return true;
        return Boolean(c.isLiveSession) && untilStart <= EARLY_LIVE_MS;
      })
      .sort(newestFirst);

    // Spotlight a newly created batch until its first class is over
    const newest = list.slice().sort(newestFirst)[0];
    if (
      newest._createdMs &&
      now - newest._createdMs <= NEW_BATCH_WINDOW_MS &&
      newest._resolvedStartMs - now <= UPCOMING_WINDOW_MS &&
      isFirstClassSinceCreation(newest)
    ) {
      return newest;
    }

    // Overlapping live classes: show the most recently created batch
    if (live[0]) return live[0];

    return list.sort((a, b) => a._resolvedStartMs - b._resolvedStartMs || newestFirst(a, b))[0];
    // refreshTick re-evaluates the schedule even when the fetched data is unchanged
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, batchesData, refreshTick]);

  const classStartAt = useMemo(() => {
    if (classInfo?._resolvedStartMs) return new Date(classInfo._resolvedStartMs);
    return resolveClassInstant(
      classInfo?.nextClassAt,
      classInfo?.classTiming,
      classInfo?.daysOfWeek,
      classInfo?.timing
    );
  }, [
    classInfo?._resolvedStartMs,
    classInfo?.nextClassAt,
    classInfo?.classTiming,
    classInfo?.daysOfWeek,
    classInfo?.timing,
  ]);

  const classTargetKey = useMemo(() => {
    if (!classInfo?.batchId || !classStartAt) return null;
    try {
      const day = new Intl.DateTimeFormat("en-CA", {
        timeZone: CLASS_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(classStartAt);
      // Include start clock so a batch schedule update clears stale dismiss/minimize
      const startHm = classInfo.classTiming?.startTime || String(classStartAt.getTime());
      return `${classInfo.batchId}:${day}:${startHm}`;
    } catch {
      return null;
    }
  }, [classInfo?.batchId, classInfo?.classTiming?.startTime, classStartAt]);

  // UI state
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() =>
    classStartAt
      ? getTimeRemaining(classStartAt)
      : { total: Number.POSITIVE_INFINITY, days: 0, hours: 0, minutes: 0, seconds: 0 }
  );

  // Keep schedules fresh (batch update from admin must show up here)
  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
      queryClient.invalidateQueries({ queryKey: ["studentBatches"] });
      setRefreshTick((t) => t + 1);
    };
    refresh();
    const timer = setInterval(refresh, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [queryClient]);

  // Persist dismiss per batch+class-day (v3 keys — ignore old mistaken dismiss)
  useEffect(() => {
    if (!classTargetKey) {
      setIsDismissed(false);
      setIsMinimized(false);
      return;
    }
    const dismissed =
      sessionStorage.getItem(`${DISMISS_PREFIX}${classTargetKey}`) === "1";
    setIsDismissed(dismissed);
    setIsMinimized(
      !dismissed && sessionStorage.getItem(MINIMIZED_KEY) === classTargetKey
    );
  }, [classTargetKey]);

  // Update countdown every second (IST schedule instant, not raw API UTC wall-clock)
  useEffect(() => {
    if (!classStartAt) {
      setTimeLeft({
        total: Number.POSITIVE_INFINITY,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
      });
      return;
    }

    const tick = () => {
      setTimeLeft(getTimeRemaining(classStartAt));
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [classStartAt]);

  // Wait for my-batches when possible so popup matches the batch cards
  const dataReady = batchesOk || Boolean(batchesData) || (batchesFailed && coursesOk);
  if (!dataReady || !classInfo || !classStartAt || isDismissed || onClassroomPage) {
    return null;
  }

  const remaining = Number.isFinite(timeLeft.total)
    ? timeLeft
    : getTimeRemaining(classStartAt);
  const msUntilStart = remaining.total;

  const windowEndMs = getClassWindowEndMs(
    classInfo.nextClassAt,
    classInfo.classTiming?.endTime,
    CLASS_TZ,
    classInfo.classTiming,
    classInfo.daysOfWeek
  );
  const endMs = windowEndMs != null ? windowEndMs - Date.now() : null;

  const hasActiveSession = Boolean(classInfo.isLiveSession);
  const pastScheduleEnd =
    endMs != null ? endMs < 0 : msUntilStart < -90 * 60 * 1000;
  const scheduleIsToday = isToday(classStartAt);

  // LIVE only after scheduled start (or ≤15 min early if trainer already opened)
  const isLiveNow =
    scheduleIsToday &&
    !pastScheduleEnd &&
    (msUntilStart <= 0 ||
      (hasActiveSession && msUntilStart <= EARLY_LIVE_MS));

  // Starting soon: within next 30 minutes of the next class
  const isStartingSoon =
    !isLiveNow && msUntilStart > 0 && msUntilStart <= 30 * 60 * 1000;

  // Hide after class end — even if a stale session was left open
  const isEnded = pastScheduleEnd && msUntilStart < 0;

  if (isEnded) return null;
  // Show next class up to 14 days ahead (match trainer)
  if (!isLiveNow && msUntilStart > UPCOMING_WINDOW_MS) {
    return null;
  }

  const displayTime = Number.isFinite(timeLeft.total) ? timeLeft : remaining;

  const handleMinimize = (e) => {
    e.stopPropagation();
    const next = !isMinimized;
    setIsMinimized(next);
    if (next && classTargetKey) sessionStorage.setItem(MINIMIZED_KEY, classTargetKey);
    else sessionStorage.removeItem(MINIMIZED_KEY);
  };

  const handleDismiss = (e) => {
    e.stopPropagation();
    setIsDismissed(true);
    if (classTargetKey) {
      sessionStorage.setItem(`${DISMISS_PREFIX}${classTargetKey}`, "1");
    }
  };

  const handleCopyLink = (e) => {
    e.stopPropagation();
    if (!classInfo.meetLink) {
      toast.info("Trainer/admin has not shared the Google Meet link yet.");
      return;
    }
    const link = classInfo.meetLink;
    const markCopied = () => {
      setCopied(true);
      toast.success("Google Meet link copied");
      setTimeout(() => setCopied(false), 2000);
    };
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(markCopied).catch(() => {
        toast.info(`Meet link: ${link}`);
      });
    } else {
      toast.info(`Meet link: ${link}`);
    }
  };

  const handleJoinClass = async (e) => {
    e.stopPropagation();

    if (!classInfo.batchId) {
      if (classInfo.meetLink) {
        window.open(classInfo.meetLink, "_blank", "noopener,noreferrer");
        return;
      }
      toast.info("Class is starting! Wait for the trainer to open the classroom.");
      if (classInfo.courseId) {
        navigate(`/student-dashboard/course-details/${classInfo.courseId}`);
      }
      return;
    }

    // Open in-app classroom (marks attendance + Meet). Don't wait on popup alone.
    navigate(`/student-dashboard/classroom/${classInfo.batchId}`);
  };

  const scheduleLabel = (() => {
    const label = formatClassScheduleLabel(
      classInfo.nextClassAt,
      classInfo.classTiming,
      classInfo.daysOfWeek,
      classInfo.timing
    );
    if (scheduleIsToday && label) return label.replace(/^.*? at /, "Today at ");
    return label;
  })();

  // ── MINIMIZED DOCKED PILL VIEW ──
  const popup = isMinimized ? (
      <aside
        className={`live-reminder-pill ${isLiveNow ? "is-live" : isStartingSoon ? "is-soon" : ""}`}
        onClick={handleMinimize}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleMinimize(e)}
        aria-label="Expand live class reminder"
      >
        <span className="reminder-pill-dot" />
        <span className="reminder-pill-title">
          {isLiveNow ? (
            <strong>LIVE NOW</strong>
          ) : isStartingSoon ? (
            <>Starts in <strong>{String(displayTime.minutes).padStart(2, "0")}:{String(displayTime.seconds).padStart(2, "0")}</strong></>
          ) : (
            <>Next Class: <strong>{classInfo.batchName || classInfo.courseName || "Batch"}</strong></>
          )}
        </span>
        <button
          type="button"
          className="pill-expand-btn"
          aria-label="Expand reminder"
        >
          <BiChevronUp />
        </button>
      </aside>
  ) : (
    <aside
      className={`live-class-popup-card ${isLiveNow ? "card-live-now" : isStartingSoon ? "card-starting-soon" : "card-upcoming"}`}
      role="region"
      aria-label="Live Class Countdown and Reminder"
    >
      {/* Top Header Bar */}
      <div className="popup-top-bar">
        <div className="popup-status-badge">
          {isLiveNow ? (
            <>
              <span className="badge-pulse-live" />
              <BiBroadcast className="badge-icon-live" />
              <span>LIVE NOW</span>
            </>
          ) : isStartingSoon ? (
            <>
              <span className="badge-pulse-soon" />
              <BiTimeFive />
              <span>STARTING SOON</span>
            </>
          ) : (
            <>
              <span className="badge-dot-upcoming" />
              <BiCalendar />
              <span>UPCOMING CLASS</span>
            </>
          )}
        </div>

        <div className="popup-actions">
          <button
            type="button"
            className="popup-btn-icon"
            onClick={handleMinimize}
            title="Minimize reminder"
            aria-label="Minimize reminder"
          >
            <BiMinus />
          </button>
          <button
            type="button"
            className="popup-btn-icon"
            onClick={handleDismiss}
            title="Close reminder"
            aria-label="Close reminder"
          >
            <BiX />
          </button>
        </div>
      </div>

      {/* Main Info */}
      <div className="popup-body">
        <h4 className="popup-course-title">
          {classInfo.courseName || "Live Mentorship Session"}
        </h4>
        <p className="popup-batch-name">
          {classInfo.batchName ? `Batch: ${classInfo.batchName}` : "Active Academy Batch"}
        </p>

        {/* Schedule Timing Subtitle */}
        <div className="popup-time-meta">
          <BiTimeFive aria-hidden="true" />
          <span>{scheduleLabel}</span>
        </div>

        {/* Countdown Digits Grid */}
        {!isLiveNow ? (
          <div className="popup-countdown-grid">
            {displayTime.days > 0 && (
              <div className="countdown-tile">
                <span className="countdown-digit">{String(displayTime.days).padStart(2, "0")}</span>
                <span className="countdown-unit">Days</span>
              </div>
            )}
            <div className="countdown-tile">
              <span className="countdown-digit">{String(displayTime.hours).padStart(2, "0")}</span>
              <span className="countdown-unit">Hours</span>
            </div>
            <div className="countdown-tile">
              <span className="countdown-digit">{String(displayTime.minutes).padStart(2, "0")}</span>
              <span className="countdown-unit">Mins</span>
            </div>
            <div className="countdown-tile">
              <span className="countdown-digit digit-active">{String(displayTime.seconds).padStart(2, "0")}</span>
              <span className="countdown-unit">Secs</span>
            </div>
          </div>
        ) : (
          <div className="popup-live-banner">
            <span className="live-banner-ring" />
            <span className="live-banner-text">Session has started! Join your mentor &amp; batch now.</span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="popup-footer">
        <button
          type="button"
          className={`popup-btn-join ${isLiveNow ? "btn-glow-pulse" : ""}`}
          onClick={handleJoinClass}
          aria-label={isLiveNow ? "Join live class now" : "Open class meeting"}
        >
          <BiVideo className="join-btn-icon" />
          <span>
            {isLiveNow
              ? "Join Class Now"
              : isStartingSoon
                ? "Ready to Join"
                : "Join Class"}
          </span>
        </button>

        {classInfo.meetLink && (
          <button
            type="button"
            className="popup-btn-copy"
            onClick={handleCopyLink}
            title="Copy Google Meet link"
            aria-label="Copy Google Meet link"
          >
            {copied ? <BiCheck className="copy-ok" /> : <BiCopy />}
          </button>
        )}
      </div>
    </aside>
  );

  if (typeof document === "undefined") return popup;
  return createPortal(popup, document.body);
}
