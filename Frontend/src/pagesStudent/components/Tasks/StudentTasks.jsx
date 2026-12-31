import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./StudentTasks.css";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

const TABS = [
  { key: "today", label: "Due Today", icon: "bi-sun" },
  { key: "pending", label: "Pending", icon: "bi-hourglass-split" },
  { key: "submitted", label: "Submitted", icon: "bi-check2-circle" },
  { key: "overdue", label: "Overdue", icon: "bi-exclamation-triangle" },
];

const formatDue = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "No due date";

const formatStatusLabel = (status) =>
  String(status || "pending")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function StudentTasks() {
  const { data, isLoading, isError, refetch } = useStudentAssignments();
  const [tab, setTab] = useState("today");
  const [search, setSearch] = useState("");

  const buckets = data?.buckets || {};

  const counts = {
    today: (buckets.today || []).length,
    pending: (buckets.pending || []).length,
    submitted: (buckets.submitted || []).length,
    overdue: (buckets.overdue || []).length,
  };

  const list = useMemo(() => {
    const items = buckets[tab] || [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((task) => {
      const hay = `${task.title || ""} ${task.batch?.name || ""} ${task.createdBy?.name || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [buckets, tab, search]);

  return (
    <div className="student-tasks-page">
      <div className="st-container">
        {/* Header & Summary KPIs */}
        <header className="st-header-card">
          <div className="st-header-copy">
            <p className="st-kicker">Practice &amp; Submissions</p>
            <h1>Tasks &amp; Assignments</h1>
            <p className="st-sub">
              Stay on schedule with daily tasks, upcoming assignments, and trainer feedback.
            </p>
          </div>

          <div className="st-kpi-strip">
            <button
              type="button"
              className={`st-kpi ${tab === "today" ? "is-selected" : ""}`}
              onClick={() => setTab("today")}
            >
              <strong>{counts.today}</strong>
              <span>Due Today</span>
            </button>
            <button
              type="button"
              className={`st-kpi ${tab === "pending" ? "is-selected" : ""}`}
              onClick={() => setTab("pending")}
            >
              <strong>{counts.pending}</strong>
              <span>Pending</span>
            </button>
            <button
              type="button"
              className={`st-kpi ${tab === "submitted" ? "is-selected" : ""}`}
              onClick={() => setTab("submitted")}
            >
              <strong>{counts.submitted}</strong>
              <span>Submitted</span>
            </button>
            <button
              type="button"
              className={`st-kpi st-kpi--danger ${tab === "overdue" ? "is-selected" : ""}`}
              onClick={() => setTab("overdue")}
            >
              <strong>{counts.overdue}</strong>
              <span>Overdue</span>
            </button>
          </div>
        </header>

        {/* Controls Bar: Tabs + Search */}
        <div className="st-controls-bar">
          <div className="student-tasks-tabs" role="tablist">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                className={tab === item.key ? "active" : ""}
                onClick={() => setTab(item.key)}
              >
                <i className={`bi ${item.icon}`} aria-hidden="true"></i>
                {item.label}
                <span>{counts[item.key]}</span>
              </button>
            ))}
          </div>

          <div className="st-search-box">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title or batch..."
              aria-label="Search assignments"
            />
          </div>
        </div>

        {/* Assignment Cards Panel */}
        <section className="student-tasks-card">
          {isLoading ? (
            <Loader message="Loading tasks..." inline />
          ) : isError ? (
            <ErrorState
              title="Tasks could not be loaded"
              message="Try again shortly."
              onRetry={() => refetch()}
            />
          ) : list.length === 0 ? (
            <EmptyState
              title={
                search.trim()
                  ? "No matching tasks"
                  : tab === "today"
                    ? "No tasks due today"
                    : `No ${tab} tasks`
              }
              message={
                search.trim()
                  ? "Try clearing your search or switching tabs."
                  : tab === "today"
                    ? "You're clear for today. Check Pending for upcoming assignments."
                    : "When your trainer assigns work, it will appear right here."
              }
              icon="bi-journal-check"
            />
          ) : (
            <ul className="student-tasks-list">
              {list.map((task) => {
                const statusKey = task.statusLabel || tab;
                return (
                  <li key={task._id}>
                    <Link to={`/student-dashboard/tasks/${task._id}`} className="st-task-card">
                      <div className="st-task-left">
                        <span className={`st-task-icon st-task-icon--${statusKey}`}>
                          <i className="bi bi-journal-text" aria-hidden="true"></i>
                        </span>
                        <div className="st-task-info">
                          <strong>{task.title}</strong>
                          <div className="st-task-chips">
                            <span className="st-chip">
                              <i className="bi bi-people" aria-hidden="true"></i>
                              {task.batch?.name || "Batch"}
                            </span>
                            {task.createdBy?.name ? (
                              <span className="st-chip">
                                <i className="bi bi-person" aria-hidden="true"></i>
                                {task.createdBy.name}
                              </span>
                            ) : null}
                            <span className="st-chip">
                              <i className="bi bi-clock" aria-hidden="true"></i>
                              Due {formatDue(task.dueAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="student-tasks-meta">
                        <span className={`pill pill-${statusKey}`}>
                          {formatStatusLabel(statusKey)}
                        </span>
                        <span className="st-open-arrow">
                          Open <i className="bi bi-arrow-right" aria-hidden="true"></i>
                        </span>
                      </div>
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
