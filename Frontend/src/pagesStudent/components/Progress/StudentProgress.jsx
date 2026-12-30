import { Link, useNavigate } from "react-router-dom";
import { KpiStrip, PageHead, Panel, Row } from "../../../components/dashboard/DashboardParts";
import { plural } from "../../../components/dashboard/dates";
import { useStudentCourses } from "../../../hooks/useStudentCourses";
import { useStudentAttendance } from "../../../hooks/useStudentAttendance";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

const HOME = "/student-dashboard";

export default function StudentProgress() {
  const navigate = useNavigate();
  const { data: coursesData, isLoading, isError, refetch } = useStudentCourses();
  const { data: attendanceData } = useStudentAttendance();

  if (isLoading) return <Loader message="Loading your progress…" />;
  if (isError) {
    return (
      <ErrorState
        title="Couldn't load your progress"
        message="Check your connection and try again."
        onRetry={() => refetch()}
      />
    );
  }

  const courses = coursesData?.enrolledCourses || [];
  const totalLessons = courses.reduce((sum, c) => sum + (Number(c.totalLessons) || 0), 0);
  const completedLessons = courses.reduce((sum, c) => sum + (Number(c.completedLessons) || 0), 0);
  const overall = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const summary = attendanceData?.summary;

  return (
    <div className="pz-page">
      <PageHead title="Progress" text="How far you are in each course" />
      <KpiStrip
        items={[
          {
            label: "Overall progress",
            icon: "bi-graph-up-arrow",
            value: `${overall}%`,
            note: "Across all your courses",
          },
          {
            label: "Lessons done",
            icon: "bi-check2-circle",
            value: completedLessons,
            note: `Out of ${totalLessons}`,
          },
          {
            label: "Courses",
            icon: "bi-book",
            value: courses.length,
            note: "Enrolled",
            to: `${HOME}/my-courses`,
          },
          {
            label: "Attendance",
            icon: "bi-calendar-check",
            value: summary?.totalSessions ? `${summary.attendancePercentage}%` : "–",
            note: summary?.totalSessions
              ? plural(summary.totalSessions, "class", "classes")
              : "No classes held yet",
            to: `${HOME}/my-attendance`,
          },
        ]}
      />
      <Panel title="Progress by course">
        {courses.length ? (
          <ul className="pz-list">
            {courses.map((course) => (
              <Row
                key={course.courseId}
                icon="bi-book"
                title={course.courseName || "Course"}
                text={[
                  course.batchName,
                  `${course.completedLessons ?? 0} of ${plural(course.totalLessons ?? 0, "lesson")}`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                progress={course.progressPercentage}
              >
                <Link
                  className="pz-btn is-small"
                  to={`${HOME}/my-courses`}
                  state={{ courseId: course.courseId }}
                  aria-label={`Open ${course.courseName}`}
                >
                  Open
                </Link>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No courses yet"
            message="Once you join a course, your progress shows up here."
            actionLabel="Explore courses"
            onAction={() => navigate(`${HOME}/browse`)}
          />
        )}
      </Panel>
    </div>
  );
}
