import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  EmptyNote,
  KpiStrip,
  PageHead,
  Panel,
  Pill,
  Progress,
  Row,
} from "../../../components/dashboard/DashboardParts";
import { formatDay, greeting, plural } from "../../../components/dashboard/dates";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import { useAdminDashboard } from "../../../hooks/useAdminStats";
import { useDailyReport } from "../../../hooks/useReports";
import { getStoredUser } from "../../../utils/authStorage";
import { getInitials } from "../../../utils/initials";
import DateRangeFilter from "./DateRangeFilter";
import { formatRangeLabel, getWeekContaining } from "./dateRange";
import "./Overview.css";
import { formatTimingText } from "../../../pagesStudent/utils/formatNextClass";

const CLASS_STATUS = {
  live: { tone: "live", label: "Live now", icon: "bi-camera-video" },
  upcoming: { tone: "info", label: "Upcoming", icon: "bi-clock" },
  completed: { tone: "ok", label: "Completed", icon: "bi-check-circle" },
  missed: { tone: "bad", label: "Missed", icon: "bi-exclamation-circle" },
};

const QUICK_ACTIONS = [
  { to: "/admin/create-course", icon: "bi-book", label: "Create course" },
  { to: "/admin/add-student", icon: "bi-person-plus", label: "Add student" },
  { to: "/admin/add-instructor", icon: "bi-person-video3", label: "Add instructor" },
  { to: "/admin/reports/attendance", icon: "bi-calendar-check", label: "Attendance report" },
  { to: "/admin/sync", icon: "bi-arrow-repeat", label: "Sync from Zen" },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ov-tooltip">
      <b>{label}</b>
      {plural(payload[0].value, "enrollment")}
    </div>
  );
}

