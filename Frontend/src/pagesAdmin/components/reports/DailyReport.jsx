import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./DailyReport.css";
import { useDailyReport } from "../../../hooks/useReports";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

function todayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "—";
  }
}

export default function DailyReport() {
  const [date, setDate] = useState(todayIST);
  const { data, isLoading, isError, refetch, isFetching } = useDailyReport(date);

  const kpis = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Pending approvals", value: data.pendingApprovals ?? 0 },
      { label: "Classes scheduled", value: data.scheduledBatches?.length ?? 0 },
      { label: "Sessions held", value: data.totals?.sessions ?? 0 },
      { label: "Attendance today", value: `${data.totals?.rate ?? 0}%` },
    ];
  }, [data]);

  return (
    <div className="admin-daily-page">
      <header className="page-hero">
        <h1 className="page-title">Daily report</h1>
        <p className="page-subtitle">
          Today&apos;s schedule, live sessions, and attendance snapshot (IST).
        </p>
        <Link to="/admin/reports" className="back-link">
          ← Reports &amp; analytics
        </Link>
      </header>

      <section className="content-card">
        <div className="card-toolbar">
          <div>
            <h2 className="card-title">
              {data?.weekday || "Day"} · {data?.dateKey || date}
            </h2>
            <p className="card-hint">Email digest also goes to admins at 19:00 IST.</p>
          </div>
          <label className="date-field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || todayIST())}
            />
          </label>
        </div>

        {isLoading ? (
          <Loader message="Loading daily report..." inline />
        ) : isError ? (
          <ErrorState
            title="Daily report could not be loaded"
            message="Try again in a moment."
            onRetry={() => refetch()}
          />
        ) : (
          <>
            {isFetching ? <p className="fetching-note">Updating…</p> : null}
            <div className="kpi-row" role="list">
              {kpis.map((kpi) => (
                <article key={kpi.label} className="kpi" role="listitem">
                  <span>{kpi.label}</span>
                  <strong>{kpi.value}</strong>
                </article>
              ))}
            </div>

            <div className="split">
              <div>
                <h3>Scheduled classes</h3>
                {!data?.scheduledBatches?.length ? (
                  <EmptyState
                    title="No classes scheduled"
                    message="No active batches meet on this day."
                  />
                ) : (
                  <ul className="list">
                    {data.scheduledBatches.map((batch) => (
                      <li key={String(batch.batchId)}>
                        <strong>{batch.batchName}</strong>
                        <span>{batch.timing || "Timing not set"}</span>
                        <span>{batch.studentCount} students</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3>Sessions</h3>
                {!data?.sessions?.length ? (
                  <EmptyState
                    title="No sessions yet"
                    message="Sessions appear after a class is started or auto-started."
                  />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Batch</th>
                          <th scope="col">Trainer</th>
                          <th scope="col">Time</th>
                          <th scope="col">Attendance</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.sessions.map((session) => (
                          <tr key={String(session.sessionId)}>
                            <td>{session.batchName}</td>
                            <td>{session.trainerName}</td>
                            <td>
                              {formatTime(session.startTime)}
                              {session.endTime ? ` – ${formatTime(session.endTime)}` : ""}
                            </td>
                            <td>
                              {session.attendance.rate}% ({session.attendance.present}P /{" "}
                              {session.attendance.late}L / {session.attendance.absent}A)
                            </td>
                            <td>
                              <span
                                className={`status-pill ${session.isLive ? "is-live" : "is-ended"}`}
                              >
                                {session.isLive ? "Live" : "Ended"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
