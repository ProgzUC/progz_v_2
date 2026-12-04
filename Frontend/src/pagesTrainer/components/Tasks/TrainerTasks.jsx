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
          <div className="trainer-tasks-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Batch</th>
                  <th>Due</th>
                  <th>Submitted</th>
                  <th>Pending</th>
                  <th>Overdue</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row._id}>
                    <td>
                      <strong>{row.title}</strong>
                    </td>
                    <td>{row.batch?.name || "—"}</td>
                    <td>{formatDue(row.dueAt)}</td>
                    <td>{row.stats?.submitted ?? 0}</td>
                    <td>{row.stats?.pending ?? 0}</td>
                    <td>{row.stats?.overdue ?? 0}</td>
                    <td>
                      <Link to={`/trainer-dashboard/tasks/${row._id}`}>View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
