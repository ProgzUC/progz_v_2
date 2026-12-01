import { useMemo, useState } from "react";
import "./TrainerDailyReport.css";
import { useTrainerDailyReport } from "../../../hooks/useClassSession";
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

export default function TrainerDailyReport() {
  const [date, setDate] = useState(todayIST);
  const { data, isLoading, isError, refetch, isFetching } = useTrainerDailyReport(date);

  const kpis = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Scheduled", value: data.scheduledBatches?.length ?? 0 },
      { label: "Sessions", value: data.totals?.sessions ?? 0 },
      { label: "Attendance", value: `${data.totals?.rate ?? 0}%` },
      {
        label: "Present / Late / Absent",
        value: `${data.totals?.present ?? 0} / ${data.totals?.late ?? 0} / ${data.totals?.absent ?? 0}`,
      },
    ];
  }, [data]);

  return (
    <section className="trainer-daily-page container">
      <header className="tdr-hero">
        <div>
          <p className="tdr-kicker">Reports</p>
          <h1>Daily attendance</h1>
          <p>Your batches for the selected day — schedule and session attendance.</p>
        </div>
        <label className="tdr-date">
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayIST())}
          />
        </label>
      </header>

      {isLoading ? (
        <Loader message="Loading daily report..." />
      ) : isError ? (
        <ErrorState
          title="Daily report could not be loaded"
          message="Try again in a moment."
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {isFetching ? <p className="tdr-fetching">Updating…</p> : null}
          <div className="tdr-kpis" role="list">
            {kpis.map((kpi) => (
              <article key={kpi.label} role="listitem">
                <span>{kpi.label}</span>
                <strong>{kpi.value}</strong>
              </article>
            ))}
          </div>

          <div className="tdr-grid">
            <div className="tdr-card">
              <h2>Scheduled today</h2>
              {!data.scheduledBatches?.length ? (
                <EmptyState title="No classes scheduled" message="Nothing on this weekday." />
              ) : (
                <ul>
                  {data.scheduledBatches.map((batch) => (
                    <li key={String(batch.batchId)}>
                      <strong>{batch.batchName}</strong>
                      <span>{batch.timing || "Timing not set"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="tdr-card">
              <h2>Sessions</h2>
              {!data.sessions?.length ? (
                <EmptyState
                  title="No sessions yet"
                  message="Start or join class to create today's session."
                />
              ) : (
                <div className="tdr-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Batch</th>
                        <th scope="col">Time</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.sessions.map((session) => (
                        <tr key={String(session.sessionId)}>
                          <td>{session.batchName}</td>
                          <td>{formatTime(session.startTime)}</td>
                          <td>
                            {session.attendance.rate}% ({session.attendance.present}P /{" "}
                            {session.attendance.late}L / {session.attendance.absent}A)
                          </td>
                          <td>
                            <span
                              className={`tdr-status ${session.isLive ? "is-live" : "is-ended"}`}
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
  );
}
