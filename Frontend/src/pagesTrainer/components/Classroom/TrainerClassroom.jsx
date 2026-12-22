import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaVideo } from "react-icons/fa";
import { useTrainerBatchDetails, useUpdateTopicProgress } from "../../../hooks/useBatches";
import {
  useClassSessions,
  useEndClass,
  useJoinClass,
  useUpdateSessionTopic,
} from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import TrainerStatus from "../TrainerStatus";
import { confirmAction } from "../../../utils/confirmAction";
import { showError, showSuccess } from "../../../utils/toast";
import {
  clearClassroomState,
  readClassroomState,
  writeClassroomState,
} from "./classroomSessionStorage";
import {
  closeMeetPopup,
  focusMeetPopup,
  getMeetPopup,
  isMeetPopupOpen,
  setMeetPopup,
} from "./meetPopupRegistry";
import "./TrainerClassWorkflow.css";

const PHASE = {
  SELECT: "select",
  SUMMARY: "summary",
};

const STATUS_LABEL = {
  completed: "Completed",
  incomplete: "In Progress",
  pending: "Pending",
};

function topicStatusOf(progress) {
  if (!progress) return "pending";
  if (progress.topicStatus === "completed" || progress.topicStatus === "incomplete") {
    return progress.topicStatus;
  }
  if (progress.isCompleted) return "completed";
  return "pending";
}

function moduleTitleOf(mod, index) {
  return mod?.title || mod?.moduleTitle || `Module ${index + 1}`;
}

function sectionTitleOf(section, index) {
  return (
    section?.sectionName ||
    section?.sectionTitle ||
    section?.title ||
    `Topic ${index + 1}`
  );
}

function toTopicPayload(topic) {
  if (!topic) return null;
  return {
    courseId: topic.courseId,
    courseName: topic.courseName || "",
    moduleIndex: topic.moduleIndex,
    sectionIndex: topic.sectionIndex,
    moduleTitle: topic.moduleTitle || "",
    topicTitle: topic.title,
  };
}

