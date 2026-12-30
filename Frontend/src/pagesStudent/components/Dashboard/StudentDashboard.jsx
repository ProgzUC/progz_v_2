import { Link } from "react-router-dom";
import {
  EmptyNote,
  KpiStrip,
  PageHead,
  Panel,
  Pill,
  Row,
  WeekStrip,
} from "../../../components/dashboard/DashboardParts";
import {
  batchMeetsOn,
  currentWeek,
  dayKey,
  formatClock,
  formatDay,
  greeting,
  plural,
} from "../../../components/dashboard/dates";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import LiveClassReminder from "../LiveClassReminder/LiveClassReminder";
import { getAuthData } from "../../../utils/authStorage";
import { useStudentProfile } from "../../../hooks/useStudentProfile";
import { useStudentCourses, useStudentBatches } from "../../../hooks/useStudentCourses";
import { useStudentAssignments } from "../../../hooks/useAssignments";
import { useStudentAttendance } from "../../../hooks/useStudentAttendance";
import { formatScheduleHm } from "../../utils/formatNextClass";

const HOME = "/student-dashboard";

const ATTENDANCE_TONES = { Present: "ok", Late: "warn", Absent: "bad" };

const sum = (list, key) => list.reduce((total, item) => total + (Number(item[key]) || 0), 0);

function buildWeek(batches, history) {
  return currentWeek().map((day) => {
    const base = { key: day.key, weekday: day.weekday, day: day.day };
    const records = history.filter((record) => dayKey(record.date) === day.key);
    const classes = batches.filter((batch) => batchMeetsOn(batch, day));
    const firstClass = classes
      .map((batch) => batch.classTiming?.startTime)
      .filter(Boolean)
      .sort()[0];

    if (day.isToday) {
      const text = firstClass ? formatScheduleHm(firstClass) : records[0]?.status || "No class";
      return { ...base, tone: "today", text };
    }
    if (records.length) {
      const status =
        ["Absent", "Late"].find((value) => records.some((record) => record.status === value)) ||
        "Present";
      return { ...base, tone: ATTENDANCE_TONES[status], text: status };
    }
    if (!day.isPast && firstClass) return { ...base, text: formatScheduleHm(firstClass) };
    return { ...base, tone: "free", text: classes.length ? "Not held" : "No class" };
  });
}

