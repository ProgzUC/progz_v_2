import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import "../../../pagesStudent/components/LiveClassReminder/LiveClassReminder.css";
import { useTrainerBootstrap } from "../../../hooks/useTrainerBootstrap";
import { useTrainerBatches } from "../../../hooks/useBatches";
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
  BiLinkExternal,
} from "react-icons/bi";
import {
  CLASS_TZ,
  ensureClassTiming,
  formatClassScheduleLabel,
  getClassWindowEndMs,
  resolveClassInstant,
} from "../../../pagesStudent/utils/formatNextClass";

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

const MINIMIZED_KEY = "progz_trainer_live_minimized";
const DISMISS_PREFIX = "progz_trainer_live_dismissed:";

function istDayKey(value) {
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
}

export default function TrainerLiveClassReminder() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data } = useTrainerBootstrap();
  const { data: batchesData } = useTrainerBatches();
  const onClassroomPage = /\/classroom\/?$|\/classroom\//.test(location.pathname);

  const classInfo = useMemo(() => {
    const withTiming = (c) => {
      if (!c) return null;
      const classTiming = ensureClassTiming(c.classTiming, c.timing);
      return { ...c, classTiming };
    };

    // Always rank by IST schedule instant — never trust raw nextClassAt alone for "today"
    const resolvedStart = (c) =>
      resolveClassInstant(
        c?.nextClassAt,
        c?.classTiming,
        c?.daysOfWeek,
        c?.timing
      );

    const startMs = (c) => {
      const instant = resolvedStart(c);
      return instant ? instant.getTime() : Number.POSITIVE_INFINITY;
    };

    const windowEndMsFor = (c) =>
      getClassWindowEndMs(
        c?.nextClassAt,
        c?.classTiming?.endTime,
        CLASS_TZ,
        ensureClassTiming(c?.classTiming, c?.timing),
        c?.daysOfWeek
      );

    // LIVE only when resolved schedule start is today (IST) and still in window
    const isTrulyLiveToday = (c) => {
      if (!c) return false;
      const start = resolvedStart(c);
      if (!start || !isToday(start)) return false;
      const endMs = windowEndMsFor(c);
      if (endMs != null && Date.now() > endMs) return false;
      if (c.isLiveSession) return true;
      return start.getTime() <= Date.now();
    };

    const withResolved = (c) => {
      const timed = withTiming(c);
      if (!timed) return null;
      const start = resolvedStart(timed);
      if (!start) return null;
      return {
        ...timed,
        // Always pin to IST schedule instant — never keep a raw/API ISO that
        // was stored as IST-wall-with-Z (shows 5:56pm as 11:26pm).
        nextClassAt: start.toISOString(),
        _resolvedStartMs: start.getTime(),
      };
    };

    // Bootstrap + My Batches list (same API, different query cache)
    const byId = new Map();
    for (const raw of [
      ...(data?.upcomingClasses || []),
      ...(data?.activeBatches || []),
      ...(batchesData?.activeBatches || []),
      data?.nextClass,
    ]) {
      if (!raw?.batchId) continue;
      const id = String(raw.batchId);
      const prev = byId.get(id);
      if (!prev) {
        byId.set(id, raw);
        continue;
      }
      byId.set(id, {
        ...prev,
        ...raw,
        nextClassAt: raw.nextClassAt || prev.nextClassAt,
        isLiveSession: Boolean(raw.isLiveSession || prev.isLiveSession),
        meetLink: raw.meetLink || prev.meetLink,
        classTiming: raw.classTiming || prev.classTiming,
        daysOfWeek: raw.daysOfWeek?.length ? raw.daysOfWeek : prev.daysOfWeek,
        timing: raw.timing || prev.timing,
        batchName: raw.batchName || prev.batchName,
        courseName: raw.courseName || prev.courseName,
      });
    }

    const list = [...byId.values()].map(withResolved).filter(Boolean);

    const liveFirst = list
      .filter(isTrulyLiveToday)
      .slice()
      .sort((a, b) => startMs(a) - startMs(b));
    if (liveFirst[0]) return liveFirst[0];

    // Soonest upcoming by resolved IST schedule (Sun 6 Dec before Fri 11 Dec)
    const upcoming = list.slice().sort((a, b) => startMs(a) - startMs(b));
    return upcoming[0] || null;
  }, [data, batchesData]);

  // Prefer the already-resolved schedule ms so countdown matches the label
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
    const day = istDayKey(classStartAt);
    return day ? `${classInfo.batchId}:${day}` : null;
  }, [classInfo?.batchId, classStartAt]);

  const [isMinimized, setIsMinimized] = useState(
    () => sessionStorage.getItem(MINIMIZED_KEY) === "true"
  );
  const [isDismissed, setIsDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() =>
    classStartAt ? getTimeRemaining(classStartAt) : {
      total: Number.POSITIVE_INFINITY,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    }
  );

  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["trainerBootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["trainerBatches"] });
    };
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
  }, [queryClient]);

  // Only re-open when the scheduled class target changes — not on every route/refetch
  useEffect(() => {
    if (!classTargetKey) {
      setIsDismissed(false);
      return;
    }
    const dismissed =
      sessionStorage.getItem(`${DISMISS_PREFIX}${classTargetKey}`) === "1";
    setIsDismissed(dismissed);
    if (!dismissed) {
      setIsMinimized(false);
      sessionStorage.setItem(MINIMIZED_KEY, "false");
    }
  }, [classTargetKey]);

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
    const tick = () => setTimeLeft(getTimeRemaining(classStartAt));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [classStartAt]);

  // Need a resolvable schedule instant — do not require API nextClassAt alone
  if (!classInfo || !classStartAt || isDismissed || onClassroomPage) {
    return null;
  }

  // Prefer live countdown state; fall back to schedule instant so first paint
  // after data load is not gated on Infinity from the empty initial state.
  const remaining = Number.isFinite(timeLeft.total)
    ? timeLeft
    : getTimeRemaining(classStartAt);
  const msUntilStart = remaining.total;

  const windowEndMs = getClassWindowEndMs(
    classInfo.nextClassAt,
    classInfo.classTiming?.endTime,
    CLASS_TZ,
    ensureClassTiming(classInfo.classTiming, classInfo.timing),
    classInfo.daysOfWeek
  );
  const endMs = windowEndMs != null ? windowEndMs - Date.now() : null;

  const hasActiveSession = Boolean(classInfo.isLiveSession);
  const pastScheduleEnd =
    endMs != null ? endMs < 0 : msUntilStart < -90 * 60 * 1000;
  const scheduleIsToday = isToday(classStartAt);

  // LIVE only on today's schedule window (IST). Never mark tomorrow's class live early.
  const isLiveNow =
    scheduleIsToday &&
    !pastScheduleEnd &&
    (hasActiveSession || msUntilStart <= 0);

  const isStartingSoon =
    !isLiveNow && msUntilStart > 0 && msUntilStart <= 30 * 60 * 1000;

  const isEnded = pastScheduleEnd && msUntilStart < 0;

  if (isEnded) return null;

  // Show next class up to 7 days ahead
  if (!isLiveNow && !isStartingSoon && msUntilStart > 7 * 24 * 60 * 60 * 1000) {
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
      toast.info("No meeting link set for this batch yet.");
      return;
    }
    const link = classInfo.meetLink;
    const markCopied = () => {
      setCopied(true);
      toast.success("Meeting link copied");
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

  const handleJoinClass = (e) => {
    e.stopPropagation();
    if (!classInfo.batchId) {
      toast.info("Batch not found for this class.");
      return;
    }
    navigate(`/trainer-dashboard/batches/${classInfo.batchId}/classroom`);
  };

  const popup = isMinimized ? (
      <aside
        className={`live-reminder-pill trainer-live-reminder ${isLiveNow ? "is-live" : isStartingSoon ? "is-soon" : ""}`}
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
            <>
              Starts in{" "}
              <strong>
                {String(displayTime.minutes).padStart(2, "0")}:
                {String(displayTime.seconds).padStart(2, "0")}
              </strong>
            </>
          ) : (
            <>
              Next Class: <strong>{classInfo.courseName || classInfo.batchName || "Batch"}</strong>
            </>
          )}
        </span>
        <button type="button" className="pill-expand-btn" aria-label="Expand reminder">
          <BiChevronUp />
        </button>
      </aside>
  ) : (
    <aside
      className={`live-class-popup-card trainer-live-reminder ${isLiveNow ? "card-live-now" : isStartingSoon ? "card-starting-soon" : "card-upcoming"}`}
      role="region"
      aria-label="Trainer live class reminder"
    >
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

      <div className="popup-body">
        <h4 className="popup-course-title">
          {classInfo.courseName || "Live Mentorship Session"}
        </h4>
        <p className="popup-batch-name">
          {classInfo.batchName ? `Batch: ${classInfo.batchName}` : "Assigned batch"}
        </p>

        <div className="popup-time-meta">
          <BiTimeFive aria-hidden="true" />
          <span>
            {(() => {
              const label = formatClassScheduleLabel(
                classInfo.nextClassAt,
                classInfo.classTiming,
                classInfo.daysOfWeek,
                classInfo.timing
              );
              if (isToday(classStartAt) && label) {
                return label.replace(/^.*? at /, "Today at ");
              }
              return label;
            })()}
          </span>
        </div>

        {!isLiveNow ? (
          <div className="popup-countdown-grid">
            {displayTime.days > 0 && (
              <div className="countdown-tile">
                <span className="countdown-digit">
                  {String(displayTime.days).padStart(2, "0")}
                </span>
                <span className="countdown-unit">Days</span>
              </div>
            )}
            <div className="countdown-tile">
              <span className="countdown-digit">
                {String(displayTime.hours).padStart(2, "0")}
              </span>
              <span className="countdown-unit">Hours</span>
            </div>
            <div className="countdown-tile">
              <span className="countdown-digit">
                {String(displayTime.minutes).padStart(2, "0")}
              </span>
              <span className="countdown-unit">Mins</span>
            </div>
            <div className="countdown-tile">
              <span className="countdown-digit digit-active">
                {String(displayTime.seconds).padStart(2, "0")}
              </span>
              <span className="countdown-unit">Secs</span>
            </div>
          </div>
        ) : (
          <div className="popup-live-banner">
            <span className="live-banner-ring" />
            <span className="live-banner-text">
              Class is live — open classroom to teach your batch.
            </span>
          </div>
        )}
      </div>

      <div className="popup-footer">
        <button
          type="button"
          className={`popup-btn-join ${isLiveNow ? "btn-glow-pulse" : ""}`}
          onClick={handleJoinClass}
          aria-label={isLiveNow ? "Open live classroom" : "Open classroom"}
        >
          <BiVideo className="join-btn-icon" />
          <span>
            {isLiveNow
              ? "Join Class Now"
              : isStartingSoon
                ? "Ready to Join"
                : "Join Class"}
          </span>
          <BiLinkExternal className="join-btn-ext" aria-hidden="true" />
        </button>

        {classInfo.meetLink && (
          <button
            type="button"
            className="popup-btn-copy"
            onClick={handleCopyLink}
            title="Copy meeting link"
            aria-label="Copy meeting link"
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
