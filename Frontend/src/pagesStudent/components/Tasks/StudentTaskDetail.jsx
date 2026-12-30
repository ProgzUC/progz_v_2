import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./StudentTasks.css";
import { useAssignmentDetail, useSubmitAssignment } from "../../../hooks/useAssignments";
import { uploadToCloudinary } from "../../../utils/cloudinary";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import { showError, showSuccess } from "../../../utils/toast";
import { getErrorMessage } from "../../../utils/apiError";

export default function StudentTaskDetail() {
  const { taskId } = useParams();
  const { data, isLoading, isError, refetch } = useAssignmentDetail(taskId);
  const submitMutation = useSubmitAssignment();

  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [comments, setComments] = useState("");
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  if (isLoading) return <Loader message="Loading task..." />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Task could not be loaded"
        message="It may have been removed or you are not assigned."
        onRetry={() => refetch()}
      />
    );
  }

  const submission = data.mySubmission;
  const canSubmit =
    !submission ||
    submission.status === "needs_changes" ||
    submission.status === "submitted" ||
    submission.status === "late";

  const onPickFiles = async (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of picked) {
        const result = await uploadToCloudinary(file, "assignment-submissions");
        uploaded.push({
          url: result.url || result.secure_url,
          publicId: result.publicId || result.public_id || "",
          fileType: result.fileType || file.type || "",
          originalName: result.originalName || file.name,
        });
      }
      setFiles((prev) => [...prev, ...uploaded].slice(0, 5));
      showSuccess("File uploaded");
    } catch (err) {
      showError(getErrorMessage(err, "Couldn't upload the file. Try again."));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async () => {
    try {
      await submitMutation.mutateAsync({
        id: taskId,
        payload: {
          files,
          githubUrl,
          liveUrl,
          comments,
        },
      });
      showSuccess("Task submitted");
      setFiles([]);
      setComments("");
    } catch (err) {
      showError(getErrorMessage(err, "Couldn't submit the task. Try again."));
    }
  };

  return (
    <div className="pz-frame student-tasks-page">
      <header className="pz-page-head is-stacked">
        <Link to="/student-dashboard/tasks" className="pz-back">
          <i className="bi bi-arrow-left" aria-hidden="true" /> All tasks
        </Link>
        <h1>{data.title}</h1>
        <p>
          {data.batch?.name || "Batch"}, set by {data.createdBy?.name || "your trainer"}
        </p>
      </header>

      <section className="student-tasks-card detail-grid">
        <div>
          <h2>Instructions</h2>
          <p className="prewrap">{data.description || "No instructions provided."}</p>

          <dl className="task-meta-dl">
            <div>
              <dt>Assigned</dt>
              <dd>
                {new Date(data.publishedAt || data.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
              </dd>
            </div>
            <div>
              <dt>Due date</dt>
              <dd>
                {new Date(data.dueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span className={`pill pill-${data.myStatus}`}>{data.myStatus}</span>
              </dd>
            </div>
          </dl>

          {(data.referenceLinks || []).length > 0 && (
            <>
              <h3>Reference materials</h3>
              <ul>
                {data.referenceLinks.map((link) => (
                  <li key={link}>
                    <a href={link} target="_blank" rel="noreferrer">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}

          {(data.attachments || []).length > 0 && (
            <>
              <h3>Attachments</h3>
              <ul>
                {data.attachments.map((f) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noreferrer">
                      {f.originalName || "Download"}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}

          {submission?.feedback ? (
            <div className="feedback-note">
              <h3>Trainer feedback</h3>
              <p className="prewrap">{submission.feedback}</p>
            </div>
          ) : null}
        </div>

        <div className="submit-panel">
          <h2>Submit work</h2>
          {submission && submission.status !== "needs_changes" ? (
            <p className="submit-status">
              Current status: <strong>{submission.status}</strong>
              {submission.submittedAt
                ? ` · ${new Date(submission.submittedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}`
                : ""}
            </p>
          ) : null}

          {submission?.status === "needs_changes" ? (
            <p className="needs-changes-banner">Trainer requested changes. Please resubmit.</p>
          ) : null}

          {canSubmit && submission?.status !== "reviewed" ? (
            <>
              <label>
                Upload ZIP / PDF
                <input type="file" multiple onChange={onPickFiles} disabled={uploading} />
              </label>
              {files.length > 0 && (
                <ul className="file-chips">
                  {files.map((f) => (
                    <li key={f.url}>{f.originalName}</li>
                  ))}
                </ul>
              )}
              <label>
                GitHub repository URL
                <input
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/..."
                />
              </label>
              <label>
                Live project URL
                <input
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              <label>
                Comments
                <textarea
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Notes for your trainer"
                />
              </label>
              <button
                type="button"
                className="submit-btn"
                onClick={handleSubmit}
                disabled={submitMutation.isPending || uploading}
              >
                {submitMutation.isPending ? "Submitting…" : "Submit task"}
              </button>
            </>
          ) : (
            <p>This submission is locked after review.</p>
          )}
        </div>
      </section>
    </div>
  );
}
