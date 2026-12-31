import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useStudentBatches } from "../../../hooks/useStudentCourses";
import { useJoinClass } from "../../../hooks/useClassSession";
import { formatNextClass, formatScheduleHm } from "../../utils/formatNextClass";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";
import { showError, showSuccess } from "../../../utils/toast";
import "./StudentClassroomHub.css";

export default function StudentClassroomHub() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useStudentBatches();
  const joinClassMutation = useJoinClass();

  const activeBatches = useMemo(() => data?.activeBatches || [], [data?.activeBatches]);
  const completedBatches = useMemo(() => data?.completedBatches || [], [data?.completedBatches]);
  const joinableBatches = useMemo(
    () => activeBatches.filter((b) => b.status === "active" || b.status === "upcoming"),
    [activeBatches]
  );

  const handleDirectMeet = async (batch) => {
    const batchId = batch.batchId || batch._id || batch.id;
    if (!batchId || joinClassMutation.isPending) return;
    try {
      const result = await joinClassMutation.mutateAsync(batchId);
      const link = result?.meetLink || batch.meetLink;
      if (link) {
        window.open(link, "_blank", "noopener,noreferrer");
      }
      if (result?.status) {
        showSuccess(`Attendance marked (${result.status})`);
      }
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || "Could not open Meet link");
    }
  };

  if (isLoading) return <Loader message="Loading your classrooms..." />;

  if (isError) {
    return (
      <div className="sc-hub-page">
        <div className="sc-hub-container">
          <ErrorState
            title="Classrooms could not be loaded"
            message="Please try again to load your scheduled classes."
            onRetry={() => refetch()}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="sc-hub-page">
      <div className="sc-hub-container">
        <header className="sc-hub-header">
          <div>
            <p className="sc-hub-kicker">Live Sessions</p>
            <h1>Classroom</h1>
            <p className="sc-hub-sub">
              Join your scheduled live classes directly from here. Attendance is tracked automatically when you enter.
            </p>
          </div>
          <span className="sc-hub-count">
            <i className="bi bi-camera-video-fill" aria-hidden="true"></i>
            {joinableBatches.length} Active {joinableBatches.length === 1 ? "Class" : "Classes"}
          </span>
        </header>

        {joinableBatches.length === 0 ? (
          <div className="sc-hub-card">
            <EmptyState
              title="No active classrooms right now"
              message="Once you are enrolled in an active batch, your live classes will appear here ready to join."
              icon="bi-camera-video"
              actionLabel="View My Batches"
              onAction={() => navigate("/student-dashboard/my-batches")}
            />
          </div>
        ) : (
          <div className="sc-hub-grid">
            {joinableBatches.map((batch) => {
              const batchId = batch.batchId || batch._id || batch.id;
              const timing = batch.classTiming;
              const timingLabel =
                timing?.startTime && timing?.endTime
                  ? `${formatScheduleHm(timing.startTime)} – ${formatScheduleHm(timing.endTime)} IST`
                  : "Schedule not set";
              const nextClass = formatNextClass(
                batch.nextClassAt,
                batch.classTiming,
                batch.daysOfWeek
              );
              const courseLabels =
                (batch.courses || []).map((c) => c.courseName).filter(Boolean).join(", ") ||
                (batch.courseNames || []).join(", ") ||
                "Assigned Course";
              const isLive = batch.status === "active";

              return (
                <article key={batchId} className="sc-class-card">
                  <div className="sc-class-card-top">
                    <span className={`sc-status-pill ${isLive ? "is-live" : "is-upcoming"}`}>
                      <span className="sc-status-dot" />
                      {isLive ? "Active Batch" : "Upcoming"}
                    </span>
                    {Array.isArray(batch.daysOfWeek) && batch.daysOfWeek.length > 0 ? (
                      <span className="sc-days-pill">{batch.daysOfWeek.join(" · ")}</span>
                    ) : null}
                  </div>

                  <div className="sc-class-card-body">
                    <h2>{batch.batchName}</h2>
                    <p className="sc-class-course">{courseLabels}</p>

                    <div className="sc-class-meta-list">
                      <div className="sc-class-meta-item">
                        <i className="bi bi-clock" aria-hidden="true"></i>
                        <span>{timingLabel}</span>
                      </div>
                      {nextClass ? (
                        <div className="sc-class-meta-item">
                          <i className="bi bi-calendar-event" aria-hidden="true"></i>
                          <span>Next class: {nextClass}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="sc-class-card-actions">
                    <button
                      type="button"
                      className="sc-btn sc-btn--primary"
                      onClick={() => navigate(`/student-dashboard/classroom/${batchId}`)}
                    >
                      <i className="bi bi-camera-video-fill" aria-hidden="true"></i>
                      Join Classroom
                    </button>
                    {batch.isLiveSession ? (
                      <button
                        type="button"
                        className="sc-btn sc-btn--ghost"
                        onClick={() => handleDirectMeet(batch)}
                        disabled={joinClassMutation.isPending}
                      >
                        <i className="bi bi-box-arrow-up-right" aria-hidden="true"></i>
                        Open Meet
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {completedBatches.length > 0 ? (
          <section className="sc-completed-section">
            <h3>Completed Batches ({completedBatches.length})</h3>
            <div className="sc-completed-list">
              {completedBatches.map((batch) => {
                const batchId = batch.batchId || batch._id || batch.id;
                return (
                  <div key={batchId} className="sc-completed-row">
                    <div>
                      <strong>{batch.batchName}</strong>
                      <span>
                        {(batch.courseNames || []).join(", ") || "Completed course"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="sc-btn sc-btn--ghost"
                      onClick={() => navigate(`/student-dashboard/classroom/${batchId}`)}
                    >
                      View Classroom
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
