import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { BiVideo, BiCopy, BiCheckCircle, BiXCircle, BiPlay, BiLinkExternal, BiBookOpen } from "react-icons/bi";
import { useTrainerBatchDetails, useUpdateTopicProgress, useAddTopicVideo } from "../../../hooks/useBatches";
import { useJoinClass, useEndClass, useClassSessions } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import TrainerStatus from '../TrainerStatus';
import { showError, showSuccess } from "../../../utils/toast";
import { promptInput } from "../../../utils/promptInput";
import { isValidVideoUrl } from "../../../utils/videoUrl";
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

export default function TrainerClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { data: batch, isLoading, isError, refetch } = useTrainerBatchDetails(batchId);
  const joinClassMutation = useJoinClass();
  const endClassMutation = useEndClass();
  const topicMutation = useUpdateTopicProgress();
  const videoMutation = useAddTopicVideo();

  const [topicsOpen, setTopicsOpen] = useState(true);
  const [syllabusOpen, setSyllabusOpen] = useState(true);
  const [meetOpen, setMeetOpen] = useState(false);
  const [openModules, setOpenModules] = useState(null);
  const [session, setSession] = useState(null);
  const [meetLink, setMeetLink] = useState("");
  const [joining, setJoining] = useState(false);
  const [commentDraft, setCommentDraft] = useState({});
  const [activeTopicId, setActiveTopicId] = useState(null);
  const joinedRef = useRef(false);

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
  const link = meetLink || batch?.meetLink || "";

  const openMeet = () => {
    if (!link) {
      showError("No Google Meet link configured for this batch");
      return;
    }
    if (/meet\.jit\.si/i.test(link)) {
      showError(
        "This batch still has a Jitsi link. Ask admin to set a Google Meet URL on the batch."
      );
      return;
    }
    window.open(link, "_blank", "noopener,noreferrer");
  };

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

  const addRecording = async (topic) => {
    if (videoMutation.isPending) return;
    const link = await promptInput({
      title: "Add class recording",
      placeholder: "Paste YouTube or Google Drive URL",
      confirmText: "Add recording",
      validate: (value) =>
        isValidVideoUrl(value)
          ? undefined
          : "Please enter a valid YouTube or Google Drive URL",
    });
    if (!link) return;

    try {
      await videoMutation.mutateAsync({
        batchId,
        courseId: topic.courseId,
        moduleIndex: topic.moduleIndex,
        sectionIndex: topic.sectionIndex,
        videoUrl: link,
      });
      showSuccess("Recording added to topic");
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not add recording");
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
    <div className={`trainer-classroom ${topicsOpen ? "topics-open" : "topics-collapsed"}`}>
      <section className="tc-stage">
        <header className="tc-stage-head">
          <button type="button" className="trainer-back-btn" onClick={back}>
            <span className="trainer-back-btn-circle">
              <FaArrowLeft />
            </span>
            <span className="trainer-back-btn-label">Back to batch</span>
          </button>
          <div className="tc-stage-title">
            <p className="tc-kicker">Live classroom</p>
            <h1>{batch.batchName}</h1>
            <p>{batch.courseName}</p>
          </div>
          <span className={`tc-live-pill ${isLive ? "is-live" : joining ? "is-joining" : "is-idle"}`}>
            {joining ? "Starting…" : isLive ? "Session live" : session?.endTime ? "Ended" : "Ready"}
          </span>
        </header>

        <div className="tc-stage-body">
          <div className="tc-session-meta">
            <article>
              <span>Session</span>
              <strong>{joining ? "Starting…" : isLive ? "Live" : session?.endTime ? "Ended" : "Ready"}</strong>
            </article>
            <article>
              <span>Attendance</span>
              <strong>
                {attendance.present + attendance.late}/{attendance.total || "—"}
              </strong>
            </article>
            <article>
              <span>Topics done</span>
              <strong>
                {counts.completed}/{counts.total}
              </strong>
            </article>
          </div>

          <div className="tc-attendance-bar" aria-live="polite">
            Attendance: {attendance.present + attendance.late} Present
            {attendance.late ? ` (${attendance.late} late)` : ""} | {attendance.absent} Absent
            <span className="tc-attendance-meta">
              · Topics & Meet tools are in the right panel
            </span>
          </div>
        </div>
      </section>

      {!topicsOpen ? (
        <button
          type="button"
          className="tc-topics-rail"
          onClick={() => setTopicsOpen(true)}
          aria-label="Show topics"
          title="Show topics"
        >
          <FaChevronLeft />
          <span>Topics</span>
        </button>
      ) : null}

      <aside className="tc-topics" aria-label="Class topics">
        <div className="tc-topics-head">
          <div>
            <p className="tc-kicker">Live tools</p>
            <h2>Class panel</h2>
          </div>
          <button
            type="button"
            className="tc-icon-btn"
            onClick={() => setTopicsOpen(false)}
            aria-label="Minimize panel"
            title="Minimize panel"
          >
            <FaChevronRight />
          </button>
        </div>

        <div className="tc-panel-stack">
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
                                          <button
                                            type="button"
                                            className="tc-btn tc-btn-ghost"
                                            disabled={videoMutation.isPending}
                                            onClick={() => addRecording(topic)}
                                            title="Add class recording"
                                          >
                                            <BiVideo />
                                            {videoMutation.isPending ? "Adding…" : "Add recording"}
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

          <div className={`tc-drop ${meetOpen ? "is-open" : ""}`}>
            <button
              type="button"
              className="tc-drop-toggle"
              onClick={() => setMeetOpen((v) => !v)}
              aria-expanded={meetOpen}
            >
              <span className="tc-drop-label">
                <BiVideo />
                <span>
                  <strong>{session?.endTime ? "Class ended" : "Google Meet"}</strong>
                  <em>{link ? "Meet link ready" : "No link set"}</em>
                </span>
              </span>
              <FaChevronRight className={`tc-drop-chevron ${meetOpen ? "is-open" : ""}`} />
            </button>

            {meetOpen ? (
              <div className="tc-drop-body">
                <div className="tc-meet-actions">
                  <button
                    type="button"
                    className="tc-btn tc-btn-primary"
                    onClick={openMeet}
                    disabled={!link || joining}
                  >
                    <BiPlay />
                    {isLive ? "Open Meet" : "Start Meet"}
                    <BiLinkExternal />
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
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}
