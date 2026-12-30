import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./TrainerDailyReport.css";
import { useTrainerDailyReport } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";
import { formatTimingText } from "../../../pagesStudent/utils/formatNextClass";

function todayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatWeekday(dateKey) {
  if (!dateKey) return "";
  try {
    const d = new Date(`${dateKey}T12:00:00+05:30`);
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(d);
  } catch {
    return dateKey;
  }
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
  const navigate = useNavigate();
  const [date, setDate] = useState(todayIST);
  const { data, isLoading, isError, refetch, isFetching } = useTrainerDailyReport(date);

  const openClassroom = (batchId) => {
    if (!batchId) return;
    navigate(`/trainer-dashboard/batches/${batchId}/classroom`);
  };

  const weekdayLabel = useMemo(
    () => formatWeekday(data?.dateKey || date),
    [data?.dateKey, date]
  );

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
    <section className="pz-frame trainer-daily-page">
      <header className="pz-page-head">
        <div>
          <h1>Daily report</h1>
          <p>
            {weekdayLabel
              ? `Classes and attendance on ${weekdayLabel}`
              : "Classes and attendance on the day you pick"}
          </p>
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
                <ul className="tdr-scheduled-list">
                  {data.scheduledBatches.map((batch) => (
                    <li key={String(batch.batchId)}>
                      <div className="tdr-scheduled-copy">
                        <strong>{batch.batchName}</strong>
                        <span>{formatTimingText(batch.timing) || "Time not set"}</span>
                      </div>
                      <button
                        type="button"
                        className="tdr-join-btn"
                        onClick={() => openClassroom(batch.batchId)}
                      >
                        Join class
                      </button>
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
                  message="Join class from Scheduled today to open classroom with topics."
                />
              ) : (
                <div className="tdr-table-wrap">
                  <table className="pz-table">
                    <thead>
                      <tr>
                        <th scope="col">Batch</th>
                        <th scope="col">Time</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">Status</th>
                        <th scope="col">Class</th>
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
                          <td>
                            {session.batchId ? (
                              <button
                                type="button"
                                className="tdr-join-btn tdr-join-btn--sm"
                                onClick={() => openClassroom(session.batchId)}
                              >
                                {session.isLive ? "Open classroom" : "Topics"}
                              </button>
                            ) : (
                              <span className="tdr-muted">—</span>
                            )}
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
