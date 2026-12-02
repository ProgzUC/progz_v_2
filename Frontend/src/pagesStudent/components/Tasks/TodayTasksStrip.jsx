import React from "react";
import { Link } from "react-router-dom";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import "./StudentTasks.css";

export default function TodayTasksStrip() {
  const { data, isLoading } = useStudentAssignments();
  const today = data?.buckets?.today || [];
  const overdue = data?.buckets?.overdue || [];
  const pending = data?.buckets?.pending || [];

  if (isLoading) return null;

  const highlight = today.length ? today : overdue.length ? overdue.slice(0, 3) : pending.slice(0, 3);
  const heading = today.length
    ? "Today's Tasks"
    : overdue.length
      ? "Overdue Tasks"
      : "Upcoming Tasks";

  if (!highlight.length) {
    return (
      <section className="today-tasks-strip is-empty" aria-label="Today's tasks">
        <div className="today-tasks-strip-inner">
          <div>
            <h2>Today&apos;s Tasks</h2>
            <p>No tasks due today. You&apos;re clear.</p>
          </div>
          <Link to="/student-dashboard/tasks">View all assignments</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="today-tasks-strip" aria-label="Today's tasks">
      <div className="today-tasks-strip-inner">
        <div className="today-tasks-strip-head">
          <div>
            <h2>{heading}</h2>
            <p>
              {today.length} due today · {pending.length} pending · {overdue.length} overdue
            </p>
          </div>
          <Link to="/student-dashboard/tasks">Open assignments</Link>
        </div>
        <ul>
          {highlight.slice(0, 3).map((task) => (
            <li key={task._id}>
              <Link to={`/student-dashboard/tasks/${task._id}`}>
                <strong>{task.title}</strong>
                <span>{task.batch?.name || "Batch"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
