import React from "react";
import { Link } from "react-router-dom";
import "./TrainerTasks.css";
import { useTrainerAssignments } from "../../../hooks/useAssignments";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState, EmptyState } from "../../../components/common/PageState";

const formatDue = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function TrainerTasks() {
  const { data, isLoading, isError, refetch } = useTrainerAssignments();
  const rows = Array.isArray(data) ? data : [];

  return (
    <div className="trainer-tasks-page">
      <header className="trainer-tasks-hero">
        <div>
          <h1>Tasks &amp; Assignments</h1>
          <p>Publish tasks from a batch, then track student submissions.</p>
        </div>
        <Link to="/trainer-dashboard/batches" className="trainer-tasks-cta">
          Go to My Batches
        </Link>
      </header>

      <section className="trainer-tasks-card">
        {isLoading ? (
          <Loader message="Loading tasks..." inline />
        ) : isError ? (
          <ErrorState
            title="Tasks could not be loaded"
            message="Try again in a moment."
            onRetry={() => refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No tasks yet"
            message="Open a batch → Students → Assign Task to publish your first assignment."
            icon="bi-journal-check"
          />
        ) : (
          <div className="trainer-tasks-board">
            {[
              { key: "pending", title: "Pending", match: (row) => (row.stats?.pending ?? 0) > 0 && (row.stats?.overdue ?? 0) === 0 },
              { key: "submitted", title: "Submitted", match: (row) => (row.stats?.pending ?? 0) === 0 && (row.stats?.overdue ?? 0) === 0 },
              { key: "overdue", title: "Overdue", match: (row) => (row.stats?.overdue ?? 0) > 0 },
            ].map((column) => {
              const items = rows.filter(column.match);
              return (
                <section key={column.key} className={`trainer-tasks-column trainer-tasks-column--${column.key}`}>
                  <header>
                    <h2>{column.title}</h2>
                    <span>{items.length}</span>
                  </header>
                  <div className="trainer-tasks-column-list">
                    {items.length === 0 ? (
                      <p className="trainer-tasks-column-empty">No tasks</p>
                    ) : (
                      items.map((row) => (
                        <article key={row._id} className="trainer-task-card">
                          <strong>{row.title}</strong>
                          <p>{row.batch?.name || "—"}</p>
                          <div className="trainer-task-card-meta">
                            <span>Due {formatDue(row.dueAt)}</span>
                            <span>{row.stats?.submitted ?? 0} submitted</span>
                            <span>{row.stats?.pending ?? 0} pending</span>
                            <span>{row.stats?.overdue ?? 0} overdue</span>
                          </div>
                          <Link to={`/trainer-dashboard/tasks/${row._id}`}>View</Link>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