function topicFromSession(session) {
  const t = session?.currentTopic;
  if (!t || t.moduleIndex == null || t.sectionIndex == null || !t.topicTitle) return null;
  return {
    uniqueId: `${t.courseId || "course"}-${t.moduleIndex}-${t.sectionIndex}`,
    courseId: t.courseId,
    courseName: t.courseName || "",
    moduleIndex: t.moduleIndex,
    sectionIndex: t.sectionIndex,
    moduleTitle: t.moduleTitle || "",
    title: t.topicTitle,
    status: "incomplete",
  };
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatClock(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function openMeetPopupWindow(meetUrl, batchId) {
  if (!meetUrl) {
    showError("No Google Meet link on this batch");
    return null;
  }
  if (/meet\.jit\.si/i.test(meetUrl)) {
    showError("This batch still has a Jitsi link. Ask admin to set a Google Meet URL.");
    return null;
  }

  const existing = getMeetPopup(batchId);
  if (existing) {
    try {
      existing.focus();
    } catch {
      /* ignore */
    }
    return existing;
  }

  const availW = window.screen.availWidth || window.screen.width || 1280;
  const availH = window.screen.availHeight || window.screen.height || 800;
  const width = Math.min(1100, Math.round(availW * 0.7));
  const height = Math.min(720, Math.round(availH * 0.7));
  const left = Math.max(0, Math.round((availW - width) / 2) + (window.screenX || 0));
  const top = Math.max(0, Math.round((availH - height) / 2) + (window.screenY || 0));
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    "popup=yes",
    "menubar=no",
    "toolbar=no",
    "location=no",
    "status=no",
    "resizable=yes",
    "scrollbars=yes",
  ].join(",");

  const popup = window.open("about:blank", `progzMeet_${batchId}`, features);
  if (!popup) {
    showError("Popup blocked — allow popups for Progz, then try again");
    return null;
  }
  try {
    popup.opener = null;
    popup.location.replace(meetUrl);
  } catch {
    popup.location.href = meetUrl;
  }
  setMeetPopup(batchId, popup);
  return popup;
}

/**
 * Trainer class workflow (reference layout, ProgZ theme):
 * Select topic → Start Class → Google Meet popup → Minimize → Continue → End → Summary
 */
export default function TrainerClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { data: batch, isLoading, isError, refetch } = useTrainerBatchDetails(batchId);
  const { data: sessionsPayload, refetch: refetchSessions } = useClassSessions(batchId);
  const joinClassMutation = useJoinClass();
  const updateTopicMutation = useUpdateSessionTopic();
  const endClassMutation = useEndClass();
  const topicProgressMutation = useUpdateTopicProgress();

  const restoredRef = useRef(false);
  const [phase, setPhase] = useState(PHASE.SELECT);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTopic, setActiveTopic] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [sessionStartAt, setSessionStartAt] = useState(null);
  const [meetLink, setMeetLink] = useState("");
  const [classActive, setClassActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [summary, setSummary] = useState(null);
  const [localCovered, setLocalCovered] = useState([]);
  const [meetOpen, setMeetOpen] = useState(false);

  const liveSession = useMemo(() => {
    const rows = sessionsPayload?.sessions || [];
    return rows.find((s) => !s.endTime) || null;
  }, [sessionsPayload]);

  const assignedModules = batch?.trainerAssignment?.assignedModules || [];
  const primaryCourseId = batch?.primaryCourseId;

  const topics = useMemo(() => {
    const curricula = batch?.curricula || [];
    const items = [];
    curricula.forEach((course) => {
      const isPrimary = String(course.courseId) === String(primaryCourseId);
      (course.modules || []).forEach((mod, modIdx) => {
        if (isPrimary && assignedModules.length > 0 && !assignedModules.includes(modIdx)) {
          return;
        }
        (mod.sections || []).forEach((section, sectionIdx) => {
          const progress = (batch.sectionProgress || []).find((p) => {
            const sameCourse =
              !p.courseId || String(p.courseId) === String(course.courseId);
            return (
              sameCourse &&
              Number(p.moduleIndex) === modIdx &&
              Number(p.sectionIndex) === sectionIdx
            );
          });
          items.push({
            uniqueId: `${course.courseId}-${modIdx}-${sectionIdx}`,
            courseId: course.courseId,
            courseName: course.courseName || "",
            moduleIndex: modIdx,
            sectionIndex: sectionIdx,
            moduleTitle: moduleTitleOf(mod, modIdx),
            title: sectionTitleOf(section, sectionIdx),
            status: topicStatusOf(progress),
            completedAt: progress?.completionTime || progress?.topicUpdatedAt || null,
          });
        });
      });
    });
    return items;
  }, [batch, assignedModules, primaryCourseId]);

  const topicsByModule = useMemo(() => {
    const groups = [];
    const indexByModule = new Map();
    topics.forEach((item) => {
      const key = `${item.courseId}:${item.moduleIndex}`;
      if (!indexByModule.has(key)) {
        indexByModule.set(key, groups.length);
        groups.push({
          key,
          moduleTitle: item.moduleTitle,
          courseName: item.courseName,
          topics: [],
        });
      }
      groups[indexByModule.get(key)].topics.push(item);
    });
    return groups;
  }, [topics]);

  const selectedTopic = useMemo(
    () => topics.find((t) => t.uniqueId === selectedId) || null,
    [topics, selectedId]
  );

  const elapsedLabel = useMemo(() => {
    if (!sessionStartAt) return "00:00";
    return formatElapsed(nowTick - new Date(sessionStartAt).getTime());
  }, [nowTick, sessionStartAt]);

  const completedInCurriculum = topics.filter((t) => t.status === "completed").length;
  const inProgressInCurriculum = topics.filter((t) => t.status === "incomplete").length;
  const pendingInCurriculum = topics.length - completedInCurriculum - inProgressInCurriculum;

  const lastCompletedTopic = useMemo(() => {
    const completed = topics.filter((t) => t.status === "completed");
    if (!completed.length) return null;
    const withTime = completed.filter((t) => t.completedAt);
    if (withTime.length) {
      return [...withTime].sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
      )[0];
    }
    return completed[completed.length - 1];
  }, [topics]);

  useEffect(() => {
    if (!classActive) return undefined;
    const id = window.setInterval(() => {
      setNowTick(Date.now());
      setMeetOpen(isMeetPopupOpen(batchId));
    }, 1000);
    return () => window.clearInterval(id);
  }, [classActive, batchId]);

  useEffect(() => {
    if (!batchId || restoredRef.current) return;
    restoredRef.current = true;
    const stored = readClassroomState(batchId);
    if (!stored) return;
    if (stored.phase === PHASE.SUMMARY && stored.summary) {
      setSummary(stored.summary);
      setPhase(PHASE.SUMMARY);
      return;
    }
    if (stored.sessionId && stored.classActive) {
      setSessionId(stored.sessionId);
      setMeetLink(stored.meetLink || "");
      setClassActive(true);
      setSessionStartAt(stored.sessionStartAt || null);
      setLocalCovered(stored.localCovered || []);
      if (stored.activeTopic) {
        setActiveTopic(stored.activeTopic);
        setSelectedId(stored.selectedId || stored.activeTopic.uniqueId || null);
      } else if (stored.selectedId) {
        setSelectedId(stored.selectedId);
      }
      setPhase(PHASE.SELECT);
    }
  }, [batchId]);

  useEffect(() => {
    if (!liveSession) return;
    setSessionId(String(liveSession._id));
    setClassActive(true);
    if (liveSession.startTime) setSessionStartAt(liveSession.startTime);
    if (Array.isArray(liveSession.topicsCovered) && liveSession.topicsCovered.length) {
      setLocalCovered((prev) => (prev.length ? prev : liveSession.topicsCovered));
    }
    const fromSession = topicFromSession(liveSession);
    if (fromSession && !activeTopic) {
      setActiveTopic(fromSession);
      setSelectedId(fromSession.uniqueId);
    }
    if (batch?.meetLink && !meetLink) setMeetLink(batch.meetLink);
  }, [liveSession, batch?.meetLink, activeTopic, meetLink]);

  useEffect(() => {
    if (!batchId || phase === PHASE.SUMMARY) return;
    writeClassroomState(batchId, {
      phase,
      sessionId,
      meetLink,
      classActive,
      activeTopic,
      selectedId,
      sessionStartAt,
      localCovered,
    });
  }, [
    batchId,
    phase,
    sessionId,
    meetLink,
    classActive,
    activeTopic,
    selectedId,
    sessionStartAt,
    localCovered,
  ]);

  const trackCovered = (topic) => {
    if (!topic) return;
    setLocalCovered((prev) => {
      if (prev.some((t) => t.uniqueId === topic.uniqueId || (
        Number(t.moduleIndex) === topic.moduleIndex &&
        Number(t.sectionIndex) === topic.sectionIndex &&
        String(t.courseId || "") === String(topic.courseId || "")
      ))) {
        return prev;
      }
      return [
        ...prev,
        {
          uniqueId: topic.uniqueId,
          courseId: topic.courseId,
          moduleIndex: topic.moduleIndex,
          sectionIndex: topic.sectionIndex,
          moduleTitle: topic.moduleTitle,
          topicTitle: topic.title,
          title: topic.title,
        },
      ];
    });
  };

  const markTopicStatus = async (topic, topicStatus, topicComment) => {
    if (!topic) return;
    try {
      await topicProgressMutation.mutateAsync({
        batchId,
        courseId: topic.courseId,
        moduleIndex: topic.moduleIndex,
        sectionIndex: topic.sectionIndex,
        topicStatus,
        ...(topicComment ? { topicComment } : {}),
      });
      await refetch();
    } catch {
      /* non-blocking */
    }
  };

  const goLive = (topic, session, link) => {
    setActiveTopic(topic);
    setSelectedId(topic.uniqueId);
    setSessionId(String(session?._id || sessionId || ""));
    if (session?.startTime) setSessionStartAt(session.startTime);
    else if (!sessionStartAt) setSessionStartAt(new Date().toISOString());
    setMeetLink(link || meetLink || batch?.meetLink || "");
    setClassActive(true);
    trackCovered(topic);
    setPhase(PHASE.SELECT);
    setMeetOpen(true);
  };

  const handleStartClass = async () => {
    if (!selectedTopic) {
      showError("Select a topic before starting class");
      return;
    }
    setBusy(true);
    try {
      const result = await joinClassMutation.mutateAsync({
        batchId,
        currentTopic: toTopicPayload(selectedTopic),
      });
      const link = result?.meetLink || batch?.meetLink || "";
      const opened = openMeetPopupWindow(link, batchId);
      if (!opened) return;

      await markTopicStatus(selectedTopic, "incomplete", "Teaching in live class");
      goLive(selectedTopic, result?.session, link);
      showSuccess(result?.created ? "Live meeting started" : "Joined existing live meeting");
      refetchSessions();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not start class");
    } finally {
      setBusy(false);
    }
  };

  const handleContinueClass = async () => {
    if (!selectedTopic) {
      showError("Select the next topic to continue");
      return;
    }
    if (!sessionId && !liveSession?._id) {
      return handleStartClass();
    }
    const sid = sessionId || String(liveSession._id);
    setBusy(true);
    try {
      if (activeTopic && activeTopic.uniqueId !== selectedTopic.uniqueId) {
        await markTopicStatus(activeTopic, "completed");
      }

      await updateTopicMutation.mutateAsync({
        sessionId: sid,
        currentTopic: toTopicPayload(selectedTopic),
      });
      await markTopicStatus(selectedTopic, "incomplete", "Teaching in live class");

      const link = meetLink || batch?.meetLink || "";
      if (!isMeetPopupOpen(batchId)) {
        const opened = openMeetPopupWindow(link, batchId);
        if (!opened) return;
      } else {
        focusMeetPopup(batchId);
      }

      goLive(selectedTopic, { _id: sid, startTime: sessionStartAt }, link);
      showSuccess("Continued with next topic — same meeting");
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not continue class");
    } finally {
      setBusy(false);
    }
  };

  const handleFocusMeet = () => {
    const link = meetLink || batch?.meetLink || "";
    if (isMeetPopupOpen(batchId)) {
      focusMeetPopup(batchId);
      setMeetOpen(true);
      return;
    }
    const opened = openMeetPopupWindow(link, batchId);
    setMeetOpen(Boolean(opened));
  };

  const handleEndClass = async () => {
    const sid = sessionId || liveSession?._id;
    if (!sid) {
      showError("No live class session to end");
      return;
    }
    const confirmed = await confirmAction({
      title: "End Class?",
      text: "Ends the session, saves attendance/duration/topics, and closes the Meet window.",
      confirmButtonText: "Yes, End Class",
      cancelButtonText: "Cancel",
    });
    if (!confirmed) return;

    setBusy(true);
    try {
      if (activeTopic) {
        await markTopicStatus(activeTopic, "completed");
      }
      const ended = await endClassMutation.mutateAsync({ sessionId: sid, notes: "" });
      closeMeetPopup(batchId);

      const covered =
        ended?.summary?.topicsCovered?.length
          ? ended.summary.topicsCovered
          : localCovered;
      const summaryPayload = {
        courseName: batch?.courseName || "",
        batchName: batch?.batchName || "",
        attendance: ended?.summary?.attendance || {
          joined: 0,
          total: batch?.students?.length || 0,
          percent: 0,
        },
        durationLabel: ended?.durationLabel || ended?.duration || "—",
        startTime: ended?.summary?.startTime || sessionStartAt,
        endTime: ended?.summary?.endTime || ended?.endTime,
        topicsCovered: covered,
        topicProgress: {
          covered: covered.length,
          total: topics.length || 0,
        },
      };

      setSummary(summaryPayload);
      setClassActive(false);
      setPhase(PHASE.SUMMARY);
      writeClassroomState(batchId, { phase: PHASE.SUMMARY, summary: summaryPayload });
      showSuccess("Class ended");
      refetchSessions();
      refetch();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Failed to end class");
    } finally {
      setBusy(false);
    }
  };

  const handleBackToDashboard = () => {
    clearClassroomState(batchId);
    navigate("/trainer-dashboard");
  };

  const handleBackToBatch = () => {
    if (classActive) {
      writeClassroomState(batchId, {
        phase: PHASE.SELECT,
        sessionId,
        meetLink,
        classActive: true,
        activeTopic,
        selectedId,
        sessionStartAt,
        localCovered,
      });
    } else {
      clearClassroomState(batchId);
    }
    navigate(`/trainer-dashboard/batches/${batchId}`);
  };

  if (isLoading) return <Loader message="Loading curriculum…" />;
  if (isError || !batch) {
    return (
      <TrainerStatus
        message="Classroom could not be loaded."
        onRetry={() => refetch()}
        onBack={() => navigate("/trainer-dashboard/batches")}
        backLabel="Back to batches"
      />
    );
  }

  const courseLabel = batch.courseName || "Assigned course";
  const batchLabel = batch.batchName || "Batch";
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timingLabel = batch.timing || "";
  const actionPending =
    busy ||
    joinClassMutation.isPending ||
    updateTopicMutation.isPending ||
    endClassMutation.isPending;

  /* ── Screen 4: End Class Summary ── */
  if (phase === PHASE.SUMMARY && summary) {
    const att = summary.attendance || {};
    const progressTotal = summary.topicProgress?.total || topics.length || 1;
    const progressCovered = summary.topicProgress?.covered || summary.topicsCovered?.length || 0;
    const progressPct = Math.min(100, Math.round((progressCovered / progressTotal) * 100));

    return (
      <div className="tcw">
        <div className="tcw-shell">
          <header className="tcw-head">
            <div className="tcw-head-main">
              <h1>Class Ended</h1>
              <p className="tcw-meta">
                Course: {summary.courseName || courseLabel} · Batch {summary.batchName || batchLabel}
              </p>
            </div>
          </header>

          <div className="tcw-summary-grid">
            <div className="tcw-stat">
              <span>Attendance</span>
              <strong>
                {att.joined ?? 0} / {att.total ?? 0}
              </strong>
              <em>{att.percent ?? 0}% present</em>
            </div>
            <div className="tcw-stat">
              <span>Class duration</span>
              <strong>{summary.durationLabel || "—"}</strong>
              <em>
                {formatClock(summary.startTime)} – {formatClock(summary.endTime)}
              </em>
            </div>
            <div className="tcw-stat">
              <span>Topic progress</span>
              <strong>
                {progressCovered} of {progressTotal}
              </strong>
              <div className="tcw-progress" aria-hidden>
                <i style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>

          <section className="tcw-panel tcw-panel-pad">
            <p className="tcw-panel-title">Topics covered today</p>
            {(summary.topicsCovered || []).length ? (
              <ul className="tcw-covered-list">
                {summary.topicsCovered.map((t, idx) => (
                  <li key={`${t.topicTitle || t.title}-${idx}`}>
                    {t.topicTitle || t.title}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tcw-empty">No topics were recorded for this session.</p>
            )}
          </section>

          <div className="tcw-summary-actions">
            <button type="button" className="tcw-btn tcw-btn-primary" onClick={handleBackToDashboard}>
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Curriculum selection (Before start & while live) ── */
  const headerTitle = classActive ? "Live Class — Select Next Topic" : "Join Class";
  const sideTitle = classActive ? "Selected / Next topic" : "Selected topic";
  const primaryHandler = classActive ? handleContinueClass : handleStartClass;

  return (
    <div className="tcw">
      <div className="tcw-shell">
        <button type="button" className="tcw-back" onClick={handleBackToBatch}>
          <FaArrowLeft aria-hidden /> Back to batch
        </button>

        <header className="tcw-head">
          <div className="tcw-head-main">
            <h1>{headerTitle}</h1>
            <p className="tcw-meta">
              Course: {courseLabel} · Batch {batchLabel}
              {timingLabel ? ` · ${dateLabel} · ${timingLabel}` : ` · ${dateLabel}`}
            </p>
          </div>
          {classActive ? (
            <span className="tcw-badge is-live">Class live · {elapsedLabel}</span>
          ) : (
            <span className="tcw-badge is-idle">Not started</span>
          )}
        </header>

        {!classActive && lastCompletedTopic ? (
          <div className="tcw-last-completed" role="status">
            <span className="tcw-last-completed-label">Last completed topic</span>
            <div className="tcw-last-completed-body">
              <strong>{lastCompletedTopic.title}</strong>
              <span>
                {lastCompletedTopic.moduleTitle}
                {lastCompletedTopic.completedAt
                  ? ` · ${new Date(lastCompletedTopic.completedAt).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                    })}`
                  : ""}
              </span>
            </div>
          </div>
        ) : null}

        <div className="tcw-grid">
          <section className="tcw-panel tcw-panel-pad" aria-label="Curriculum">
            {!topicsByModule.length ? (
              <p className="tcw-empty">No curriculum topics are assigned for this batch.</p>
            ) : (
              topicsByModule.map((group, groupIdx) => (
                <div key={group.key} className="tcw-module">
                  <p className="tcw-module-label">
                    Module {groupIdx + 1} — {group.moduleTitle}
                  </p>
                  <ul className="tcw-topic-list">
                    {group.topics.map((topic) => {
                      const selected = selectedId === topic.uniqueId;
                      const teaching =
                        classActive && activeTopic?.uniqueId === topic.uniqueId;
                      const markClass =
                        topic.status === "completed"
                          ? "is-completed"
                          : selected
                            ? "is-selected"
                            : topic.status === "incomplete"
                              ? "is-progress"
                              : "";
                      return (
                        <li key={topic.uniqueId}>
                          <button
                            type="button"
                            className={[
                              "tcw-topic",
                              selected ? "is-selected" : "",
                              topic.status === "completed" ? "is-completed" : "",
                              teaching ? "is-teaching" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() => setSelectedId(topic.uniqueId)}
                          >
                            <span className={`tcw-mark ${markClass}`} aria-hidden />
                            <span className="tcw-topic-name">{topic.title}</span>
                            <span className="tcw-topic-status">
                              {teaching
                                ? "Teaching"
                                : selected
                                  ? "Selected"
                                  : STATUS_LABEL[topic.status]}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </section>

          <aside className="tcw-side">
            <div className="tcw-panel tcw-panel-pad">
              <p className="tcw-panel-title">{sideTitle}</p>
              {selectedTopic ? (
                <>
                  <h2 className="tcw-selected-title">{selectedTopic.title}</h2>
                  <p className="tcw-selected-mod">{selectedTopic.moduleTitle}</p>
                </>
              ) : (
                <p className="tcw-empty">Select a topic from the curriculum list.</p>
              )}

              {classActive ? (
                <>
                  <div className="tcw-meet-mini" role="status">
                    <div className="tcw-meet-mini-icon" aria-hidden>
                      <FaVideo />
                    </div>
                    <div>
                      <strong>Google Meet · mini window</strong>
                      <span>
                        {meetOpen || isMeetPopupOpen(batchId)
                          ? `Active · ${elapsedLabel}`
                          : "Window closed — reopen from Continue / Open Meet"}
                      </span>
                    </div>
                    <button type="button" onClick={handleFocusMeet}>
                      Open
                    </button>
                  </div>
                  <p className="tcw-hint">
                    Same meeting continues. No new meeting is created.
                  </p>
                  <div className="tcw-side-actions">
                    <button
                      type="button"
                      className="tcw-btn tcw-btn-primary is-continue"
                      disabled={!selectedTopic || actionPending}
                      onClick={primaryHandler}
                    >
                      {busy ? "Working…" : "Continue Class"}
                    </button>
                    <button
                      type="button"
                      className="tcw-btn tcw-btn-danger"
                      disabled={actionPending}
                      onClick={handleEndClass}
                    >
                      End Class
                    </button>
                  </div>
                  <p className="tcw-btn-caption">
                    End Class only when the whole session is finished.
                  </p>
                </>
              ) : (
                <>
                  <p className="tcw-hint">
                    Selecting a topic does not open the meeting. It opens only when you press Start
                    Class.
                  </p>
                  <button
                    type="button"
                    className="tcw-btn tcw-btn-primary"
                    disabled={!selectedTopic || actionPending}
                    onClick={primaryHandler}
                  >
                    {busy ? "Working…" : "Start Class"}
                  </button>
                  <p className="tcw-btn-caption">Creates the live meeting (first time only).</p>
                </>
              )}
            </div>

            {!classActive && topics.length > 0 ? (
              <div className="tcw-panel tcw-panel-pad">
                <p className="tcw-panel-title">Topic Progress</p>
                <p className="tcw-meta" style={{ margin: 0 }}>
                  {completedInCurriculum} Completed · {inProgressInCurriculum} In Progress ·{" "}
                  {pendingInCurriculum} Pending
                </p>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
