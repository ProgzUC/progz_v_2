import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import "./LiveClassReminder.css";
import { useStudentCourses, useStudentBatches } from "../../../hooks/useStudentCourses";
import { useJoinClass } from "../../../hooks/useClassSession";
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
const MINIMIZED_KEY = "progz_live_minimized_v3";
const DISMISS_PREFIX = "progz_live_dismissed_v3:";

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
  const { data: batchesData, isSuccess: batchesOk } = useStudentBatches();
  const joinClassMutation = useJoinClass();
  const onClassroomPage = /\/classroom\//.test(location.pathname);

  // Popup only: pick soonest class from My Batches (same list as the cards),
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
        // Prefer batch schedule fields already on prev (from my-batches)
        classTiming: prev.classTiming || raw.classTiming,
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
      list.push({
        ...raw,
        batchId: raw.batchId,
        classTiming,
        daysOfWeek,
        courseName:
          raw.courseName ||
          raw.courseNames?.[0] ||
          raw.courses?.[0]?.courseName ||
          null,
        nextClassAt: start.toISOString(),
        _resolvedStartMs: start.getTime(),
      });
    }
    if (!list.length) return null;

    const now = Date.now();
    const live = list
      .filter((c) => {
        if (!isToday(c._resolvedStartMs)) return false;
        const endMs = getClassWindowEndMs(
          c.nextClassAt,
          c.classTiming?.endTime,
          CLASS_TZ,
          c.classTiming,
          c.daysOfWeek
        );
        if (endMs != null && now > endMs) return false;
        return c.isLiveSession || c._resolvedStartMs <= now;
      })
      .sort((a, b) => a._resolvedStartMs - b._resolvedStartMs);
    if (live[0]) return live[0];

    return list.sort((a, b) => a._resolvedStartMs - b._resolvedStartMs)[0];
  }, [data, batchesData]);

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
      return `${classInfo.batchId}:${day}`;
    } catch {
      return null;
    }
  }, [classInfo?.batchId, classStartAt]);

  // UI state
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() =>
    classStartAt
      ? getTimeRemaining(classStartAt)
      : { total: Number.POSITIVE_INFINITY, days: 0, hours: 0, minutes: 0, seconds: 0 }
  );

  // Keep schedules fresh
  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
      queryClient.invalidateQueries({ queryKey: ["studentBatches"] });
    };
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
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
      !dismissed && sessionStorage.getItem(MINIMIZED_KEY) === "true"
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
  const dataReady = batchesOk || coursesOk;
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

  // LIVE only on the scheduled class day (IST) — never mark Sunday live on Saturday
  const isLiveNow =
    scheduleIsToday &&
    !pastScheduleEnd &&
    (hasActiveSession || msUntilStart <= 0);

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
    sessionStorage.setItem(MINIMIZED_KEY, String(next));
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

    if (joinClassMutation.isPending) return;

    try {
      // Marks attendance via logged-in student JWT, then opens Google Meet
      const result = await joinClassMutation.mutateAsync(classInfo.batchId);
      const link = result?.meetLink || classInfo.meetLink;
      if (link) {
        window.open(link, "_blank", "noopener,noreferrer");
      } else {
        toast.info("Google Meet link is not available yet.");
      }
      if (result?.status) {
        toast.success(`Marked ${result.status}`);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not join class"
      );
    }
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
          disabled={joinClassMutation.isPending}
          aria-label={isLiveNow ? "Join live class now" : "Open class meeting"}
        >
          <BiVideo className="join-btn-icon" />
          <span>
            {joinClassMutation.isPending
              ? "Joining..."
              : isLiveNow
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
