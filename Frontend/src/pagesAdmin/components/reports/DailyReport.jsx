import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./DailyReport.css";
import { useDailyReport } from "../../../hooks/useReports";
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

function formatTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "—";
  }
}

function formatDuration(minutes, isLive = false) {
  if (minutes == null || Number.isNaN(Number(minutes))) return "—";
  const m = Math.max(0, Math.round(Number(minutes)));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  const label = h > 0 ? `${h}h ${rem}m` : `${rem}m`;
  return isLive ? `${label} running` : label;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "live", label: "Live" },
  { key: "completed", label: "Completed" },
  { key: "upcoming", label: "Upcoming" },
  { key: "missed", label: "Missed" },
];

const STATUS_META = {
  live: { label: "Live", cls: "is-live", icon: "bi-broadcast" },
  completed: { label: "Completed", cls: "is-completed", icon: "bi-check-circle-fill" },
  upcoming: { label: "Upcoming", cls: "is-upcoming", icon: "bi-clock-fill" },
  missed: { label: "Missed", cls: "is-missed", icon: "bi-x-circle-fill" },
};

export default function DailyReport() {
  const [date, setDate] = useState(todayIST);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);

  const isToday = date === todayIST();

  const { data, isLoading, isError, refetch, isFetching } = useDailyReport(date, {
    refetchInterval: autoRefresh && isToday ? 30000 : false,
  });

  const tracker = useMemo(() => data?.tracker || [], [data?.tracker]);

  const summary = useMemo(() => {
    if (data?.trackerSummary) return data.trackerSummary;
    return {
      total: tracker.length,
      scheduled: data?.scheduledBatches?.length ?? 0,
      live: tracker.filter((r) => r.status === "live").length,
      completed: tracker.filter((r) => r.status === "completed").length,
      upcoming: tracker.filter((r) => r.status === "upcoming").length,
      missed: tracker.filter((r) => r.status === "missed").length,
    };
  }, [data, tracker]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracker.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${row.batchName || ""} ${row.trainerName || ""} ${row.scheduledTiming || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [tracker, statusFilter, search]);

  return (
    <div className="pz-frame admin-daily-page">
      <header className="page-hero">
        <h1 className="page-title">Daily report</h1>
        <div className="hero-sub-row">
          <Link to="/admin/reports" className="back-link">
            ← Reports &amp; analytics
          </Link>
          <div className="hero-meta-pills">
            <span className="meta-pill">
              <i className="bi bi-calendar-check" aria-hidden="true" />
              Attendance: <strong>{data?.totals?.rate ?? 0}%</strong>
            </span>
            <span className="meta-pill">
              <i className="bi bi-person-check" aria-hidden="true" />
              Pending approvals: <strong>{data?.pendingApprovals ?? 0}</strong>
            </span>
          </div>
        </div>
      </header>

      <section className="content-card">
        <div className="card-toolbar">
          <div>
            <h2 className="card-title">
              {data?.weekday || "Day"} · {data?.dateKey || date}
            </h2>
            <p className="card-hint">
              {data?.generatedAt
                ? `Last synced ${formatTime(data.generatedAt)} IST · Daily email digest sent at 19:00 IST.`
                : "Email digest also goes to admins at 19:00 IST."}
            </p>
          </div>

          <div className="toolbar-controls">
            {isToday ? (
              <button
                type="button"
                className={`auto-refresh-btn ${autoRefresh ? "is-on" : ""}`}
                onClick={() => setAutoRefresh((v) => !v)}
                title="Toggle 30-second live auto-refresh"
              >
                <span className="live-dot" />
                Auto-refresh: {autoRefresh ? "ON (30s)" : "OFF"}
              </button>
            ) : null}

            <button
              type="button"
              className="refresh-btn"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <i className={`bi bi-arrow-clockwise ${isFetching ? "spin" : ""}`} aria-hidden="true" />
              {isFetching ? "Refreshing..." : "Refresh"}
            </button>

            <label className="date-field">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value || todayIST());
                  setStatusFilter("all");
                }}
              />
            </label>
          </div>
        </div>

        {isLoading ? (
          <Loader message="Loading daily class tracker..." inline />
        ) : isError ? (
          <ErrorState
            title="Daily report could not be loaded"
            message="Try again in a moment."
            onRetry={() => refetch()}
          />
        ) : (
          <>
            {/* 5 Clickable KPI Summary Cards */}
            <div className="tracker-kpi-grid" role="list">
              <button
                type="button"
                className={`tracker-kpi ${statusFilter === "all" ? "is-active" : ""}`}
                onClick={() => setStatusFilter("all")}
              >
                <span>Scheduled</span>
                <strong>{summary.scheduled}</strong>
              </button>
              <button
                type="button"
                className={`tracker-kpi tone-live ${statusFilter === "live" ? "is-active" : ""}`}
                onClick={() => setStatusFilter("live")}
              >
                <span>
                  <i className="live-dot" /> Live Now
                </span>
                <strong>{summary.live}</strong>
              </button>
              <button
                type="button"
                className={`tracker-kpi tone-completed ${statusFilter === "completed" ? "is-active" : ""}`}
                onClick={() => setStatusFilter("completed")}
              >
                <span>Completed</span>
                <strong>{summary.completed}</strong>
              </button>
              <button
                type="button"
                className={`tracker-kpi tone-upcoming ${statusFilter === "upcoming" ? "is-active" : ""}`}
                onClick={() => setStatusFilter("upcoming")}
              >
                <span>Upcoming</span>
                <strong>{summary.upcoming}</strong>
              </button>
              <button
                type="button"
                className={`tracker-kpi tone-missed ${statusFilter === "missed" ? "is-active" : ""}`}
                onClick={() => setStatusFilter("missed")}
              >
                <span>Missed</span>
                <strong>{summary.missed}</strong>
              </button>
            </div>

            {/* Filter Pills + Search */}
            <div className="tracker-filter-bar">
              <div className="filter-pills" role="tablist" aria-label="Filter classes by status">
                {FILTERS.map((f) => {
                  const count = f.key === "all" ? summary.total : summary[f.key] ?? 0;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === f.key}
                      className={`filter-pill ${statusFilter === f.key ? "active" : ""}`}
                      onClick={() => setStatusFilter(f.key)}
                    >
                      {f.label}
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="tracker-search">
                <i className="bi bi-search" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search batch or trainer..."
                  aria-label="Search classes"
                />
              </div>
            </div>

            {/* Unified Class Tracker Table */}
            {filteredRows.length === 0 ? (
              <EmptyState
                title={
                  tracker.length === 0
                    ? "No classes scheduled or held on this date"
                    : "No classes match this filter"
                }
                message={
                  tracker.length === 0
                    ? "No active batches meet on this day and no extra sessions were recorded."
                    : "Try switching status tabs or clearing your search."
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="tracker-table">
                  <thead>
                    <tr>
                      <th scope="col">Batch</th>
                      <th scope="col">Trainer</th>
                      <th scope="col">Scheduled</th>
                      <th scope="col">Actual Start – End</th>
                      <th scope="col">Duration</th>
                      <th scope="col">Attendance</th>
                      <th scope="col">Status</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => {
                      const meta = STATUS_META[row.status] || STATUS_META.upcoming;
                      const isLive = row.status === "live";
                      const attended = row.attendance
                        ? (row.attendance.present || 0) + (row.attendance.late || 0)
                        : 0;
                      const totalAtt = row.attendance?.total ?? row.studentCount ?? 0;

                      return (
                        <tr key={row.rowId} className={isLive ? "row-is-live" : ""}>
                          <td>
                            <div className="cell-batch">
                              {row.batchId ? (
                                <Link
                                  to={`/admin/batches/${row.batchId}`}
                                  className="batch-link"
                                >
                                  {row.batchName}
                                </Link>
                              ) : (
                                <strong>{row.batchName}</strong>
                              )}
                              <span className="cell-sub">
                                {row.studentCount} student{row.studentCount === 1 ? "" : "s"}
                                {row.isExtraSession ? " · Extra class" : ""}
                              </span>
                            </div>
                          </td>

                          <td>{row.trainerName || "—"}</td>

                          <td>
                            <span className="timing-text">{formatTimingText(row.scheduledTiming) || "—"}</span>
                          </td>

                          <td>
                            {row.startTime ? (
                              <div className="cell-actual">
                                <span>
                                  {formatTime(row.startTime)}
                                  {row.endTime
                                    ? ` – ${formatTime(row.endTime)}`
                                    : " – Live now"}
                                </span>
                                {row.lateMinutes > 0 ? (
                                  <em className="late-tag">
                                    Started {row.lateMinutes}m late
                                  </em>
                                ) : null}
                              </div>
                            ) : row.status === "missed" ? (
                              <span className="muted-tag">Not started</span>
                            ) : row.notStartedInWindow ? (
                              <em className="late-tag">Waiting to start</em>
                            ) : (
                              <span className="muted-tag">—</span>
                            )}
                          </td>

                          <td>{formatDuration(row.durationMinutes, isLive)}</td>

                          <td>
                            {row.attendance ? (
                              <div className="cell-att">
                                <strong>{row.attendance.rate}%</strong>
                                <span>
                                  {attended}/{totalAtt} ({row.attendance.present}P ·{" "}
                                  {row.attendance.late}L · {row.attendance.absent}A)
                                </span>
                              </div>
                            ) : row.status === "missed" ? (
                              <span className="muted-tag">0/{totalAtt} (0%)</span>
                            ) : (
                              <span className="muted-tag">—</span>
                            )}
                          </td>

                          <td>
                            <span className={`status-pill ${meta.cls}`}>
                              {isLive ? (
                                <span className="live-dot" />
                              ) : (
                                <i className={`bi ${meta.icon}`} aria-hidden="true" />
                              )}
                              {meta.label}
                            </span>
                          </td>

                          <td>
                            <div className="row-actions">
                              {isLive && row.meetLink ? (
                                <a
                                  href={row.meetLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="action-btn action-btn--live"
                                >
                                  <i className="bi bi-camera-video-fill" aria-hidden="true" />
                                  Join Meet
                                </a>
                              ) : row.batchId ? (
                                <Link
                                  to={`/admin/batches/${row.batchId}`}
                                  className="action-btn"
                                >
                                  View Batch
                                </Link>
                              ) : (
                                "—"
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
