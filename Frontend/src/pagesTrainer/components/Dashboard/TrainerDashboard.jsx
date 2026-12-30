import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  EmptyNote,
  KpiStrip,
  PageHead,
  Panel,
  Pill,
  Progress,
  Row,
  WeekStrip,
} from "../../../components/dashboard/DashboardParts";
import {
  batchMeetsOn,
  currentWeek,
  greeting,
  plural,
} from "../../../components/dashboard/dates";
import Loader from "../../../components/common/Loader/Loader";
import TrainerStatus from "../TrainerStatus";
import TrainerLiveClassReminder from "../LiveClassReminder/TrainerLiveClassReminder";
import { fetchAssignmentDetail } from "../../../api/assignmentApi";
import { getBatchAttendanceReport, getTrainerDailyReport } from "../../../api/classSessionApi";
import { useTrainerBootstrap } from "../../../hooks/useTrainerBootstrap";
import { useTrainerAssignments } from "../../../hooks/useAssignments";
import { formatScheduleHm } from "../../../pagesStudent/utils/formatNextClass";
import { countToReview, reviewsLeft } from "../../utils/dashboard";
import { formatTimingText } from "../../../pagesStudent/utils/formatNextClass";

const HOME = "/trainer-dashboard";
const MAX_ROWS = 4;
/** Same limits the attendance warnings use. */
const LOW_ATTENDANCE = 75;
const MIN_SESSIONS = 3;

const CLASS_STATUS = {
  live: { tone: "live", label: "Live now", icon: "bi-camera-video", action: "Open" },
  upcoming: { tone: "info", label: "Upcoming", icon: "bi-clock", action: "Open" },
  completed: { tone: "ok", label: "Completed", icon: "bi-check-circle" },
  missed: { tone: "bad", label: "Missed", icon: "bi-exclamation-circle" },
};

const attended = (report) =>
  (report?.studentReports || []).reduce(
    (total, student) => ({
      came: total.came + student.present + student.late,
      all: total.all + student.present + student.late + student.absent,
    }),
    { came: 0, all: 0 }
  );

const rate = ({ came, all }) => (all ? Math.round((came / all) * 100) : null);

