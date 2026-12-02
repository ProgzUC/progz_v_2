import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./StudentTasks.css";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

const TABS = [
  { key: "today", label: "Today's Tasks" },
  { key: "pending", label: "Pending" },
  { key: "submitted", label: "Submitted" },
  { key: "overdue", label: "Overdue" },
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
    : "—";

export default function StudentTasks() {
  const { data, isLoading, isError, refetch } = useStudentAssignments();
  const [tab, setTab] = useState("today");

  const buckets = data?.buckets || {};
  const list = useMemo(() => {
    if (tab === "today" && (buckets.today || []).length === 0 && (buckets.pending || []).length) {
      // Soft fallback: if nothing due today, still show pending under Today empty state
      return buckets.today || [];
    }
    return buckets[tab] || [];
  }, [buckets, tab]);

  return (
    <div className="student-tasks-page">
      <header className="student-tasks-hero">
        <h1>My Assignments</h1>
        <p>Today&apos;s tasks, pending work, submissions, and overdue items.</p>
      </header>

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
            {item.label}
            <span>{(buckets[item.key] || []).length}</span>
          </button>
        ))}
      </div>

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
            title={tab === "today" ? "No tasks due today" : "Nothing here"}
            message={
              tab === "today"
                ? "You're clear for today. Check Pending for upcoming work."
                : "When your trainer assigns work, it will show up here."
            }
            icon="bi-journal-check"
          />
        ) : (
          <ul className="student-tasks-list">
            {list.map((task) => (
              <li key={task._id}>
                <Link to={`/student-dashboard/tasks/${task._id}`}>
                  <div>
                    <strong>{task.title}</strong>
                    <span>
                      {task.batch?.name || "Batch"} · Trainer {task.createdBy?.name || "—"}
                    </span>
                  </div>
                  <div className="student-tasks-meta">
                    <em>Due {formatDue(task.dueAt)}</em>
                    <span className={`pill pill-${task.statusLabel}`}>{task.statusLabel}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
