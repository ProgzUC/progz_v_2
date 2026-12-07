import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaChevronRight } from "react-icons/fa";
import { BiVideo, BiCopy, BiCheckCircle, BiXCircle, BiPlay, BiBookOpen, BiGroup } from "react-icons/bi";
import { useTrainerBatchDetails, useUpdateTopicProgress } from "../../../hooks/useBatches";
import { useJoinClass, useEndClass, useClassSessions } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import TrainerStatus from '../TrainerStatus';
import { showError, showSuccess } from "../../../utils/toast";
import "./TrainerClassroom.css";

function topicStatusOf(progress) {
  if (!progress) return "pending";
  if (progress.topicStatus === "completed" || progress.topicStatus === "incomplete") {
    return progress.topicStatus;
  }
  return "pending";
}

function attendanceSummary(session) {
  const rows = session?.attendance || [];
  let present = 0;
  let late = 0;
  let absent = 0;
  rows.forEach((row) => {
    if (row.status === "Present") present += 1;
    else if (row.status === "Late") late += 1;
    else absent += 1;
  });
  return { present, late, absent, total: rows.length };
}

function attendanceStudentName(row) {
  const student = row?.student;
  if (student && typeof student === "object") {
    return student.name || student.email || "Student";
  }
  return "Student";
}

function attendanceStatusRank(status) {
  if (status === "Present") return 0;
  if (status === "Late") return 1;
  return 2;
}

