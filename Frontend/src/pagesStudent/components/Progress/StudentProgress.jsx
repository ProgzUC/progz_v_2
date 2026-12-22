import React from "react";
import { useNavigate } from "react-router-dom";
import { useStudentCourses } from "../../../hooks/useStudentCourses";
import { useStudentAttendance } from "../../../hooks/useStudentAttendance";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

export default function StudentProgress() {
  const navigate = useNavigate();
  const { data: coursesData, isLoading, isError, refetch } = useStudentCourses();
  const { data: attendanceData } = useStudentAttendance();

  const courses = coursesData?.enrolledCourses || [];
  const totalLessons = courses.reduce((sum, c) => sum + (Number(c.totalLessons) || 0), 0);
  const completedLessons = courses.reduce((sum, c) => sum + (Number(c.completedLessons) || 0), 0);
  const overallPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const attendanceRecords = Array.isArray(attendanceData?.records)
    ? attendanceData.records
    : Array.isArray(attendanceData)
      ? attendanceData
      : [];
  const presentCount = attendanceRecords.filter((r) =>
    ["present", "late"].includes(String(r.status || "").toLowerCase())
  ).length;
  const attendancePct =
    attendanceRecords.length > 0
      ? Math.round((presentCount / attendanceRecords.length) * 100)
      : null;

  if (isLoading) return <Loader message="Loading your progress..." />;
  if (isError) {
    return (
      <div style={{ padding: "24px" }}>
        <ErrorState
          title="Progress could not be loaded"
          message="Please try again to refresh your progress."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <div className="sd-page">
      <div className="sd-container">
        <section className="sd-stats-grid" aria-label="Progress summary">
          <div className="sd-stat-card" style={{ cursor: "default" }}>
            <span className="sd-stat-icon"><i className="bi bi-graph-up-arrow" /></span>
            <div>
              <strong>{overallPct}%</strong>
              <em>Overall Completion</em>
            </div>
          </div>
          <div className="sd-stat-card" style={{ cursor: "default" }}>
            <span className="sd-stat-icon"><i className="bi bi-check2-circle" /></span>
            <div>
              <strong>{completedLessons} / {totalLessons}</strong>
              <em>Lessons Completed</em>
            </div>
          </div>
          <div className="sd-stat-card" style={{ cursor: "default" }}>
            <span className="sd-stat-icon"><i className="bi bi-book-half" /></span>
            <div>
              <strong>{courses.length}</strong>
              <em>Enrolled Courses</em>
            </div>
          </div>
          <div className="sd-stat-card" onClick={() => navigate("/student-dashboard/my-attendance")}>
            <span className="sd-stat-icon"><i className="bi bi-calendar-check" /></span>
            <div>
              <strong>{attendancePct !== null ? `${attendancePct}%` : "—"}</strong>
              <em>Attendance Rate</em>
            </div>
          </div>
        </section>

        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Course-by-Course Progress</h2>
              <p>Click any course to open its module-wise curriculum</p>
            </div>
          </div>

          {courses.length === 0 ? (
            <EmptyState
              title="No enrolled courses yet"
              message="Once you enroll in a course, your completion progress will be tracked here."
              actionLabel="Explore Courses"
              onAction={() => navigate("/student-dashboard/browse")}
            />
          ) : (
            <div className="sd-course-list">
              {courses.map((course) => {
                const cid = course.courseId || course.id || course._id;
                const pct = Math.round(Number(course.progressPercentage) || 0);
                return (
                  <article key={cid} className="sd-course-row">
                    <div className="sd-course-meta">
                      <div className="sd-course-title-row">
                        <h3>{course.courseName || "Course"}</h3>
                        <span className="sd-pct-badge">{pct}%</span>
                      </div>
                      <p className="sd-course-sub">
                        {course.batchName ? `${course.batchName} · ` : ""}
                        {course.completedLessons ?? 0} of {course.totalLessons ?? 0} lessons completed
                      </p>
                      <div className="sd-progress-track">
                        <div className="sd-progress-fill" style={{ width: `${Math.min(100, pct)}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="sd-btn sd-btn--subtle"
                      onClick={() =>
                        navigate("/student-dashboard/my-courses", { state: { courseId: cid } })
                      }
                    >
                      Open Curriculum
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