export default function StudentDashboard() {
  const { data: profile } = useStudentProfile();
  const courses = useStudentCourses();
  const { data: batchesData } = useStudentBatches();
  const assignments = useStudentAssignments();
  const { data: attendance } = useStudentAttendance();

  if (courses.isLoading) return <Loader message="Loading your dashboard…" />;
  if (courses.isError) {
    return (
      <ErrorState
        title="Couldn't load your dashboard"
        message="Check your connection and try again."
        onRetry={() => courses.refetch()}
      />
    );
  }

  const name = profile?.name || getAuthData().user?.name || "there";
  const enrolled = courses.data?.enrolledCourses || [];
  const doneLessons = sum(enrolled, "completedLessons");
  const allLessons = sum(enrolled, "totalLessons");
  const finished = enrolled.filter((course) => Number(course.progressPercentage) >= 100).length;

  const buckets = assignments.data?.buckets || {};
  const today = buckets.today || [];
  const tasks = [
    ...(buckets.overdue || []).map((task) => ({ task, tone: "bad", label: "Overdue" })),
    ...today.map((task) => ({ task, tone: "warn", label: "Due today" })),
    ...(buckets.pending || []).map((task) => ({ task, tone: "info", label: "Upcoming" })),
  ];
  const overdueCount = buckets.overdue?.length || 0;

  const feedback = (assignments.data?.items || [])
    .filter((task) => task.mySubmission?.reviewedAt)
    .sort((a, b) => new Date(b.mySubmission.reviewedAt) - new Date(a.mySubmission.reviewedAt))
    .slice(0, 3);

  const summary = attendance?.summary;
  const attended = (summary?.present || 0) + (summary?.late || 0);

  const intro = today.length
    ? `${plural(today.length, "task")} ${today.length === 1 ? "is" : "are"} due today.`
    : overdueCount
      ? `${plural(overdueCount, "task")} ${overdueCount === 1 ? "is" : "are"} overdue.`
      : "No task is due today.";

  return (
    <div className="pz-page">
      <PageHead title={`${greeting()}, ${name.split(" ")[0]}`} text={intro} />

      <LiveClassReminder variant="hero" />

      <KpiStrip
        items={[
          {
            label: "Overall progress",
            icon: "bi-graph-up-arrow",
            value: `${allLessons ? Math.round((doneLessons / allLessons) * 100) : 0}%`,
            note: `${doneLessons} of ${plural(allLessons, "lesson")}`,
            to: `${HOME}/progress`,
          },
          {
            label: "Attendance",
            icon: "bi-calendar-check",
            value: summary?.totalSessions ? `${summary.attendancePercentage}%` : "–",
            note: summary?.totalSessions
              ? `${attended} of ${summary.totalSessions} classes`
              : "No classes held yet",
            to: `${HOME}/my-attendance`,
          },
          {
            label: "Open tasks",
            icon: "bi-clipboard-check",
            value: tasks.length,
            note: overdueCount ? `${overdueCount} overdue` : `${today.length} due today`,
            to: `${HOME}/tasks`,
            hot: overdueCount + today.length > 0,
          },
          {
            label: "Courses finished",
            icon: "bi-award",
            value: finished,
            note: `Out of ${enrolled.length}`,
            to: `${HOME}/certificate`,
          },
        ]}
      />

      <Panel
        size="is-wide"
        title="Continue learning"
        link={{ to: `${HOME}/my-courses`, label: "All courses" }}
      >
        {enrolled.length ? (
          <ul className="pz-list">
            {enrolled.slice(0, 4).map((course) => (
              <Row
                key={course.courseId}
                icon="bi-book"
                title={course.courseName}
                text={
                  course.continueLesson?.title && course.progressPercentage < 100
                    ? `Next: ${course.continueLesson.title}`
                    : `${course.completedLessons || 0} of ${plural(course.totalLessons || 0, "lesson")}`
                }
                progress={course.progressPercentage}
              >
                <Link
                  className="pz-btn is-small"
                  to={`${HOME}/my-courses`}
                  state={{ courseId: course.courseId, openContinue: true }}
                  aria-label={`Open ${course.courseName}`}
                >
                  {course.progressPercentage >= 100 ? "Open" : "Resume"}
                </Link>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote icon="bi-book" title="No courses yet" text="Pick a course to start learning.">
            <Link className="pz-btn is-primary" to={`${HOME}/browse`}>
              Explore courses
            </Link>
          </EmptyNote>
        )}
      </Panel>

      <Panel size="is-side" title="Tasks" link={{ to: `${HOME}/tasks`, label: "All tasks" }}>
        {tasks.length ? (
          <ul className="pz-list">
            {tasks.slice(0, 4).map(({ task, tone, label }) => (
              <Row
                key={task._id}
                icon="bi-clipboard-check"
                title={task.title}
                text={
                  tone === "warn"
                    ? `Due today, ${formatClock(task.dueAt)}`
                    : `${tone === "bad" ? "Was due" : "Due"} ${formatDay(task.dueAt)}`
                }
              >
                <Pill tone={tone}>{label}</Pill>
                <Link
                  className="pz-btn is-small"
                  to={`${HOME}/tasks/${task._id}`}
                  aria-label={`Open ${task.title}`}
                >
                  Open
                </Link>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-check2-circle"
            title={assignments.isLoading ? "Loading tasks…" : "Nothing left to do"}
            text={assignments.isLoading ? "" : "New tasks from your trainer show up here."}
          />
        )}
      </Panel>

      <Panel
        size="is-wide"
        title="This week"
        note="Your classes and attendance"
        link={{ to: `${HOME}/my-attendance`, label: "My attendance" }}
      >
        <WeekStrip
          days={buildWeek(batchesData?.activeBatches || [], attendance?.attendanceHistory || [])}
        />
      </Panel>

      <Panel size="is-side" title="Trainer feedback">
        {feedback.length ? (
          <ul className="pz-list">
            {feedback.map((task) => {
              const reviewed = task.mySubmission.status === "reviewed";
              return (
                <Row
                  key={task._id}
                  icon={reviewed ? "bi-check-circle" : "bi-pencil"}
                  title={task.title}
                  text={task.mySubmission.feedback ? `“${task.mySubmission.feedback}”` : null}
                >
                  <Pill tone={reviewed ? "ok" : "warn"}>
                    {reviewed ? "Reviewed" : "Changes asked"}
                  </Pill>
                </Row>
              );
            })}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-chat-left-text"
            title="No feedback yet"
            text="Your trainer's comments on submitted tasks show up here."
          />
        )}
      </Panel>
    </div>
  );
}