export default function TrainerClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { data: batch, isLoading, isError, refetch } = useTrainerBatchDetails(batchId);
  const joinClassMutation = useJoinClass();
  const endClassMutation = useEndClass();
  const topicMutation = useUpdateTopicProgress();

  /** Extension-style dock: which floating panel is open (Meet stays outside Progz) */
  const [dockPanel, setDockPanel] = useState("topics"); // topics | attendance | meet | null
  const [syllabusOpen, setSyllabusOpen] = useState(true);
  const topicsOpen = dockPanel === "topics";
  const attendanceOpen = dockPanel === "attendance";
  const meetOpen = dockPanel === "meet";
  const setTopicsOpen = (open) => setDockPanel(open ? "topics" : null);
  const setAttendanceOpen = (open) => {
    if (typeof open === "function") {
      setDockPanel((prev) => (open(prev === "attendance") ? "attendance" : null));
    } else {
      setDockPanel(open ? "attendance" : null);
    }
  };
  const setMeetOpen = (open) => {
    if (typeof open === "function") {
      setDockPanel((prev) => (open(prev === "meet") ? "meet" : null));
    } else {
      setDockPanel(open ? "meet" : null);
    }
  };
  const [openModules, setOpenModules] = useState(null);
  const [session, setSession] = useState(null);
  const [meetLink, setMeetLink] = useState("");
  const [joining, setJoining] = useState(false);
  const [commentDraft, setCommentDraft] = useState({});
  const [activeTopicId, setActiveTopicId] = useState(null);
  const joinedRef = useRef(false);
  const meetStageRef = useRef(null);
  const meetPopupRef = useRef(null);
  const [meetPopupOpen, setMeetPopupOpen] = useState(false);

  const isLive = Boolean(session && !session.endTime);
  const { data: sessionsData } = useClassSessions(
    batchId,
    {},
    { refetchInterval: isLive ? 15000 : false }
  );

  const back = () => navigate(`/trainer-dashboard/batches/${batchId}`);

  useEffect(() => {
    if (!batchId || joinedRef.current || joinClassMutation.isPending) return;
    joinedRef.current = true;
    setJoining(true);

    (async () => {
      try {
        const result = await joinClassMutation.mutateAsync(batchId);
        setSession(result?.session || null);
        setMeetLink(result?.meetLink || "");
        showSuccess("Class session ready");
      } catch (err) {
        joinedRef.current = false;
        showError(err.response?.data?.message || err.message || "Could not start class session");
      } finally {
        setJoining(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- join once on mount
  }, [batchId]);

  useEffect(() => {
    if (batch?.meetLink && !meetLink) setMeetLink(batch.meetLink);
  }, [batch?.meetLink, meetLink]);

  useEffect(() => {
    if (!isLive || !sessionsData?.sessions?.length) return;
    const active =
      sessionsData.sessions.find((s) => !s.endTime) ||
      sessionsData.sessions.find((s) => String(s._id) === String(session?._id));
    if (active) {
      setSession((prev) => ({ ...(prev || {}), ...active }));
    }
  }, [sessionsData, isLive, session?._id]);

  const assignedModules = batch?.trainerAssignment?.assignedModules || [];
  const primaryCourseId = String(batch?.primaryCourseId || "");

  const curricula = useMemo(() => {
    if (!batch) return [];
    if (Array.isArray(batch.curricula) && batch.curricula.length) return batch.curricula;
    return [
      {
        courseId: batch.primaryCourseId,
        courseName: batch.courseName,
        modules: batch.curriculum || [],
      },
    ];
  }, [batch]);

  const topics = useMemo(() => {
    const rows = [];
    curricula.forEach((course) => {
      const courseId = String(course.courseId || "");
      const isPrimary = courseId && courseId === primaryCourseId;
      (course.modules || []).forEach((mod, modIdx) => {
        if (isPrimary && assignedModules.length > 0 && !assignedModules.includes(modIdx)) return;
        (mod.sections || []).forEach((sec, secIdx) => {
          const progress = (batch.sectionProgress || []).find((p) => {
            if (Number(p.moduleIndex) !== modIdx || Number(p.sectionIndex) !== secIdx) return false;
            const entryCourseId = p.courseId ? String(p.courseId) : null;
            if (entryCourseId) return entryCourseId === courseId;
            return isPrimary;
          });
          const status = topicStatusOf(progress);
          const videos = sec.videoReferences || sec.videos || [];
          rows.push({
            courseId,
            courseName: course.courseName || "",
            moduleIndex: modIdx,
            sectionIndex: secIdx,
            uniqueId: `${courseId}-m${modIdx}-s${secIdx}`,
            title: sec.sectionName || sec.title || `Topic ${secIdx + 1}`,
            moduleTitle: mod.title || mod.moduleName || `Module ${modIdx + 1}`,
            status,
            comment: progress?.topicComment || "",
            videos,
          });
        });
      });
    });
    return rows;
  }, [curricula, assignedModules, batch?.sectionProgress, primaryCourseId]);

  const topicsByModule = useMemo(() => {
    const groups = [];
    const indexByModule = new Map();
    topics.forEach((item) => {
      const key = `${item.courseId}-${item.moduleIndex}`;
      if (!indexByModule.has(key)) {
        indexByModule.set(key, groups.length);
        groups.push({ key, moduleTitle: item.moduleTitle, topics: [] });
      }
      groups[indexByModule.get(key)].topics.push(item);
    });
    return groups;
  }, [topics]);

  const continueTopic = useMemo(
    () => topics.find((t) => t.status === "incomplete") || topics.find((t) => t.status === "pending") || null,
    [topics]
  );

  useEffect(() => {
    if (!activeTopicId && continueTopic) setActiveTopicId(continueTopic.uniqueId);
  }, [activeTopicId, continueTopic]);

  useEffect(() => {
    if (openModules !== null || !topicsByModule.length) return;
    const key = continueTopic
      ? `${continueTopic.courseId}-${continueTopic.moduleIndex}`
      : topicsByModule[0].key;
    setOpenModules({ [key]: true });
  }, [topicsByModule, continueTopic, openModules]);

  const toggleModule = (key) => {
    setOpenModules((prev) => ({
      ...(prev || {}),
      [key]: !prev?.[key],
    }));
  };

  const counts = useMemo(() => {
    const completed = topics.filter((t) => t.status === "completed").length;
    const incomplete = topics.filter((t) => t.status === "incomplete").length;
    const pending = topics.length - completed - incomplete;
    return { completed, incomplete, pending, total: topics.length };
  }, [topics]);

  const attendance = useMemo(() => attendanceSummary(session), [session]);
  const attendanceRoster = useMemo(() => {
    const rows = Array.isArray(session?.attendance) ? session.attendance.slice() : [];
    return rows
      .map((row) => ({
        id: String(row?.student?._id || row?.student || row?._id || Math.random()),
        name: attendanceStudentName(row),
        email: typeof row?.student === "object" ? row.student?.email || "" : "",
        status: row?.status || "Absent",
        joinedAt: row?.joinedAt || null,
      }))
      .sort((a, b) => {
        const byStatus = attendanceStatusRank(a.status) - attendanceStatusRank(b.status);
        if (byStatus !== 0) return byStatus;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });
  }, [session]);
  const link = meetLink || batch?.meetLink || "";

  const toggleDock = (panel) =>
    setDockPanel((prev) => (prev === panel ? null : panel));

  /**
   * Google blocks Meet iframes. Open a real popup (not a tab).
   * Chrome turns near-fullscreen window.open into a tab — keep size under ~75% screen.
   * Open about:blank first with features, then navigate (more reliable popup).
   */
  const openMeetInStage = () => {
    if (!link) {
      showError("No Google Meet link configured for this batch");
      return false;
    }
    if (/meet\.jit\.si/i.test(link)) {
      showError(
        "This batch still has a Jitsi link. Ask admin to set a Google Meet URL on the batch."
      );
      return false;
    }

    try {
      if (meetPopupRef.current && !meetPopupRef.current.closed) {
        meetPopupRef.current.focus();
        setMeetPopupOpen(true);
        return true;
      }
    } catch {
      /* cross-origin */
    }

    const stage = meetStageRef.current?.getBoundingClientRect();
    const availW = window.screen.availWidth || window.screen.width || 1280;
    const availH = window.screen.availHeight || window.screen.height || 800;
    // Must stay clearly smaller than the screen or Chrome opens a tab instead of a popup
    const width = Math.min(
      Math.max(640, Math.round((stage?.width || window.innerWidth * 0.55) * 0.92)),
      Math.round(availW * 0.7)
    );
    const height = Math.min(
      Math.max(420, Math.round((stage?.height || window.innerHeight * 0.55) * 0.92)),
      Math.round(availH * 0.7)
    );
    const screenLeft = window.screenX ?? window.screenLeft ?? 0;
    const screenTop = window.screenY ?? window.screenTop ?? 0;
    const left = Math.min(
      Math.max(0, Math.round(screenLeft + (stage?.left ?? 48))),
      Math.max(0, availW - width - 16)
    );
    const top = Math.min(
      Math.max(0, Math.round(screenTop + (stage?.top ?? 48))),
      Math.max(0, availH - height - 16)
    );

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

    // about:blank + features forces a popup chrome; then load Meet
    const popup = window.open("about:blank", `progzMeet_${Date.now()}`, features);
    if (!popup) {
      showError("Popup blocked — allow popups for this site, then click Join Meet again");
      return false;
    }

    try {
      popup.resizeTo(width, height);
      popup.moveTo(left, top);
    } catch {
      /* ignore */
    }

    try {
      popup.opener = null;
      popup.location.replace(link);
    } catch {
      popup.location.href = link;
    }

    meetPopupRef.current = popup;
    setMeetPopupOpen(true);
    showSuccess("Meet opened in a popup window");
    return true;
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const win = meetPopupRef.current;
      if (win && win.closed) {
        meetPopupRef.current = null;
        setMeetPopupOpen(false);
      }
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const copyMeet = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      showSuccess("Google Meet link copied");
    } catch {
      showSuccess(link);
    }
  };

  const markTopic = async (topic, status) => {
    if (topicMutation.isPending) return;

    let topicComment = "";
    if (status === "incomplete") {
      topicComment = (commentDraft[topic.uniqueId] || topic.comment || "").trim();
      if (!topicComment) {
        showError("Add a comment before marking incomplete — you'll continue from here next class");
        setActiveTopicId(topic.uniqueId);
        return;
      }
    }

    try {
      await topicMutation.mutateAsync({
        batchId,
        courseId: topic.courseId,
        moduleIndex: topic.moduleIndex,
        sectionIndex: topic.sectionIndex,
        topicStatus: status,
        topicComment,
      });
      if (status === "completed") {
        showSuccess("Topic marked complete");
        setCommentDraft((prev) => {
          const next = { ...prev };
          delete next[topic.uniqueId];
          return next;
        });
      } else if (status === "incomplete") {
        showSuccess("Saved as incomplete — continue next class");
      }
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not update topic");
    }
  };

  const handleEndClass = async () => {
    if (!session?._id || endClassMutation.isPending) return;
    try {
      await endClassMutation.mutateAsync({ sessionId: session._id, notes: "" });
      setSession((prev) => (prev ? { ...prev, endTime: new Date().toISOString() } : prev));
      showSuccess("Class ended");
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not end class");
    }
  };

  if (isLoading) return <Loader message="Opening classroom..." />;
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

  return (
    <div
      className={`trainer-classroom tc-ext-mode ${dockPanel ? "topics-open" : "topics-collapsed"}`}
    >
      <section className="tc-stage">
        <header className="tc-stage-head">
          <button type="button" className="trainer-back-btn" onClick={back}>
            <span className="trainer-back-btn-circle">
              <FaArrowLeft />
            </span>
            <span className="trainer-back-btn-label">Back</span>
          </button>
          <div className="tc-stage-title">
            <h1>{batch.batchName}</h1>
            <p>{batch.courseName}</p>
          </div>
          <span className={`tc-live-pill ${isLive ? "is-live" : joining ? "is-joining" : "is-idle"}`}>
            {joining ? "Starting…" : isLive ? "Live" : session?.endTime ? "Ended" : "Ready"}
          </span>
        </header>

        <div className="tc-stage-body tc-stage-body--embed" ref={meetStageRef}>
          <div className={`tc-meet-stage ${meetPopupOpen ? "is-live-meet" : ""}`}>
            <BiVideo className="tc-ext-launch-icon" aria-hidden="true" />
            <h2>
              {joining
                ? "Starting class…"
                : meetPopupOpen
                  ? "Meet is open on this classroom area"
                  : "Join Meet here"}
            </h2>
            <p className="tc-ext-hint">
              Join opens Google Meet in a popup. Inside Meet, open Activities → Progz for Topics
              and Attendance. You can also use the icons on the right here.
            </p>
            <button
              type="button"
              className="tc-btn tc-btn-primary tc-ext-launch-btn"
              onClick={() => openMeetInStage()}
              disabled={!link || joining}
            >
              <BiPlay />
              {meetPopupOpen ? "Focus Meet window" : "Join Meet"}
            </button>
            {!link && !joining ? (
              <p className="tc-empty">No Meet link on this batch yet.</p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Extension-style icon dock (Meet stays outside) */}
      <nav className="tc-ext-dock" aria-label="Classroom tools">
        <button
          type="button"
          className={`tc-ext-icon ${dockPanel === "topics" ? "is-active" : ""}`}
          onClick={() => toggleDock("topics")}
          title="Topics"
          aria-pressed={dockPanel === "topics"}
        >
          <BiBookOpen />
          <span>Topics</span>
          <em>{counts.completed}/{counts.total}</em>
        </button>
        <button
          type="button"
          className={`tc-ext-icon ${dockPanel === "attendance" ? "is-active" : ""}`}
          onClick={() => toggleDock("attendance")}
          title="Attendance"
          aria-pressed={dockPanel === "attendance"}
        >
          <BiGroup />
          <span>Attend</span>
          <em>
            {attendance.present + attendance.late}/{attendance.total || 0}
          </em>
        </button>
        <button
          type="button"
          className={`tc-ext-icon ${dockPanel === "meet" ? "is-active" : ""}`}
          onClick={() => toggleDock("meet")}
          title="Meet controls"
          aria-pressed={dockPanel === "meet"}
        >
          <BiVideo />
          <span>Meet</span>
          <em>{isLive ? "Live" : "Link"}</em>
        </button>
        <button
          type="button"
          className="tc-ext-icon tc-ext-icon--meet-open"
          onClick={() => openMeetInStage()}
          disabled={!link || joining}
          title="Join Meet over classroom area"
        >
          <BiPlay />
          <span>Join</span>
        </button>
      </nav>

      <aside
        className={`tc-topics tc-ext-panel ${dockPanel ? "is-visible" : ""}`}
        aria-label="Class tools panel"
        hidden={!dockPanel}
      >
        <div className="tc-topics-head">
          <div>
            <h2>
              {dockPanel === "attendance"
                ? "Attendance"
                : dockPanel === "meet"
                  ? "Meet"
                  : "Topics"}
            </h2>
            <p className="tc-topics-sub">Classroom tools</p>
          </div>
          <button
            type="button"
            className="tc-icon-btn"
            onClick={() => setDockPanel(null)}
            aria-label="Close panel"
            title="Close panel"
          >
            <FaChevronRight />
          </button>
        </div>

        <div className="tc-panel-stack">
          {dockPanel === "topics" ? (
          <div className={`tc-drop ${syllabusOpen ? "is-open" : ""}`}>
            <button
              type="button"
              className="tc-drop-toggle"
              onClick={() => setSyllabusOpen((v) => !v)}
              aria-expanded={syllabusOpen}
            >
              <span className="tc-drop-label">
                <BiBookOpen />
                <span>
                  <strong>Topics</strong>
                  <em>
                    {counts.completed} done · {counts.incomplete} continue · {counts.pending} pending
                  </em>
                </span>
              </span>
              <FaChevronRight className={`tc-drop-chevron ${syllabusOpen ? "is-open" : ""}`} />
            </button>

            {syllabusOpen ? (
              <div className="tc-drop-body tc-drop-body--topics">
                {continueTopic ? (
                  <div className="tc-continue">
                    <span>Continue from</span>
                    <strong>{continueTopic.title}</strong>
                    {continueTopic.comment ? <p>{continueTopic.comment}</p> : null}
                  </div>
                ) : null}

                <div className="tc-topics-scroll">
                  {topicsByModule.length === 0 ? (
                    <p className="tc-empty">No assigned topics for this batch yet.</p>
                  ) : (
                    topicsByModule.map((group) => {
                      const moduleIsOpen = Boolean(openModules?.[group.key]);
                      const doneCount = group.topics.filter((t) => t.status === "completed").length;
                      return (
                        <section
                          key={group.key}
                          className={`tc-module ${moduleIsOpen ? "is-open" : ""}`}
                        >
                          <button
                            type="button"
                            className="tc-module-toggle"
                            onClick={() => toggleModule(group.key)}
                            aria-expanded={moduleIsOpen}
                          >
                            <span className="tc-module-toggle-text">
                              <strong>{group.moduleTitle}</strong>
                              <em>
                                {doneCount}/{group.topics.length} done
                              </em>
                            </span>
                            <FaChevronRight
                              className={`tc-drop-chevron ${moduleIsOpen ? "is-open" : ""}`}
                            />
                          </button>

                          {moduleIsOpen ? (
                            <ul>
                              {group.topics.map((topic) => {
                                const isActive = activeTopicId === topic.uniqueId;
                                const draft = commentDraft[topic.uniqueId] ?? topic.comment ?? "";
                                return (
                                  <li
                                    key={topic.uniqueId}
                                    className={`tc-topic tc-topic--${topic.status} ${isActive ? "is-active" : ""}`}
                                  >
                                    <button
                                      type="button"
                                      className="tc-topic-main"
                                      onClick={() => setActiveTopicId(topic.uniqueId)}
                                    >
                                      <span className={`tc-dot tc-dot--${topic.status}`} aria-hidden="true" />
                                      <span className="tc-topic-text">
                                        <strong>{topic.title}</strong>
                                        <em>
                                          {topic.status === "completed"
                                            ? "Completed"
                                            : topic.status === "incomplete"
                                              ? "Incomplete — continue next class"
                                              : "Pending"}
                                          {(topic.videos || []).length
                                            ? ` · ${(topic.videos || []).length} recording(s)`
                                            : ""}
                                        </em>
                                      </span>
                                    </button>

                                    {isActive ? (
                                      <div className="tc-topic-actions">
                                        {topic.status !== "completed" || topic.comment ? (
                                          <label className="tc-comment">
                                            <span>
                                              Comment{" "}
                                              {topic.status === "incomplete" || draft
                                                ? "(required for incomplete)"
                                                : "(if incomplete)"}
                                            </span>
                                            <textarea
                                              rows={2}
                                              value={draft}
                                              placeholder="What is left for next class?"
                                              onChange={(e) =>
                                                setCommentDraft((prev) => ({
                                                  ...prev,
                                                  [topic.uniqueId]: e.target.value,
                                                }))
                                              }
                                            />
                                          </label>
                                        ) : null}
                                        <div className="tc-topic-btns">
                                          <button
                                            type="button"
                                            className="tc-btn tc-btn-complete"
                                            disabled={topicMutation.isPending}
                                            onClick={() => markTopic(topic, "completed")}
                                          >
                                            <BiCheckCircle /> Complete
                                          </button>
                                          <button
                                            type="button"
                                            className="tc-btn tc-btn-incomplete"
                                            disabled={topicMutation.isPending}
                                            onClick={() => markTopic(topic, "incomplete")}
                                          >
                                            <BiXCircle /> Incomplete
                                          </button>
                                        </div>
                                      </div>
                                    ) : topic.comment && topic.status === "incomplete" ? (
                                      <p className="tc-saved-comment">{topic.comment}</p>
                                    ) : null}
                                  </li>
                                );
                              })}
                            </ul>
                          ) : null}
                        </section>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>
          ) : null}

          {dockPanel === "attendance" ? (
          <div className="tc-drop is-open">
              <div className="tc-drop-body tc-drop-body--attendance">
                {!attendanceRoster.length ? (
                  <p className="tc-empty">No students on this session roster yet.</p>
                ) : (
                  <ul className="tc-attendance-roster" aria-label="Who attended">
                    {attendanceRoster.map((student) => (
                      <li
                        key={student.id}
                        className={`tc-attendance-row status-${String(student.status).toLowerCase()}`}
                      >
                        <div className="tc-attendance-person">
                          <span className="tc-attendance-avatar" aria-hidden="true">
                            {student.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <strong>{student.name}</strong>
                            {student.email ? <em>{student.email}</em> : null}
                            {student.joinedAt ? (
                              <em>
                                Joined{" "}
                                {new Date(student.joinedAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </em>
                            ) : null}
                          </div>
                        </div>
                        <span className={`tc-attendance-chip status-${String(student.status).toLowerCase()}`}>
                          {student.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
          </div>
          ) : null}

          {dockPanel === "meet" ? (
          <div className="tc-drop is-open">
              <div className="tc-drop-body">
                <p className="tc-empty" style={{ marginBottom: "0.75rem" }}>
                  Join opens Meet in a popup. Topics and Attendance: Meet Activities → Progz, or
                  the side icons here.
                </p>
                <div className="tc-meet-actions">
                  <button
                    type="button"
                    className="tc-btn tc-btn-primary"
                    onClick={() => openMeetInStage()}
                    disabled={!link || joining}
                  >
                    <BiPlay />
                    {meetPopupOpen ? "Focus Meet" : "Join Meet"}
                  </button>
                  <button type="button" className="tc-btn tc-btn-ghost" onClick={copyMeet} disabled={!link}>
                    <BiCopy />
                    Copy link
                  </button>
                  {isLive ? (
                    <button
                      type="button"
                      className="tc-btn tc-btn-danger"
                      onClick={handleEndClass}
                      disabled={endClassMutation.isPending}
                    >
                      End class
                    </button>
                  ) : null}
                </div>
                {link ? (
                  <p className="tc-meet-link" title={link}>
                    {link}
                  </p>
                ) : (
                  <p className="tc-empty">Ask admin to add a Google Meet link on this batch.</p>
                )}
              </div>
          </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