function downloadCsv(rows) {
  const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `progz-dashboard-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function Overview() {
  const [range, setRange] = useState(() => getWeekContaining());
  const {
    stats,
    enrollments,
    userDistribution,
    recentCourses,
    recentStudents,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useAdminDashboard(range);
  const { data: daily, isLoading: dailyLoading } = useDailyReport(undefined, {
    refetchInterval: 30000,
  });

  if (isLoading) return <Loader message="Loading your dashboard…" />;
  if (isError) {
    return (
      <ErrorState
        title="Couldn't load the dashboard"
        message="Check your connection and try again."
        onRetry={() => refetch()}
      />
    );
  }

  const rangeLabel = formatRangeLabel(range.startDate, range.endDate);
  const rawName = String(getStoredUser()?.name || "").trim();
  const firstName = !rawName || /^super\s*admin$/i.test(rawName) ? "Admin" : rawName.split(" ")[0];

  const numbers = {
    courses: stats.courses ?? 0,
    instructors: stats.instructors ?? 0,
    students: stats.students ?? 0,
    batches: stats.totalBatches ?? stats.batches ?? 0,
    pending: stats.pendingApprovals ?? stats.pending ?? 0,
  };

  const chart = enrollments.map((point) => ({
    label: point.month || point.label || "",
    value: Number(point.value ?? point.count ?? 0),
  }));
  const enrolledInRange = chart.reduce((sum, point) => sum + point.value, 0);

  const tracker = daily?.tracker || [];
  const live = tracker.filter((row) => row.status === "live").length;
  const users = userDistribution.map((entry) => ({
    name: entry.name || "Other",
    value: Number(entry.value ?? entry.count ?? 0),
  }));
  const totalUsers = users.reduce((sum, entry) => sum + entry.value, 0);

  const intro = [
    tracker.length ? `${plural(tracker.length, "class", "classes")} today, ${live} live now.` : "No classes today.",
    numbers.pending ? `${plural(numbers.pending, "person", "people")} waiting for approval.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const downloadReport = () =>
    downloadCsv([
      ["Metric", "Value"],
      ["Range", rangeLabel],
      ["Courses", numbers.courses],
      ["Instructors joined", numbers.instructors],
      ["Students joined", numbers.students],
      ["Batches", numbers.batches],
      ["Enrollments", enrolledInRange],
      ["Pending Approvals", numbers.pending],
      ["Generated At", new Date().toLocaleString()],
    ]);

  return (
    <div className="pz-page">
      <PageHead title={`${greeting()}, ${firstName}`} text={intro}>
        <DateRangeFilter range={range} onChange={setRange} busy={isFetching} />
        <button type="button" className="pz-btn" onClick={downloadReport}>
          <i className="bi bi-download" aria-hidden="true" />
          Report
        </button>
        <Link className="pz-btn is-primary" to="/admin/enroll">
          <i className="bi bi-person-plus" aria-hidden="true" />
          Enroll students
        </Link>
      </PageHead>

      <KpiStrip
        items={[
          {
            label: "Students",
            icon: "bi-mortarboard",
            value: numbers.students,
            note: "Joined in these dates",
            to: "/admin/students",
          },
          {
            label: "Instructors",
            icon: "bi-person-video3",
            value: numbers.instructors,
            note: "Joined in these dates",
            to: "/admin/instructors",
          },
          {
            label: "Batches",
            icon: "bi-layers",
            value: numbers.batches,
            note: "In these dates",
            to: "/admin/batches",
          },
          {
            label: "Courses",
            icon: "bi-book",
            value: numbers.courses,
            note: "In these dates",
            to: "/admin/courses",
          },
          {
            label: "Approvals",
            icon: "bi-hourglass-split",
            value: numbers.pending,
            note: numbers.pending ? "Waiting for you" : "All done",
            to: "/admin/approve-users",
            hot: numbers.pending > 0,
          },
        ]}
      />

      <Panel
        size="is-wide"
        title="Today's classes"
        note={
          daily?.totals?.sessions
            ? `${daily.totals.rate}% attendance so far`
            : undefined
        }
        link={{ to: "/admin/reports/daily", label: "Daily report" }}
      >
        {tracker.length ? (
          <ul className="pz-list">
            {tracker.slice(0, 6).map((row) => {
              const status = CLASS_STATUS[row.status] || CLASS_STATUS.upcoming;
              const present = (row.attendance?.present || 0) + (row.attendance?.late || 0);
              return (
                <Row
                  key={row.rowId}
                  icon={status.icon}
                  title={row.batchName}
                  text={[
                    formatTimingText(row.scheduledTiming),
                    row.trainerName,
                    row.attendance ? `${present} of ${row.attendance.total} joined` : "",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                >
                  <Pill tone={status.tone}>{status.label}</Pill>
                  {row.status === "live" && row.meetLink ? (
                    <a
                      className="pz-btn is-small is-primary"
                      href={row.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Join Meet
                    </a>
                  ) : row.batchId ? (
                    <Link
                      className="pz-btn is-small"
                      to={`/admin/batches/${row.batchId}`}
                      aria-label={`Open ${row.batchName}`}
                    >
                      Open
                    </Link>
                  ) : null}
                </Row>
              );
            })}
          </ul>
        ) : (
          <EmptyNote
            icon="bi-calendar4"
            title={dailyLoading ? "Loading classes…" : "No classes today"}
          />
        )}
      </Panel>

      <Panel size="is-side" title="New enrollments" note={rangeLabel}>
        {enrolledInRange ? (
          <div className="ov-chart">
            <ResponsiveContainer width="100%" height="100%" minHeight={230}>
              <BarChart data={chart} margin={{ top: 24, right: 4, left: 4, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  interval={chart.length <= 7 ? 0 : "preserveStartEnd"}
                  tick={{ fill: "var(--color-text-secondary)", fontSize: 12 }}
                />
                <Tooltip cursor={{ fill: "var(--color-bg-muted)" }} content={<ChartTooltip />} />
                <Bar
                  dataKey="value"
                  fill="var(--color-primary)"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={54}
                  isAnimationActive={false}
                >
                  {chart.length <= 10 ? (
                    <LabelList
                      dataKey="value"
                      position="top"
                      fill="var(--color-text)"
                      fontSize={14}
                      fontWeight={650}
                    />
                  ) : null}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyNote
            icon="bi-bar-chart"
            title="No new enrollments"
            text="Pick other dates to see earlier ones."
          />
        )}
      </Panel>

      <Panel
        size="is-wide"
        title="Recent students"
        note="With the day they joined"
        link={{ to: "/admin/students", label: "All students" }}
      >
        {recentStudents.length ? (
          <ul className="pz-list">
            {recentStudents.slice(0, 5).map((student, index) => (
              <li className="pz-row" key={student.id || student.email || index}>
                <span className="pz-avatar">{getInitials(student.name)}</span>
                <div className="pz-row-main">
                  <b>{student.name}</b>
                  <small>{student.email}</small>
                </div>
                <small className="ov-date">
                  {student.date ? formatDay(student.date) : ""}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote icon="bi-mortarboard" title="No students joined in these dates" />
        )}
      </Panel>

      <Panel
        size="is-side"
        title="Recent courses"
        link={{ to: "/admin/courses", label: "All courses" }}
      >
        {recentCourses.length ? (
          <ul className="pz-list">
            {recentCourses.slice(0, 5).map((course) => (
              <Row
                key={course.id || course.course}
                icon="bi-book"
                title={course.course || course.courseName || "Untitled course"}
                text={[course.instructor, plural(Number(course.students) || 0, "student")]
                  .filter(Boolean)
                  .join(", ")}
              >
                {course.id ? (
                  <Link
                    className="pz-btn is-small"
                    to={`/admin/course/${course.id}`}
                    aria-label={`Open ${course.course}`}
                  >
                    Open
                  </Link>
                ) : null}
              </Row>
            ))}
          </ul>
        ) : (
          <EmptyNote icon="bi-book" title="No courses added in these dates" />
        )}
      </Panel>

      <Panel size="is-wide" title="Quick actions">
        <nav className="ov-actions" aria-label="Quick actions">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.to} to={action.to}>
              <span className="pz-tile">
                <i className={`bi ${action.icon}`} aria-hidden="true" />
              </span>
              {action.label}
            </Link>
          ))}
        </nav>
      </Panel>

      <Panel size="is-side" title="People in the academy" note={plural(totalUsers, "person", "people")}>
        <div className="pz-meters">
          {users.map((entry) => (
            <div key={entry.name}>
              <p>
                <span>{entry.name}</span>
                <b>{entry.value}</b>
              </p>
              <Progress
                value={totalUsers ? (entry.value / totalUsers) * 100 : 0}
                label={`${entry.name} share`}
              />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
