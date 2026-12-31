import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./StudentProjects.css";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const formatStatus = (status) =>
  String(status || "submitted")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function StudentProjects() {
  const { data, isLoading, isError, refetch } = useStudentAssignments();
  const [search, setSearch] = useState("");

  const projects = useMemo(() => {
    const submitted = data?.buckets?.submitted || [];
    return submitted.filter((item) => item.mySubmission);
  }, [data]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((item) => {
      const hay = `${item.title || ""} ${item.batch?.name || ""} ${item.mySubmission?.githubUrl || ""} ${item.mySubmission?.liveUrl || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [projects, search]);

  return (
    <div className="student-projects-page">
      <div className="spj-container">
        <header className="spj-header-card">
          <div>
            <p className="spj-kicker">Hands-on work</p>
            <h1>My Projects</h1>
            <p className="spj-sub">
              Submitted assignments with GitHub, live demo, and file links appear here as your project portfolio.
            </p>
          </div>
          <div className="spj-count">
            <strong>{projects.length}</strong>
            <span>{projects.length === 1 ? "project" : "projects"}</span>
          </div>
        </header>

        <div className="spj-search-box">
          <i className="bi bi-search" aria-hidden="true"></i>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, batch, or link..."
            aria-label="Search projects"
          />
        </div>

        <section className="spj-card">
          {isLoading ? (
            <Loader message="Loading projects..." inline />
          ) : isError ? (
            <ErrorState
              title="Projects could not be loaded"
              message="Try again shortly."
              onRetry={() => refetch()}
            />
          ) : list.length === 0 ? (
            <EmptyState
              title={search.trim() ? "No matching projects" : "No projects submitted yet"}
              message={
                search.trim()
                  ? "Try a different search."
                  : "Submit an assignment with a GitHub repo, live URL, or files and it will show up here."
              }
              icon="bi-folder2-open"
            />
          ) : (
            <ul className="spj-list">
              {list.map((item) => {
                const submission = item.mySubmission || {};
                const files = Array.isArray(submission.files) ? submission.files : [];
                return (
                  <li key={item._id} className="spj-item">
                    <div className="spj-item-main">
                      <strong>{item.title}</strong>
                      <div className="spj-chips">
                        <span>{item.batch?.name || "Batch"}</span>
                        <span>{formatStatus(submission.status || item.statusLabel)}</span>
                        <span>Submitted {formatDate(submission.submittedAt)}</span>
                      </div>
                      {submission.comments ? <p className="spj-notes">{submission.comments}</p> : null}
                      <div className="spj-links">
                        {submission.githubUrl ? (
                          <a href={submission.githubUrl} target="_blank" rel="noreferrer">
                            GitHub
                          </a>
                        ) : null}
                        {submission.liveUrl ? (
                          <a href={submission.liveUrl} target="_blank" rel="noreferrer">
                            Live demo
                          </a>
                        ) : null}
                        {files.map((file) => (
                          <a key={file.url} href={file.url} target="_blank" rel="noreferrer">
                            {file.originalName || "File"}
                          </a>
                        ))}
                      </div>
                    </div>
                    <Link to={`/student-dashboard/tasks/${item._id}`} className="spj-open">
                      Open task
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