export default function TrainerDashboard() {
  const { data, isLoading, isError, refetch } = useTrainerBootstrap();
  const { data: assignments } = useTrainerAssignments();
  const batches = data?.activeBatches || [];

  const waiting = (Array.isArray(assignments) ? assignments : []).filter(reviewsLeft);
  const [daily, ...rest] = useQueries({
    queries: [
      { queryKey: ["trainerDailyReport", "today"], queryFn: () => getTrainerDailyReport() },
      ...waiting.slice(0, MAX_ROWS).map((task) => ({
        queryKey: ["assignments", "detail", task._id],
        queryFn: () => fetchAssignmentDetail(task._id),
      })),
      ...batches.map((batch) => ({
        queryKey: ["batchAttendanceReport", batch.batchId],
        queryFn: () => getBatchAttendanceReport(batch.batchId),
        staleTime: 5 * 60 * 1000,
      })),
    ],
  });
  const taskCount = Math.min(waiting.length, MAX_ROWS);
  const details = rest.slice(0, taskCount);
  const reports = rest.slice(taskCount);

  if (isLoading) return <Loader message="Loading your dashboard…" />;
  if (isError || !data) {
    return (
      <TrainerStatus
        message="Couldn't load your dashboard. Check your connection and try again."
        onRetry={() => refetch()}
      />
    );
  }

  const stats = data.stats || {};
  const tracker = daily.data?.tracker || [];
  const toReview = countToReview(assignments);

  const reviewRows = details
    .flatMap(({ data: task }) =>
      (task?.submissions || [])
        .filter((item) => item.status === "submitted" || item.status === "late")
        .map((item) => ({ task, item }))
    )
    .sort((a, b) => new Date(a.item.submittedAt) - new Date(b.item.submittedAt));

  const attendance = batches.map((batch, index) => {
    const report = reports[index]?.data;
    return { batch, report, rate: rate(attended(report)) };
  });
  const measured = attendance.filter((entry) => entry.rate != null);
  const overall = rate(
    measured.reduce(
      (total, entry) => {
        const { came, all } = attended(entry.report);
        return { came: total.came + came, all: total.all + all };
      },
      { came: 0, all: 0 }
    )
  );

  const followUps = attendance
    .flatMap(({ batch, report }) =>
      (report?.studentReports || [])
        .filter(
          (student) =>
            student.totalSessions >= MIN_SESSIONS && student.attendancePercentage < LOW_ATTENDANCE
        )
        .map((student) => ({ batch, student }))
    )
    .sort((a, b) => a.student.attendancePercentage - b.student.attendancePercentage)
    .slice(0, MAX_ROWS);

  const week = currentWeek().map((day) => {
    const count = batches.filter((batch) => batchMeetsOn(batch, day)).length;
    return {
      key: day.key,
      weekday: day.weekday,
      day: day.day,
      text: count ? plural(count, "class", "classes") : "No class",
      tone: day.isToday ? "today" : count ? "" : "free",
    };
  });

  const left = tracker.filter((row) => row.status === "upcoming" || row.status === "live").length;
  const intro = [
    left ? `${plural(left, "class", "classes")} left today.` : "No more classes today.",
    toReview ? `${plural(toReview, "task")} ${toReview === 1 ? "waits" : "wait"} for your review.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pz-page">
      <PageHead title={`${greeting()}, ${(data.trainer?.name || "Trainer").split(" ")[0]}`} text={intro}>
        <Link className="pz-btn" to={`${HOME}/courses/new`}>
          <i className="bi bi-plus-lg" aria-hidden="true" />
          Create course
        </Link>
      </PageHead>

      <TrainerLiveClassReminder variant="hero" />

      <KpiStrip
        items={[
          {
            label: "Students",
            icon: "bi-mortarboard",
            value: stats.totalStudents ?? 0,
            note: "In all your batches",
            to: `${HOME}/batches`,
          },
          {
            label: "Active batches",
            icon: "bi-people",
            value: stats.activeBatches ?? 0,
            note: `${stats.completedBatches ?? 0} completed`,
            to: `${HOME}/batches`,
          },
          {
            label: "Attendance",
            icon: "bi-calendar-check",
            value: overall == null ? "–" : `${overall}%`,
            note: overall == null ? "No classes held yet" : "In active batches",
            to: `${HOME}/daily-report`,
          },
          {
            label: "Tasks to review",
            icon: "bi-clipboard-check",
            value: toReview,
            note: toReview ? `In ${plural(waiting.length, "task")}` : "All reviewed",
            to: `${HOME}/tasks`,
            hot: toReview > 0,
          },
        ]}
      />

      <Panel
        size="is-wide"
        title="Today's classes"
        link={{ to: `${HOME}/daily-report`, label: "Daily report" }}
      >
        {tracker.length ? (
          <ul className="pz-list">
            {tracker.map((row) => {
              const status = CLASS_STATUS[row.status] || CLASS_STATUS.upcoming;
              const present = (row.attendance?.present || 0) + (row.attendance?.late || 0);
              return (
                <Row
                  key={row.rowId}
                  icon={status.icon}
                  title={row.batchName}
                  text={
                    row.attendance
                      ? `${formatTimingText(row.scheduledTiming)}, ${present} of ${row.attendance.total} in class`
                      : `${formatTimingText(row.scheduledTiming)}, ${plural(row.studentCount || 0, "student")}`
                  }
                >
                  <Pill tone={status.tone}>{status.label}</Pill>
                  {status.action ? (
                    <Link
                      className="pz-btn is-small"
                      to={`${HOME}/batches/${row.batchId}/classroom`}
                      aria-label={`${status.action} ${row.batchName}`}
                    >
                      {status.action}
                    </Link>
                  ) : null}
                </Row>
              );
            })}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-calendar4"
            title={daily.isLoading ? "Loading classes…" : "No classes today"}
          />
        )}
      </Panel>

      <Panel
        size="is-side"
        title="Waiting for your review"
        link={{ to: `${HOME}/tasks`, label: "All tasks" }}
      >
        {reviewRows.length ? (
          <ul className="pz-list">
            {reviewRows.slice(0, MAX_ROWS).map(({ task, item }) => (
              <Row
                key={item._id}
                icon="bi-clipboard-check"
                title={item.student?.name || "Student"}
                text={task.title}
              >
                <Pill tone={item.status === "late" ? "warn" : "info"}>
                  {item.status === "late" ? "Late" : "Submitted"}
                </Pill>
                <Link
                  className="pz-btn is-small"
                  to={`${HOME}/tasks/${task._id}`}
                  aria-label={`Review ${task.title} by ${item.student?.name || "student"}`}
                >
                  Review
                </Link>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-check2-circle"
            title={toReview ? "Loading submissions…" : "Nothing to review"}
            text={toReview ? "" : "Submitted tasks show up here."}
          />
        )}
      </Panel>

      <Panel
        size="is-wide"
        title="Active batches"
        link={{ to: `${HOME}/batches`, label: "All batches" }}
      >
        {batches.length ? (
          <ul className="pz-list">
            {batches.slice(0, MAX_ROWS).map((batch) => (
              <Row
                key={batch.batchId}
                icon="bi-layers"
                title={batch.batchName}
                text={[
                  plural(batch.studentsCount || 0, "student"),
                  formatScheduleHm(batch.classTiming?.startTime),
                  `${Math.round(batch.completionPercentage || 0)}% taught`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                progress={batch.completionPercentage}
              >
                <Link
                  className="pz-btn is-small"
                  to={`${HOME}/batches/${batch.batchId}`}
                  aria-label={`Open ${batch.batchName}`}
                >
                  Open
                </Link>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-layers"
            title="No active batches"
            text="Batches the admin assigns to you show up here."
          />
        )}
      </Panel>

      <Panel size="is-side" title="Attendance by batch" note="All classes held so far">
        {measured.length ? (
          <div className="pz-meters">
            {[...measured]
              .sort((a, b) => b.rate - a.rate)
              .slice(0, 5)
              .map((entry) => (
                <div key={entry.batch.batchId}>
                  <p>
                    <span>{entry.batch.batchName}</span>
                    <b>{entry.rate}%</b>
                  </p>
                  <Progress value={entry.rate} label={`${entry.batch.batchName} attendance`} />
                </div>
              ))}
          </div>
        ) : (
          <EmptyNote
            icon="bi-calendar-check"
            title={reports.some((report) => report.isLoading) ? "Loading attendance…" : "No attendance yet"}
          />
        )}
      </Panel>

      <Panel size="is-wide" title="This week" note="Classes you teach">
        <WeekStrip days={week} />
      </Panel>

      <Panel size="is-side" title="Students to follow up" note={`Attendance below ${LOW_ATTENDANCE}%`}>
        {followUps.length ? (
          <ul className="pz-list">
            {followUps.map(({ batch, student }) => (
              <Row
                key={`${batch.batchId}-${student.studentId}`}
                icon="bi-exclamation-triangle"
                title={student.studentName}
                text={batch.batchName}
              >
                <Pill tone="bad">{student.attendancePercentage}%</Pill>
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote icon="bi-emoji-smile" title="Everyone is on track" />
        )}
      </Panel>
    </div>
  );
}
