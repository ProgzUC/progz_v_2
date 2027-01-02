import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useBatch, useRemoveStudent } from "../../../hooks/useBatches";
import { useCourse } from "../../../hooks/useCourses";
import { useBatchAttendanceReport, useClassSessions } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import {
  FaArrowLeft,
  FaUsers,
  FaChalkboardTeacher,
  FaBook,
  FaCalendar,
  FaClock,
  FaVideo,
  FaCheckCircle,
  FaTimesCircle,
  FaPencilAlt,
  FaUserPlus,
  FaExternalLinkAlt,
  FaClipboardList,
} from "react-icons/fa";
import { formatBatchCourseNames } from "../../../features/batches/batchFormState";
import {
  formatNextClass,
  formatScheduleHm,
  getNextClassAtFromSchedule,
} from "../../../pagesStudent/utils/formatNextClass";
import "./ViewBatch.css";
import { formatTopicLabel } from "../../../utils/curriculumLabel";
import { createBatchMeet } from "../../../api/googleApi";
import { showError, showSuccess } from "../../../utils/toast";
import { confirmDelete } from "../../../utils/confirmDelete";
import ModuleNavigator from "../../../components/common/ModuleNavigator/ModuleNavigator";

const ViewBatch = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: batch, isLoading, isError, refetch } = useBatch(id);
  const { mutate: removeStudentMutation, isPending: isRemovingStudent } = useRemoveStudent();
  const [creatingMeet, setCreatingMeet] = useState(false);
  const { data: course } = useCourse(batch?.course?._id || batch?.course);
  const { data: attendanceReport, isLoading: attendanceLoading } =
    useBatchAttendanceReport(id);
  const { data: sessionsData, isLoading: sessionsLoading } = useClassSessions(id);

  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);

  const handleRemoveStudent = async (student) => {
    const studentId = typeof student === "object" ? student._id || student.id : student;
    const studentName =
      typeof student === "object" ? student.name || student.email || "this student" : "this student";
    if (!studentId) return;
    const ok = await confirmDelete(
      "Remove student?",
      `Remove ${studentName} from this batch?`
    );
    if (!ok) return;
    removeStudentMutation(
      { batchId: id, studentId: String(studentId) },
      {
        onSuccess: async () => {
          showSuccess("Student removed from this batch.");
          await refetch();
        },
        onError: (err) => {
          showError(err.response?.data?.message || err.response?.data?.msg || "Could not remove student");
        },
      }
    );
  };

  const handleCreateMeet = async () => {
    try {
      setCreatingMeet(true);
      const result = await createBatchMeet(id);
      showSuccess(result?.msg || "Google Meet created");
      await refetch();
    } catch (error) {
      showError(error.response?.data?.message || "Could not create Google Meet");
    } finally {
      setCreatingMeet(false);
    }
  };

  const getStatusClass = (status) => {
    const s = (status || "").toLowerCase();
    switch (s) {
      case "active":
        return "status-active";
      case "completed":
        return "status-completed";
      case "upcoming":
        return "status-upcoming";
      default:
        return "";
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getTrainerForModule = (moduleIndex) => {
    if (!batch?.trainers) return null;
    const trainer = batch.trainers.find(
      (t) => t.assignedModules && t.assignedModules.includes(moduleIndex)
    );
    return trainer?.trainer;
  };

  const getSectionCompletion = (moduleIndex, sectionIndex) => {
    if (!batch?.sectionProgress) return null;
    return batch.sectionProgress.find(
      (p) => p.moduleIndex === moduleIndex && p.sectionIndex === sectionIndex
    );
  };

  const getTrainerName = (trainerId) => {
    if (!trainerId) return "Unknown";
    if (typeof trainerId === "object")
      return trainerId.name || trainerId.email || "Unknown";
    return trainerId;
  };

  const nextClassAt = useMemo(() => {
    if (!batch) return null;
    return getNextClassAtFromSchedule(batch.daysOfWeek, batch.classTiming);
  }, [batch]);

  const sessions = useMemo(() => {
    const list = sessionsData?.sessions || sessionsData || [];
    return Array.isArray(list) ? list : [];
  }, [sessionsData]);

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort(
          (a, b) =>
            new Date(b.startTime || b.date || 0) -
            new Date(a.startTime || a.date || 0)
        )
        .slice(0, 8),
    [sessions]
  );

  const topicSummary = useMemo(() => {
    const rows = batch?.sectionProgress || [];
    let completed = 0;
    let incomplete = 0;
    let pending = 0;
    rows.forEach((p) => {
      if (p.topicStatus === "completed") completed += 1;
      else if (p.topicStatus === "incomplete") incomplete += 1;
      else pending += 1;
    });
    return { completed, incomplete, pending, total: rows.length };
  }, [batch]);

  const recordingCount = useMemo(() => {
    const modules = course?.modules || [];
    let count = 0;
    modules.forEach((mod) => {
      count += (mod.videoReferences || mod.videos || []).length;
      (mod.sections || []).forEach((sec) => {
        count += (sec.videoReferences || sec.videos || []).length;
      });
    });
    return count;
  }, [course]);

  useEffect(() => {
    const count = course?.modules?.length || 0;
    if (!count) {
      setSelectedModuleIndex(0);
      return;
    }
    setSelectedModuleIndex((prev) => (prev >= 0 && prev < count ? prev : 0));
  }, [course]);

  if (isLoading) return <Loader />;
  if (isError || !batch)
    return <div className="error-message">Failed to load batch details.</div>;

  const timingLabel =
    batch.classTiming?.startTime && batch.classTiming?.endTime
      ? `${formatScheduleHm(batch.classTiming.startTime)} – ${formatScheduleHm(
          batch.classTiming.endTime
        )} IST`
      : "—";

  return (
    <div className="view-batch-page">
      <div className="view-batch-header">
        <button
          type="button"
          className="back-btn"
          onClick={() => navigate("/admin/batches")}
        >
          <FaArrowLeft /> Back to Batches
        </button>
        <div className="header-title-row">
          <div className="header-title">
            <h1>{batch.name}</h1>
            <span className={`status-badge ${getStatusClass(batch.status)}`}>
              <span className="dot" />
              {batch.status || "Unknown"}
            </span>
          </div>
          <div className="view-batch-actions">
            <button
              type="button"
              className="vb-action-btn"
              onClick={() => navigate(`/admin/batches?edit=${id}`)}
            >
              <FaPencilAlt /> Edit batch
            </button>
            <button
              type="button"
              className="vb-action-btn"
              onClick={() => navigate(`/admin/enroll?batchId=${id}`)}
            >
              <FaUserPlus /> Add students
            </button>
            {batch.meetLink ? (
              <a
                className="vb-action-btn vb-action-primary"
                href={batch.meetLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaExternalLinkAlt /> Open Meet
              </a>
            ) : (
              <button
                type="button"
                className="vb-action-btn vb-action-primary"
                onClick={handleCreateMeet}
                disabled={creatingMeet}
              >
                <FaVideo /> {creatingMeet ? "Creating Meet..." : "Create Meet"}
              </button>
            )}
            <button
              type="button"
              className="vb-action-btn"
              onClick={() => navigate("/admin/reports/attendance")}
            >
              <FaClipboardList /> Attendance reports
            </button>
          </div>
        </div>
      </div>

      <div className="vb-summary-strip">
        <article>
          <span>Next class</span>
          <strong>
            {nextClassAt
              ? formatNextClass(nextClassAt.toISOString(), batch.classTiming)
              : "No upcoming class"}
          </strong>
        </article>
        <article>
          <span>Schedule</span>
          <strong>{timingLabel}</strong>
          <em>{batch.daysOfWeek?.join(", ") || "Days not set"}</em>
        </article>
        <article>
          <span>Topics</span>
          <strong>
            {topicSummary.completed} done · {topicSummary.incomplete} continue ·{" "}
            {topicSummary.pending} pending
          </strong>
        </article>
        <article>
          <span>Recordings</span>
          <strong>
            {recordingCount} video{recordingCount === 1 ? "" : "s"} on curriculum
          </strong>
        </article>
        <article>
          <span>Sessions</span>
          <strong>
            {attendanceLoading || sessionsLoading
              ? "…"
              : `${attendanceReport?.totalSessions ?? sessions.length} held`}
          </strong>
        </article>
      </div>

      <div className="batch-cards-grid">
        <div className="view-batch-card">
          <h2 className="card-title">
            <FaBook /> Batch Information
          </h2>
          <div className="info-grid">
            <div className="info-item">
              <span className="info-label">Course:</span>
              <span className="info-value">{formatBatchCourseNames(batch)}</span>
            </div>
            <div className="info-item">
              <span className="info-label">
                <FaCalendar /> Start Date:
              </span>
              <span className="info-value">{formatDate(batch.startDate)}</span>
            </div>
            <div className="info-item">
              <span className="info-label">
                <FaCalendar /> End Date:
              </span>
              <span className="info-value">{formatDate(batch.endDate)}</span>
            </div>
            <div className="info-item">
              <span className="info-label">
                <FaClock /> Class Timing:
              </span>
              <span className="info-value">{timingLabel}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Days:</span>
              <span className="info-value">
                {batch.daysOfWeek?.join(", ") || "—"}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">
                <FaVideo /> Meet Link:
              </span>
              <span className="info-value">
                {batch.meetLink ? (
                  <a
                    href={batch.meetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Join Meeting
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="view-batch-card">
          <h2 className="card-title">
            <FaChalkboardTeacher /> Trainers
          </h2>
          {batch.trainers && batch.trainers.length > 0 ? (
            <div className="trainers-list">
              {batch.trainers.map((t, idx) => {
                const trainerId = String(t.trainer?._id || t.trainer || "");
                const cohost = (batch.meetCohosts || []).find(
                  (row) => String(row.trainer?._id || row.trainer || "") === trainerId
                );
                const cohostReady = ["assigned", "already_assigned"].includes(cohost?.status);
                return (
                <div key={idx} className="trainer-item">
                  <div className="trainer-header">
                    <div className="trainer-avatar">
                      {getTrainerName(t.trainer).charAt(0).toUpperCase()}
                    </div>
                    <div className="trainer-info">
                      <h3>{getTrainerName(t.trainer)}</h3>
                      <div className="trainer-meta">
                        {t.isCurrent && (
                          <span className="current-badge">Current</span>
                        )}
                        <span className="current-badge">
                          {cohostReady ? "Meet co-host" : "Meet co-host pending"}
                        </span>
                      </div>
                    </div>
                  </div>
                  {t.assignedModules &&
                    t.assignedModules.length > 0 &&
                    course?.modules && (
                      <div className="assigned-modules">
                        <strong>Assigned Modules:</strong>
                        <ul>
                          {t.assignedModules.map((modIdx) => (
                            <li key={modIdx}>
                              {course.modules[modIdx]?.title ||
                                `Module ${modIdx + 1}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>
                );
              })}
            </div>
          ) : (
            <p className="empty-message">No trainers assigned yet.</p>
          )}
        </div>
      </div>

      <div className="view-batch-card">
        <h2 className="card-title">
          <FaClipboardList /> Attendance summary
        </h2>
        {attendanceLoading ? (
          <p className="empty-message">Loading attendance…</p>
        ) : !attendanceReport?.studentReports?.length ? (
          <p className="empty-message">
            No attendance data yet. Sessions appear after class is started.
          </p>
        ) : (
          <>
            <p className="vb-muted">
              {attendanceReport.totalSessions} session
              {attendanceReport.totalSessions === 1 ? "" : "s"} recorded
            </p>
            <div className="vb-table-wrap">
              <table className="vb-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Present</th>
                    <th>Late</th>
                    <th>Absent</th>
                    <th>Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceReport.studentReports.map((row) => (
                    <tr key={String(row.studentId)}>
                      <td>
                        <strong>{row.studentName}</strong>
                        <div className="vb-sub">{row.studentEmail}</div>
                      </td>
                      <td>{row.present}</td>
                      <td>{row.late}</td>
                      <td>{row.absent}</td>
                      <td>{row.attendancePercentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {recentSessions.length > 0 ? (
          <div className="vb-recent-sessions">
            <h3>Recent sessions</h3>
            <ul>
              {recentSessions.map((session) => {
                const present = (session.attendance || []).filter(
                  (a) => a.status === "Present" || a.status === "Late"
                ).length;
                const total = (session.attendance || []).length;
                return (
                  <li key={String(session._id)}>
                    <span>{formatDateTime(session.startTime || session.date)}</span>
                    <span>
                      {session.endTime ? "Ended" : "Live / open"} · {present}/
                      {total} joined
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>

      {course?.modules && course.modules.length > 0 && (
        <div className="view-batch-card">
          <h2 className="card-title">
            <FaBook /> Course Content, Topics & Recordings
          </h2>
          <ModuleNavigator
            modules={course.modules}
            activeIndex={selectedModuleIndex}
            onSelect={setSelectedModuleIndex}
          />
          {(() => {
            const modIdx = selectedModuleIndex;
            const module = course.modules[modIdx];
            if (!module) return null;
            const trainer = getTrainerForModule(modIdx);
            const moduleVideos =
              module.videoReferences || module.videos || [];

            return (
              <div className="modules-list">
                <div className="module-item">
                  <div className="module-header module-header-static">
                    <div className="module-title-section">
                      <h3>
                        Module {modIdx + 1}: {module.title}
                      </h3>
                      {moduleVideos.length > 0 ? (
                        <span className="vb-chip">
                          <FaVideo /> {moduleVideos.length}
                        </span>
                      ) : null}
                    </div>
                    {trainer && (
                      <div className="module-trainer">
                        <FaChalkboardTeacher />
                        <span>{getTrainerName(trainer)}</span>
                      </div>
                    )}
                  </div>

                  <div className="module-content">
                    {module.description && (
                      <p className="module-description">
                        {module.description}
                      </p>
                    )}

                    {moduleVideos.length > 0 ? (
                      <div className="vb-video-list">
                        <strong>Module recordings</strong>
                        <ul>
                          {moduleVideos.map((url, i) => (
                            <li key={`${modIdx}-mv-${i}`}>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Video {i + 1}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {module.sections && module.sections.length > 0 && (
                      <div className="sections-list">
                        <h4>Sections / Topics</h4>
                        {module.sections.map((section, secIdx) => {
                          const completion = getSectionCompletion(
                            modIdx,
                            secIdx
                          );
                          const isCompleted = completion?.isCompleted;
                          const topicStatus =
                            completion?.topicStatus || "pending";
                          const topicComment = completion?.topicComment || "";
                          const sectionTitle =
                            typeof section === "object"
                              ? section.title ||
                                section.name ||
                                section.sectionName ||
                                "Untitled Section"
                              : section;
                          const sectionVideos =
                            section.videoReferences || section.videos || [];

                          return (
                            <div
                              key={secIdx}
                              className={`section-item ${
                                isCompleted ? "completed" : ""
                              }`}
                            >
                              <div className="section-header">
                                <div className="section-title">
                                  {isCompleted ? (
                                    <FaCheckCircle className="status-icon completed" />
                                  ) : (
                                    <FaTimesCircle className="status-icon pending" />
                                  )}
                                  <span>{formatTopicLabel(sectionTitle, modIdx, secIdx)}</span>
                                  <span
                                    className={`vb-topic-pill vb-topic-${topicStatus}`}
                                  >
                                    {topicStatus}
                                  </span>
                                  {sectionVideos.length > 0 ? (
                                    <span className="vb-chip">
                                      <FaVideo /> {sectionVideos.length}
                                    </span>
                                  ) : null}
                                </div>
                                {isCompleted && completion && (
                                  <div className="completion-info">
                                    <span className="completed-by">
                                      Unlocked by:{" "}
                                      {getTrainerName(completion.completedBy)}
                                    </span>
                                    <span className="completed-date">
                                      {formatDateTime(
                                        completion.completionTime
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                              {topicComment ? (
                                <p className="vb-topic-comment">
                                  Trainer note: {topicComment}
                                </p>
                              ) : null}
                              {sectionVideos.length > 0 ? (
                                <ul className="vb-inline-videos">
                                  {sectionVideos.map((url, i) => (
                                    <li key={`${modIdx}-${secIdx}-v-${i}`}>
                                      <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Recording {i + 1}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      <div className="view-batch-card">
        <h2 className="card-title">
          <FaUsers /> Enrolled Students ({batch.students?.length || 0})
        </h2>
        {batch.students && batch.students.length > 0 ? (
          <div className="students-grid">
            {batch.students.map((student, idx) => {
              const studentKey =
                typeof student === "object" ? student._id || student.id || idx : student || idx;
              return (
              <div key={studentKey} className="student-card">
                <div className="student-avatar">
                  {(typeof student === "object"
                    ? student.name || student.email || "S"
                    : "S"
                  )
                    .charAt(0)
                    .toUpperCase()}
                </div>
                <div className="student-info">
                  <h4>
                    {typeof student === "object"
                      ? student.name || student.email || "Unknown"
                      : student}
                  </h4>
                  {typeof student === "object" && student.email && (
                    <span className="student-email">{student.email}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="student-remove-btn"
                  onClick={() => handleRemoveStudent(student)}
                  disabled={isRemovingStudent}
                >
                  Remove
                </button>
              </div>
              );
            })}
          </div>
        ) : (
          <p className="empty-message">No students enrolled yet.</p>
        )}
      </div>
    </div>
  );
};

export default ViewBatch;
