import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAuthData } from "../../../utils/authStorage";
import { useStudentProfile } from "../../../hooks/useStudentProfile";
import { useStudentCourses, useStudentBatches } from "../../../hooks/useStudentCourses";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import "./StudentDashboard.css";

const greetingForHour = (hour) => {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export default function StudentDashboard() {
  const navigate = useNavigate();
  const authData = getAuthData();
  const { data: profile } = useStudentProfile();
  const { data: coursesData, isLoading: coursesLoading } = useStudentCourses();
  const { data: batchesData } = useStudentBatches();
  const { data: assignmentsData, isLoading: tasksLoading } = useStudentAssignments();

  const studentName = profile?.name || authData?.user?.name || "Student";
  const firstName = studentName.split(" ")[0];
  const greeting = greetingForHour(new Date().getHours());

  const enrolledCourses = coursesData?.enrolledCourses || [];
  const activeBatchesList = batchesData?.activeBatches || [];

  const enrolledCount = enrolledCourses.length;
  const activeBatchesCount =
    activeBatchesList.length ||
    new Set(enrolledCourses.map((c) => c.batchId).filter(Boolean)).size;

  const completedLessons = enrolledCourses.reduce(
    (sum, c) => sum + (Number(c.completedLessons) || 0),
    0
  );
  const totalLessons = enrolledCourses.reduce(
    (sum, c) => sum + (Number(c.totalLessons) || 0),
    0
  );
  const overallProgress =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const todayTasks = assignmentsData?.buckets?.today || [];
  const overdueTasks = assignmentsData?.buckets?.overdue || [];
  const pendingTasks = assignmentsData?.buckets?.pending || [];
  const openTasksCount = todayTasks.length + overdueTasks.length + pendingTasks.length;

  const priorityTasks = [
    ...overdueTasks.map((t) => ({ ...t, _status: "Overdue", _tone: "danger" })),
    ...todayTasks.map((t) => ({ ...t, _status: "Due Today", _tone: "warning" })),
    ...pendingTasks.map((t) => ({ ...t, _status: "Upcoming", _tone: "info" })),
  ].slice(0, 4);

  return (
    <div className="sd-page">
      <div className="sd-container">
        {/* Welcome Banner */}
        <section className="sd-hero-card">
          <div className="sd-hero-copy">
            <p className="sd-kicker">Student workspace</p>
            <h1>
              {greeting}, {firstName}
            </h1>
            <p className="sd-lead">
              Stay on top of your enrolled courses, upcoming live classes, and daily assignments.
            </p>
            <div className="sd-hero-actions">
              <button
                type="button"
                className="sd-btn sd-btn--primary"
                onClick={() => navigate("/student-dashboard/my-courses")}
              >
                <i className="bi bi-play-fill" aria-hidden="true"></i>
                Continue Learning
              </button>
              <button
                type="button"
                className="sd-btn sd-btn--ghost"
                onClick={() => navigate("/student-dashboard/compiler")}
              >
                <i className="bi bi-code-square" aria-hidden="true"></i>
                Open Compiler
              </button>
              <button
                type="button"
                className="sd-btn sd-btn--ghost"
                onClick={() => navigate("/student-dashboard/browse")}
              >
                <i className="bi bi-compass" aria-hidden="true"></i>
                Explore Courses
              </button>
            </div>
          </div>

          <div className="sd-hero-summary">
            <div className="sd-progress-ring-card">
              <span className="sd-ring-label">Overall Progress</span>
              <strong>{overallProgress}%</strong>
              <div className="sd-progress-track">
                <div
                  className="sd-progress-fill"
                  style={{ width: `${Math.min(100, overallProgress)}%` }}
                />
              </div>
              <span className="sd-ring-sub">
                {completedLessons} of {totalLessons || 0} lessons completed
              </span>
            </div>
          </div>
        </section>

        {/* 4 KPI Stat Cards */}
        <section className="sd-stats-grid" aria-label="Learning overview">
          <button
            type="button"
            className="sd-stat-card"
            onClick={() => navigate("/student-dashboard/my-courses")}
          >
            <span className="sd-stat-icon">
              <i className="bi bi-book-half" aria-hidden="true"></i>
            </span>
            <div>
              <strong>{enrolledCount}</strong>
              <em>Enrolled Courses</em>
            </div>
          </button>

          <button
            type="button"
            className="sd-stat-card"
            onClick={() => navigate("/student-dashboard/my-batches")}
          >
            <span className="sd-stat-icon">
              <i className="bi bi-people-fill" aria-hidden="true"></i>
            </span>
            <div>
              <strong>{activeBatchesCount}</strong>
              <em>Active Batches</em>
            </div>
          </button>

          <button
            type="button"
            className="sd-stat-card"
            onClick={() => navigate("/student-dashboard/my-courses")}
          >
            <span className="sd-stat-icon">
              <i className="bi bi-check2-circle" aria-hidden="true"></i>
            </span>
            <div>
              <strong>{completedLessons}</strong>
              <em>Completed Lessons</em>
            </div>
          </button>

          <button
            type="button"
            className="sd-stat-card"
            onClick={() => navigate("/student-dashboard/tasks")}
          >
            <span className="sd-stat-icon">
              <i className="bi bi-journal-check" aria-hidden="true"></i>
            </span>
            <div>
              <strong>{openTasksCount}</strong>
              <em>Open Assignments</em>
            </div>
          </button>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="sd-workspace-grid">
          {/* Left: Enrolled Courses */}
          <section className="sd-panel">
            <div className="sd-panel-head">
              <div>
                <h2>My Enrolled Courses</h2>
                <p>Pick up right where you left off</p>
              </div>
              <Link to="/student-dashboard/my-courses" className="sd-link">
                View all
              </Link>
            </div>

            {coursesLoading ? (
              <div className="sd-empty-state">Loading your courses...</div>
            ) : enrolledCourses.length === 0 ? (
              <div className="sd-empty-state">
                <i className="bi bi-book" aria-hidden="true"></i>
                <h3>No enrolled courses yet</h3>
                <p>Explore the catalog to browse available programs and tracks.</p>
                <button
                  type="button"
                  className="sd-btn sd-btn--primary"
                  onClick={() => navigate("/student-dashboard/browse")}
                >
                  Explore Courses
                </button>
              </div>
            ) : (
              <div className="sd-course-list">
                {enrolledCourses.slice(0, 4).map((course) => {
                  const pct = Math.round(Number(course.progressPercentage) || 0);
                  const cid = course.courseId || course._id || course.id;
                  return (
                    <article key={cid} className="sd-course-row">
                      <div className="sd-course-meta">
                        <div className="sd-course-title-row">
                          <h3>{course.courseName || course.title || "Course"}</h3>
                          <span className="sd-pct-badge">{pct}%</span>
                        </div>
                        <p className="sd-course-sub">
                          {course.batchName ? `${course.batchName} · ` : ""}
                          {course.completedLessons ?? 0} / {course.totalLessons ?? 0} lessons
                        </p>
                        <div className="sd-progress-track">
                          <div
                            className="sd-progress-fill"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="sd-btn sd-btn--subtle"
                        onClick={() =>
                          navigate("/student-dashboard/my-courses", {
                            state: { courseId: cid },
                          })
                        }
                      >
                        Resume
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Tasks + Quick Shortcuts */}
          <div className="sd-side-stack">
            <section className="sd-panel">
              <div className="sd-panel-head">
                <div>
                  <h2>Tasks &amp; Deadlines</h2>
                  <p>
                    {todayTasks.length} due today · {overdueTasks.length} overdue
                  </p>
                </div>
                <Link to="/student-dashboard/tasks" className="sd-link">
                  View all
                </Link>
              </div>

              {tasksLoading ? (
                <div className="sd-empty-state sd-empty-state--compact">Loading tasks...</div>
              ) : priorityTasks.length === 0 ? (
                <div className="sd-empty-state sd-empty-state--compact">
                  <i className="bi bi-check-circle" aria-hidden="true"></i>
                  <p>All caught up! No pending tasks right now.</p>
                </div>
              ) : (
                <ul className="sd-task-list">
                  {priorityTasks.map((task) => (
                    <li key={task._id}>
                      <Link to={`/student-dashboard/tasks/${task._id}`} className="sd-task-item">
                        <div className="sd-task-copy">
                          <strong>{task.title}</strong>
                          <span>{task.batch?.name || "Assigned task"}</span>
                        </div>
                        <span className={`sd-pill sd-pill--${task._tone}`}>
                          {task._status}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="sd-panel">
              <div className="sd-panel-head">
                <div>
                  <h2>Quick Access</h2>
                  <p>Jump straight to your tools</p>
                </div>
              </div>
              <div className="sd-quick-grid">
                <button
                  type="button"
                  className="sd-quick-tile"
                  onClick={() => navigate("/student-dashboard/my-batches")}
                >
                  <i className="bi bi-camera-video-fill" aria-hidden="true"></i>
                  <span>Live Batches</span>
                </button>
                <button
                  type="button"
                  className="sd-quick-tile"
                  onClick={() => navigate("/student-dashboard/compiler")}
                >
                  <i className="bi bi-code-slash" aria-hidden="true"></i>
                  <span>Code Compiler</span>
                </button>
                <button
                  type="button"
                  className="sd-quick-tile"
                  onClick={() => navigate("/student-dashboard/my-attendance")}
                >
                  <i className="bi bi-calendar-check" aria-hidden="true"></i>
                  <span>Attendance</span>
                </button>
                <button
                  type="button"
                  className="sd-quick-tile"
                  onClick={() => navigate("/student-dashboard/certificate")}
                >
                  <i className="bi bi-award-fill" aria-hidden="true"></i>
                  <span>Certificates</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
