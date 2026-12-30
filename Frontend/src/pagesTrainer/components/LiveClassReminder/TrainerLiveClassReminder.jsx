import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTrainerBootstrap } from "../../../hooks/useTrainerBootstrap";
import { useTrainerBatches } from "../../../hooks/useBatches";
import { showInfo, showSuccess } from "../../../utils/toast";
import NextClassCard from "../../../components/dashboard/NextClassCard";
import {
  CLASS_TZ,
  ensureClassTiming,
  formatClassScheduleLabel,
  getClassWindowEndMs,
  resolveClassInstant,
} from "../../../pagesStudent/utils/formatNextClass";

const MINIMIZED_KEY = "progz_trainer_live_minimized_v3";
const DISMISS_PREFIX = "progz_trainer_live_dismissed_v3:";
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
    raw.timing
  );
  if (!start) return null;
  return {
    ...raw,
    batchId,
    classTiming,
    daysOfWeek,
    nextClassAt: start.toISOString(),
    _resolvedStartMs: start.getTime(),
  };
}

/** variant "hero" renders inline on the dashboard, where the floating reminder stays hidden. */
export default function TrainerLiveClassReminder({ variant = "floating", fallback = null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data, isSuccess: bootstrapOk } = useTrainerBootstrap();
  const { data: batchesData, isSuccess: batchesOk } = useTrainerBatches();
  const onClassroomPage = /\/classroom\/?$|\/classroom\//.test(location.pathname);
  const isHero = variant === "hero";
  const isHidden =
    !isHero && (onClassroomPage || location.pathname.replace(/\/$/, "") === "/trainer-dashboard");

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
        isLiveSession: Boolean(raw.isLiveSession || prev.isLiveSession),
        meetLink: raw.meetLink || prev.meetLink,
        classTiming: raw.classTiming?.startTime ? raw.classTiming : (prev.classTiming || raw.classTiming),
        daysOfWeek: raw.daysOfWeek?.length ? raw.daysOfWeek : prev.daysOfWeek,
        timing: raw.timing || prev.timing,
        batchName: raw.batchName || prev.batchName,
        courseName: raw.courseName || prev.courseName,
      });
    }

    const list = [...byId.values()].map(normalizeBatch).filter(Boolean);
    if (!list.length) return null;

    const now = nowMs;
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

  // null: the user has not chosen, so it stays a small pill and covers nothing
  const [isMinimized, setIsMinimized] = useState(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [seenTargetKey, setSeenTargetKey] = useState(classTargetKey);
  if (classTargetKey !== seenTargetKey) {
    setSeenTargetKey(classTargetKey);
    if (!classTargetKey) {
      setIsDismissed(false);
      setIsMinimized(null);
    } else {
      const dismissed =
        sessionStorage.getItem(`${DISMISS_PREFIX}${classTargetKey}`) === "1";
      setIsDismissed(dismissed);
      setIsMinimized(!dismissed && sessionStorage.getItem(MINIMIZED_KEY) === "true" ? true : null);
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
  if (!dataReady || !classInfo || !classStartAt || isHidden || (isDismissed && !isHero)) {
    return isHero && dataReady ? fallback : null;
  }

  const msUntilStart = Number.isFinite(timeLeft.total)
    ? timeLeft.total
    : classStartAt.getTime() - nowMs;

  const windowEndMs = getClassWindowEndMs(
    classInfo.nextClassAt,
    classInfo.classTiming?.endTime,
    CLASS_TZ,
    classInfo.classTiming,
    classInfo.daysOfWeek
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

  // Hide only after this class window fully ended
  if (pastScheduleEnd && msUntilStart < 0) return isHero ? fallback : null;

  // Show upcoming classes up to 14 days out
  if (!isLiveNow && msUntilStart > UPCOMING_WINDOW_MS) return isHero ? fallback : null;

  const displayTime = Number.isFinite(timeLeft.total)
    ? timeLeft
    : getTimeRemaining(classStartAt);

  const collapsed = isMinimized ?? true;

  const handleMinimize = (e) => {
    e.stopPropagation();
    const next = !collapsed;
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
      showInfo("No meeting link set for this batch yet.");
      return;
    }
    const link = classInfo.meetLink;
    const markCopied = () => {
      setCopied(true);
      showSuccess("Meet link copied");
      setTimeout(() => setCopied(false), 2000);
    };
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(markCopied).catch(() => {
        showInfo(`Meet link: ${link}`);
      });
    } else {
      showInfo(`Meet link: ${link}`);
    }
  };

  const handleJoinClass = (e) => {
    e.stopPropagation();
    if (!classInfo.batchId) {
      showInfo("Batch not found for this class.");
      return;
    }
    navigate(`/trainer-dashboard/batches/${classInfo.batchId}/classroom`);
  };

  const scheduleLabel = (() => {
    const label = formatClassScheduleLabel(
      classInfo.nextClassAt,
      classInfo.classTiming,
      classInfo.daysOfWeek,
      classInfo.timing
    );
    if (scheduleIsToday && label) return label.replace(/^.*? at /, "Today at ");
    return label || "Scheduled class";
  })();

  const status = isLiveNow ? "live" : isStartingSoon ? "soon" : "upcoming";
  const title = classInfo.batchName || classInfo.courseName || "Your class";
  const place = classInfo.batchName ? classInfo.courseName : "";
  const card = (
    <NextClassCard
      variant={isHero ? "hero" : collapsed ? "pill" : "popup"}
      status={status}
      title={title}
      subtitle={[place, scheduleLabel].filter(Boolean).join(", ")}
      time={displayTime}
      joinLabel={isLiveNow ? "Open live class" : "Start class"}
      onJoin={handleJoinClass}
      onCopy={classInfo.meetLink ? handleCopyLink : undefined}
      copied={copied}
      onToggle={handleMinimize}
      onDismiss={handleDismiss}
    />
  );

  return isHero ? card : createPortal(card, document.body);
}
