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

const MINIMIZED_KEY = "progz_trainer_live_minimized_v3";
const UPCOMING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const EARLY_LIVE_MS = 15 * 60 * 1000;

function getTimeRemaining(targetDate, now = Date.now()) {
  const total = new Date(targetDate).getTime() - now;
  return {
    total,
    days: Math.max(0, Math.floor(total / (1000 * 60 * 60 * 24))),
    hours: Math.max(0, Math.floor((total / (1000 * 60 * 60)) % 24)),
    minutes: Math.max(0, Math.floor((total / (1000 * 60)) % 60)),
    seconds: Math.max(0, Math.floor((total / 1000) % 60)),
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

function normalizeBatch(raw) {
  if (!raw) return null;
  const batchId = raw.batchId || raw._id || raw.id;
  if (!batchId) return null;
  const classTiming = ensureClassTiming(raw.classTiming, raw.timing);
  const daysOfWeek = Array.isArray(raw.daysOfWeek) ? raw.daysOfWeek : [];
  // Prefer schedule resolution (with empty-days → daily fallback in util).
  // Ignore stale API nextClassAt alone when it points at an already-ended slot.
  const start = resolveClassInstant(
    raw.nextClassAt,
    classTiming,
    daysOfWeek,
    raw.timing,
    { classEndedToday: Boolean(raw.classEndedToday) }
  );
  if (!start) return null;
  const nextClassAt = start.toISOString();
  const windowEndMs = getClassWindowEndMs(
    nextClassAt,
    classTiming?.endTime,
    CLASS_TZ,
    classTiming,
    daysOfWeek,
    { classEndedToday: Boolean(raw.classEndedToday) }
  );
  return {
    ...raw,
    batchId,
    classTiming,
    daysOfWeek,
    nextClassAt,
    _resolvedStartMs: start.getTime(),
    _windowEndMs: windowEndMs ?? start.getTime() + 90 * 60 * 1000,
  };
}

export default function TrainerLiveClassReminder() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data, isSuccess: bootstrapOk } = useTrainerBootstrap();
  const { data: batchesData, isSuccess: batchesOk } = useTrainerBatches();
  const onClassroomPage = /\/classroom\/?$|\/classroom\//.test(location.pathname);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const classInfo = useMemo(() => {
    const byId = new Map();
    const sources = [
      ...(data?.upcomingClasses || []),
      ...(batchesData?.upcomingClasses || []),
      ...(data?.activeBatches || []),
      ...(batchesData?.activeBatches || []),
      data?.nextClass,
      batchesData?.nextClass,
    ];

    for (const raw of sources) {
      if (!raw) continue;
      const id = String(raw.batchId || raw._id || raw.id || "");
      if (!id) continue;
      const prev = byId.get(id);
      if (!prev) {
        byId.set(id, raw);
        continue;
      }
      // Later sources win for schedule fields so a fresh refetch beats stale cache
      byId.set(id, {
        ...prev,
        ...raw,
        nextClassAt: raw.nextClassAt ?? prev.nextClassAt,
        isLiveSession:
          raw.isLiveSession != null ? Boolean(raw.isLiveSession) : Boolean(prev.isLiveSession),
        classEndedToday:
          raw.classEndedToday != null
            ? Boolean(raw.classEndedToday)
            : Boolean(prev.classEndedToday),
        meetLink: raw.meetLink || prev.meetLink,
        classTiming: raw.classTiming?.startTime ? raw.classTiming : (prev.classTiming || raw.classTiming),
        daysOfWeek: raw.daysOfWeek?.length ? raw.daysOfWeek : prev.daysOfWeek,
        timing: raw.timing || prev.timing,
        batchName: raw.batchName || prev.batchName,
        courseName: raw.courseName || prev.courseName,
      });
    }

    const now = nowMs;
    const list = [...byId.values()]
      .map(normalizeBatch)
      .filter(Boolean)
      .filter((c) => now <= c._windowEndMs);
    if (!list.length) return null;

    const live = list
      .filter((c) => {
        if (!isToday(c._resolvedStartMs)) return false;
        const untilStart = c._resolvedStartMs - now;
        if (untilStart <= 0) return true;
        return Boolean(c.isLiveSession) && untilStart <= EARLY_LIVE_MS;
      })
      .sort((a, b) => a._resolvedStartMs - b._resolvedStartMs);
    if (live[0]) return live[0];

    return list
      .slice()
      .sort((a, b) => a._resolvedStartMs - b._resolvedStartMs)[0];
  }, [data, batchesData, nowMs]);

  const classStartAt = classInfo?._resolvedStartMs
    ? new Date(classInfo._resolvedStartMs)
    : null;

  const classTargetKey = (() => {
    if (!classInfo?.batchId || !classStartAt) return null;
    const day = istDayKey(classStartAt);
    if (!day) return null;
    const startHm = classInfo.classTiming?.startTime || String(classStartAt.getTime());
    return `${String(classInfo.batchId)}:${day}:${startHm}`;
  })();

  const [isMinimized, setIsMinimized] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [seenTargetKey, setSeenTargetKey] = useState(classTargetKey);
  if (classTargetKey !== seenTargetKey) {
    setSeenTargetKey(classTargetKey);
    if (!classTargetKey) {
      setIsDismissed(false);
      setIsMinimized(false);
    } else {
      // Close hides the reminder for this page visit only. A full refresh shows it again.
      setIsDismissed(false);
      setIsMinimized(sessionStorage.getItem(MINIMIZED_KEY) === "true");
    }
  }

  const timeLeft = classStartAt
    ? getTimeRemaining(classStartAt, nowMs)
    : { total: Number.POSITIVE_INFINITY, days: 0, hours: 0, minutes: 0, seconds: 0 };

  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["trainerBootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["trainerBatches"] });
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


  // Wait until at least one query resolved so we don't flash-hide on empty cache
  const dataReady = bootstrapOk || batchesOk;
  if (!dataReady || !classInfo || !classStartAt || isDismissed || onClassroomPage) {
    return null;
  }

  const msUntilStart = Number.isFinite(timeLeft.total)
    ? timeLeft.total
    : classStartAt.getTime() - nowMs;

  const windowEndMs =
    classInfo._windowEndMs ??
    getClassWindowEndMs(
      classInfo.nextClassAt,
      classInfo.classTiming?.endTime,
      CLASS_TZ,
      classInfo.classTiming,
      classInfo.daysOfWeek,
      { classEndedToday: Boolean(classInfo.classEndedToday) }
    );
  const pastScheduleEnd =
    windowEndMs != null
      ? nowMs > windowEndMs
      : msUntilStart < -90 * 60 * 1000;
  const scheduleIsToday = isToday(classStartAt);
  const isLiveNow =
    scheduleIsToday &&
    !pastScheduleEnd &&
    (msUntilStart <= 0 ||
      (Boolean(classInfo.isLiveSession) && msUntilStart <= EARLY_LIVE_MS));
  const isStartingSoon =
    !isLiveNow && msUntilStart > 0 && msUntilStart <= 30 * 60 * 1000;

  // Show upcoming classes up to 14 days out
  if (!isLiveNow && msUntilStart > UPCOMING_WINDOW_MS) return null;

  const displayTime = Number.isFinite(timeLeft.total)
    ? timeLeft
    : getTimeRemaining(classStartAt);

  const handleMinimize = (e) => {
    e.stopPropagation();
    const next = !isMinimized;
    setIsMinimized(next);
    sessionStorage.setItem(MINIMIZED_KEY, String(next));
  };

  const handleDismiss = (e) => {
    e.stopPropagation();
    setIsDismissed(true);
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

  const scheduleLabel = (() => {
    const label = formatClassScheduleLabel(
      classInfo.nextClassAt,
      classInfo.classTiming,
      classInfo.daysOfWeek,
      classInfo.timing,
      { classEndedToday: Boolean(classInfo.classEndedToday) }
    );
    if (scheduleIsToday && label) return label.replace(/^.*? at /, "Today at ");
    return label || "Scheduled class";
  })();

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
            Next Class:{" "}
            <strong>{classInfo.batchName || classInfo.courseName || "Batch"}</strong>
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
          <span>{scheduleLabel}</span>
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
                : "Open Classroom"}
          </span>
          <BiLinkExternal className="join-btn-ext" aria-hidden="true" />
        </button>

        {classInfo.meetLink ? (
          <button
            type="button"
            className="popup-btn-copy"
            onClick={handleCopyLink}
            title="Copy meeting link"
            aria-label="Copy meeting link"
          >
            {copied ? <BiCheck className="copy-ok" /> : <BiCopy />}
          </button>
        ) : null}
      </div>
    </aside>
  );

  if (typeof document === "undefined") return popup;
  return createPortal(popup, document.body);
}
