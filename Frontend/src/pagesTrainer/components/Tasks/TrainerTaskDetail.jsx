import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./TrainerTasks.css";
import { useAssignmentDetail, useReviewSubmission } from "../../../hooks/useAssignments";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import { showError, showSuccess } from "../../../utils/toast";
import { getErrorMessage } from "../../../utils/apiError";

const statusLabel = {
  submitted: "Submitted",
  late: "Submitted (late)",
  pending: "Pending",
  today: "Due today",
  overdue: "Overdue",
  reviewed: "Reviewed",
  needs_changes: "Needs changes",
};

export default function TrainerTaskDetail() {
  const { taskId } = useParams();
  const { data, isLoading, isError, refetch } = useAssignmentDetail(taskId);
  const reviewMutation = useReviewSubmission();
  const [drafts, setDrafts] = useState({});

  if (isLoading) return <Loader message="Loading task..." />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Task could not be loaded"
        message="It may have been removed."
        onRetry={() => refetch()}
      />
    );
  }

  const roster = data.roster || [];

  const saveReview = async (studentId, status) => {
    try {
      await reviewMutation.mutateAsync({
        assignmentId: taskId,
        studentId,
        payload: {
          status,
          feedback: drafts[studentId] || "",
        },
      });
      showSuccess(status === "needs_changes" ? "Asked for changes" : "Feedback saved");
    } catch (err) {
      showError(getErrorMessage(err, "Couldn't save the feedback. Try again."));
    }
  };

  return (
    <div className="pz-frame trainer-tasks-page">
      <header className="pz-page-head">
        <div>
          <Link to="/trainer-dashboard/tasks" className="pz-back">
            <i className="bi bi-arrow-left" aria-hidden="true" /> All tasks
          </Link>
          <h1>{data.title}</h1>
          <p>
            {data.batch?.name || "Batch"}, due{" "}
            {new Date(data.dueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
      </header>

      <section className="trainer-tasks-card">
        <h2 className="trainer-tasks-section-title">Instructions</h2>
        <p className="trainer-tasks-desc">{data.description || "No description."}</p>
        {(data.referenceLinks || []).length > 0 && (
          <ul className="trainer-tasks-links">
            {data.referenceLinks.map((link) => (
              <li key={link}>
                <a href={link} target="_blank" rel="noreferrer">
                  {link}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="trainer-tasks-card">
        <h2 className="trainer-tasks-section-title">Student submissions</h2>
        <div className="trainer-tasks-table-wrap">
          <table className="pz-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Status</th>
                <th>Work</th>
                <th>Feedback</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((row) => {
                const studentId = String(row.student?._id || row.student);
                const sub = row.submission;
                return (
                  <tr key={studentId}>
                    <td>
                      <strong>{row.student?.name || "Student"}</strong>
                      <div className="muted">{row.student?.email}</div>
                    </td>
                    <td>
                      <span className={`status-chip status-${row.status}`}>
                        {statusLabel[row.status] || row.status}
                      </span>
                    </td>
                    <td>
                      {sub ? (
                        <div className="submission-bits">
                          {(sub.files || []).map((f) => (
                            <a key={f.url} href={f.url} target="_blank" rel="noreferrer">
                              {f.originalName || "File"}
                            </a>
                          ))}
                          {sub.githubUrl ? (
                            <a href={sub.githubUrl} target="_blank" rel="noreferrer">
                              GitHub
                            </a>
                          ) : null}
                          {sub.liveUrl ? (
                            <a href={sub.liveUrl} target="_blank" rel="noreferrer">
                              Live URL
                            </a>
                          ) : null}
                          {sub.comments ? <div className="muted">{sub.comments}</div> : null}
                        </div>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      {sub ? (
                        <div className="feedback-box">
                          <textarea
                            rows={2}
                            placeholder="Feedback for student"
                            value={drafts[studentId] ?? sub.feedback ?? ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [studentId]: e.target.value }))
                            }
                          />
                          <div className="feedback-actions">
                            <button
                              type="button"
                              onClick={() => saveReview(studentId, "reviewed")}
                              disabled={reviewMutation.isPending}
                            >
                              Mark reviewed
                            </button>
                            <button
                              type="button"
                              className="ghost"
                              onClick={() => saveReview(studentId, "needs_changes")}
                              disabled={reviewMutation.isPending}
                            >
                              Request changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="muted">Waiting for submit</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
