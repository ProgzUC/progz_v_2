import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./StudentAttendance.css";
import { useStudentAttendance } from "../../../hooks/useStudentAttendance";
import { useStudentDailyReport } from "../../../hooks/useClassSession";
import { useStudentBatches } from "../../../hooks/useStudentCourses";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import { formatScheduleHm } from "../../utils/formatNextClass";

const TZ = "Asia/Kolkata";
const PAGE_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const STATUS_OPTIONS = [
    { value: "", label: "All statuses" },
    { value: "Present", label: "Present" },
    { value: "Late", label: "Late" },
    { value: "Absent", label: "Absent" },
];

const PERIOD_OPTIONS = [
    { value: "", label: "All time" },
    { value: "7", label: "Last 7 days" },
    { value: "30", label: "Last 30 days" },
    { value: "month", label: "This month" },
];

const STATUS_ICONS = {
    Present: "bi-check-circle-fill",
    Late: "bi-clock-fill",
    Absent: "bi-x-circle-fill",
};

function dayKeyIST(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

function todayIST() {
    return dayKeyIST(new Date());
}

function periodStartDay(period) {
    if (!period) return "";
    if (period === "month") return `${todayIST().slice(0, 7)}-01`;
    return dayKeyIST(Date.now() - (Number(period) - 1) * DAY_MS);
}

function formatTime(value) {
    if (!value) return "—";
    return new Date(value).toLocaleTimeString("en-IN", {
        timeZone: TZ,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

function formatTiming(classTiming, fallback) {
    if (!classTiming?.startTime) return fallback || "Scheduled";
    const start = formatScheduleHm(classTiming.startTime);
    return classTiming.endTime ? `${start} – ${formatScheduleHm(classTiming.endTime)}` : start;
}

function useCountUp(target) {
    const [value, setValue] = useState(0);
    const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    useEffect(() => {
        if (reduced) return undefined;

        let frame = 0;
        const start = performance.now();
        const duration = 900;
        const tick = (now) => {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - (1 - progress) ** 3;
            setValue(Math.round(target * eased));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };

        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target, reduced]);

    return reduced ? target : value;
}

function summarize(rows) {
    const present = rows.filter((row) => row.status === "Present").length;
    const late = rows.filter((row) => row.status === "Late").length;
    const absent = rows.filter((row) => row.status === "Absent").length;
    const totalSessions = rows.length;
    const attendancePercentage = totalSessions > 0
        ? Math.round(((present + late) / totalSessions) * 100)
        : 0;
    return { totalSessions, present, late, absent, attendancePercentage };
}

function StatusPill({ status }) {
    const key = String(status || "unknown").toLowerCase();
    return (
        <span className={`sa-status is-${key}`}>
            {STATUS_ICONS[status] ? <i className={`bi ${STATUS_ICONS[status]}`} aria-hidden="true" /> : null}
            {status || "Unknown"}
        </span>
    );
}

export default function StudentAttendance() {
    const { data, isLoading, isError, refetch } = useStudentAttendance();
    const [dailyDate, setDailyDate] = useState(todayIST);
    const { data: daily, isLoading: dailyLoading } = useStudentDailyReport(dailyDate);
    const { data: batchesData } = useStudentBatches();
    const [searchParams, setSearchParams] = useSearchParams();
    const selectedBatchId = searchParams.get("batchId") || "";
    const [statusFilter, setStatusFilter] = useState("");
    const [periodFilter, setPeriodFilter] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const attendanceHistory = useMemo(
        () => data?.attendanceHistory || [],
        [data?.attendanceHistory]
    );
    const batches = useMemo(() => {
        const map = new Map();
        [...(batchesData?.activeBatches || []), ...(batchesData?.completedBatches || [])].forEach((batch) => {
            if (!batch?.batchId) return;
            map.set(String(batch.batchId), {
                name: batch.batchName || "Batch",
                timing: batch.classTiming?.startTime ? formatScheduleHm(batch.classTiming.startTime) : "",
            });
        });
        attendanceHistory.forEach((row) => {
            if (!row.batchId) return;
            const id = String(row.batchId);
            const prev = map.get(id);
            map.set(id, { name: row.batchName || prev?.name || "Batch", timing: prev?.timing || "" });
        });

        const list = Array.from(map, ([id, info]) => ({ id, ...info }))
            // Newest batches first (ObjectIds are time-ordered)
            .sort((a, b) => b.id.localeCompare(a.id));

        const countBy = (keyOf) => list.reduce((acc, b) => acc.set(keyOf(b), (acc.get(keyOf(b)) || 0) + 1), new Map());
        const withTiming = (b) => `${b.name}${b.timing ? ` · ${b.timing}` : ""}`;
        const nameCounts = countBy((b) => b.name);
        const labelCounts = countBy(withTiming);
        const seen = new Map();
        return list.map((b) => {
            if (nameCounts.get(b.name) < 2) return { ...b, label: b.name };
            const label = withTiming(b);
            if (labelCounts.get(label) < 2) return { ...b, label };
            const index = (seen.get(label) || 0) + 1;
            seen.set(label, index);
            return { ...b, label: `${label} (${index})` };
        });
    }, [attendanceHistory, batchesData]);

    const batchHistory = useMemo(
        () => (selectedBatchId
            ? attendanceHistory.filter((row) => String(row.batchId) === String(selectedBatchId))
            : attendanceHistory),
        [attendanceHistory, selectedBatchId]
    );
    // Summary follows the batch filter only, so status/date filters don't skew the rate
    const summary = selectedBatchId ? summarize(batchHistory) : (data?.summary || summarize(batchHistory));
    const { totalSessions, present, late, absent, attendancePercentage } = summary;
    const selectedBatch = batches.find((batch) => batch.id === String(selectedBatchId));

    const visibleHistory = useMemo(() => {
        const query = search.trim().toLowerCase();
        const fromDay = periodStartDay(periodFilter);

        return batchHistory.filter((row) => {
            if (statusFilter && row.status !== statusFilter) return false;
            if (fromDay && dayKeyIST(row.date) < fromDay) return false;
            if (query) {
                const text = `${row.batchName || ""} ${row.trainerName || ""}`.toLowerCase();
                if (!text.includes(query)) return false;
            }
            return true;
        });
    }, [batchHistory, statusFilter, periodFilter, search]);

    const pageCount = Math.max(1, Math.ceil(visibleHistory.length / PAGE_SIZE));
    const currentPage = Math.min(page, pageCount);
    const pageStart = (currentPage - 1) * PAGE_SIZE;
    const pageRows = visibleHistory.slice(pageStart, pageStart + PAGE_SIZE);

    const hasFilters = Boolean(selectedBatchId || statusFilter || periodFilter || search.trim());
    const selectBatch = (id) => {
        setSearchParams(id ? { batchId: id } : {});
        setPage(1);
    };
    const updateFilter = (setter) => (value) => {
        setter(value);
        setPage(1);
    };
    const resetFilters = () => {
        setSearchParams({});
        setStatusFilter("");
        setPeriodFilter("");
        setSearch("");
        setPage(1);
    };

    const dailyRows = useMemo(() => {
        const scheduled = daily?.scheduledBatches || [];
        const entries = daily?.studentDay?.entries || [];
        const byBatch = new Map(scheduled.map((b) => [String(b.batchId), b]));
        const recorded = new Set(entries.map((e) => String(e.batchId)));
        const rows = entries.map((entry) => {
            const batch = byBatch.get(String(entry.batchId));
            return {
                key: String(entry.sessionId),
                name: entry.batchName,
                sort: batch?.classTiming?.startTime || "",
                time: batch ? formatTiming(batch.classTiming, batch.timing) : formatTime(entry.startTime),
                status: entry.status,
            };
        });
        scheduled.forEach((batch) => {
            if (recorded.has(String(batch.batchId))) return;
            rows.push({
                key: String(batch.batchId),
                name: batch.batchName,
                sort: batch.classTiming?.startTime || "",
                time: formatTiming(batch.classTiming, batch.timing),
                status: null,
            });
        });
        return rows.sort((a, b) => a.sort.localeCompare(b.sort));
    }, [daily]);

    const shownPercentage = useCountUp(isLoading ? 0 : attendancePercentage);
    const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [ringReady, setRingReady] = useState(false);

    useEffect(() => {
        if (isLoading || reducedMotion) return undefined;
        const frame = requestAnimationFrame(() => {
            requestAnimationFrame(() => setRingReady(true));
        });
        return () => cancelAnimationFrame(frame);
    }, [attendancePercentage, isLoading, reducedMotion]);

    if (isLoading) {
        return <Loader message="Loading your attendance..." />;
    }

    if (isError) {
        return (
            <div className="pz-frame student-attendance-container">
                <ErrorState
                    title="Attendance could not be loaded"
                    message="Your class history is still safe. Try again to refresh it."
                    onRetry={() => refetch()}
                />
            </div>
        );
    }

    const circumference = 2 * Math.PI * 70;
    const ringAnimated = reducedMotion || ringReady;
    const offset = ringAnimated
        ? circumference - (attendancePercentage / 100) * circumference
        : circumference;

    const stats = [
        { key: "total", label: "Total classes", value: totalSessions, icon: "bi-calendar3" },
        { key: "present", label: "Present", value: present, icon: "bi-check-circle" },
        { key: "late", label: "Late", value: late, icon: "bi-clock" },
        { key: "absent", label: "Absent", value: absent, icon: "bi-x-circle" },
    ];

    const dailyLabel = new Date(`${daily?.dateKey || dailyDate}T00:00:00+05:30`).toLocaleDateString("en-IN", {
        timeZone: TZ,
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    return (
        <div className="pz-frame student-attendance-container">
            <header className="pz-page-head">
                <div>
                    <h1>My attendance</h1>
                    <p>Every class you joined, came late to or missed</p>
                </div>
            </header>

            <section className="sa-summary" aria-label="Attendance summary">
                <div className="sa-card sa-rate">
                    <div className="sa-ring">
                        <svg viewBox="0 0 180 180" aria-hidden="true">
                            <circle className="sa-ring-bg" cx="90" cy="90" r="70" fill="none" strokeWidth="16" />
                            <circle
                                className="sa-ring-fill"
                                cx="90"
                                cy="90"
                                r="70"
                                fill="none"
                                strokeWidth="16"
                                strokeDasharray={circumference}
                                strokeDashoffset={offset}
                                strokeLinecap="round"
                                transform="rotate(-90 90 90)"
                            />
                        </svg>
                        <strong>{shownPercentage}%</strong>
                    </div>
                    <div className="sa-rate-copy">
                        <span className="sa-eyebrow">Attendance rate</span>
                        <h2>{selectedBatch ? selectedBatch.name : "All batches"}</h2>
                        <p>
                            {totalSessions
                                ? `Attended ${present + late} of ${totalSessions} classes`
                                : "No classes recorded yet"}
                        </p>
                    </div>
                </div>

                <div className="sa-stats">
                    {stats.map((stat) => (
                        <article key={stat.key} className={`sa-card sa-stat is-${stat.key}`}>
                            <span className="sa-stat-icon"><i className={`bi ${stat.icon}`} aria-hidden="true" /></span>
                            <div>
                                <span className="sa-stat-label">{stat.label}</span>
                                <strong>{stat.value}</strong>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <div className="sa-body">
                <section className="sa-card sa-history" aria-label="Attendance history">
                    <div className="sa-card-head">
                        <div>
                            <h3>Attendance history</h3>
                            <p>
                                {visibleHistory.length} {visibleHistory.length === 1 ? "record" : "records"}
                                {selectedBatch ? ` · ${selectedBatch.label}` : ""}
                            </p>
                        </div>
                        {hasFilters && (
                            <button type="button" className="sa-reset" onClick={resetFilters}>
                                <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
                                Reset filters
                            </button>
                        )}
                    </div>

                    <div className="sa-filters" role="group" aria-label="Filter attendance history">
                        <label className="sa-search">
                            <i className="bi bi-search" aria-hidden="true" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => updateFilter(setSearch)(e.target.value)}
                                placeholder="Search batch or trainer"
                                aria-label="Search batch or trainer"
                            />
                        </label>
                        {batches.length > 0 && (
                            <AppSelect
                                className="sa-filter sa-filter-batch"
                                value={selectedBatchId}
                                onChange={(e) => selectBatch(e.target.value)}
                                aria-label="Filter by batch"
                                icon="bi-people"
                                searchPlaceholder="Search batches…"
                                placeholder="Selected batch"
                                options={[
                                    { value: "", label: "All batches" },
                                    ...batches.map((batch) => ({ value: batch.id, label: batch.label })),
                                ]}
                            />
                        )}
                        <AppSelect
                            className="sa-filter"
                            value={statusFilter}
                            onChange={(e) => updateFilter(setStatusFilter)(e.target.value)}
                            aria-label="Filter by status"
                            icon="bi-funnel"
                            options={STATUS_OPTIONS}
                        />
                        <AppSelect
                            className="sa-filter"
                            value={periodFilter}
                            onChange={(e) => updateFilter(setPeriodFilter)(e.target.value)}
                            aria-label="Filter by date range"
                            icon="bi-calendar-range"
                            options={PERIOD_OPTIONS}
                        />
                    </div>

                    {visibleHistory.length === 0 ? (
                        <div className="sa-empty">
                            <i className="bi bi-calendar-x" aria-hidden="true" />
                            <strong>{hasFilters ? "No matching records" : "No attendance records yet"}</strong>
                            <p>
                                {hasFilters
                                    ? "Try changing or resetting the filters."
                                    : "Your class attendance will appear here."}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="sa-table-wrap">
                                <table className="sa-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Batch</th>
                                            <th>Trainer</th>
                                            <th>Joined</th>
                                            <th>Duration</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pageRows.map((session, index) => {
                                            const sessionDate = new Date(session.date);
                                            return (
                                                <tr key={session.sessionId || index}>
                                                    <td>
                                                        <div className="sa-date">
                                                            <strong>
                                                                {sessionDate.toLocaleDateString("en-IN", {
                                                                    timeZone: TZ,
                                                                    day: "2-digit",
                                                                    month: "short",
                                                                })}
                                                            </strong>
                                                            <span>
                                                                {sessionDate.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "short" })}
                                                                {" · "}
                                                                {sessionDate.toLocaleDateString("en-IN", { timeZone: TZ, year: "numeric" })}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="sa-batch-cell">{session.batchName}</td>
                                                    <td>{session.trainerName}</td>
                                                    <td className="sa-nowrap">{formatTime(session.joinedAt)}</td>
                                                    <td className="sa-nowrap">{session.duration || "N/A"}</td>
                                                    <td><StatusPill status={session.status} /></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="sa-pagination">
                                <span>
                                    Showing {pageStart + 1}–{pageStart + pageRows.length} of {visibleHistory.length}
                                </span>
                                {pageCount > 1 && (
                                    <div className="sa-pager">
                                        <button
                                            type="button"
                                            onClick={() => setPage(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            aria-label="Previous page"
                                        >
                                            <i className="bi bi-chevron-left" aria-hidden="true" />
                                        </button>
                                        <span>Page {currentPage} of {pageCount}</span>
                                        <button
                                            type="button"
                                            onClick={() => setPage(currentPage + 1)}
                                            disabled={currentPage === pageCount}
                                            aria-label="Next page"
                                        >
                                            <i className="bi bi-chevron-right" aria-hidden="true" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </section>

                <aside className="sa-card sa-daily" aria-label="Daily attendance">
                    <div className="sa-card-head">
                        <div>
                            <h3>Daily report</h3>
                            <p>{dailyLabel}</p>
                        </div>
                    </div>
                    <div className="sa-daily-controls">
                        <input
                            type="date"
                            value={dailyDate}
                            aria-label="Daily report date"
                            onChange={(e) => setDailyDate(e.target.value || todayIST())}
                        />
                        {dailyDate !== todayIST() && (
                            <button type="button" className="sa-reset" onClick={() => setDailyDate(todayIST())}>
                                Today
                            </button>
                        )}
                    </div>
                    {dailyLoading ? (
                        <p className="sa-muted">Loading day summary…</p>
                    ) : (
                        <>
                            <div className="sa-daily-stats" role="list">
                                {[
                                    ["Scheduled", daily?.scheduledBatches?.length ?? 0, "total"],
                                    ["Present", daily?.studentDay?.summary?.present ?? 0, "present"],
                                    ["Late", daily?.studentDay?.summary?.late ?? 0, "late"],
                                    ["Absent", daily?.studentDay?.summary?.absent ?? 0, "absent"],
                                ].map(([label, value, key]) => (
                                    <div key={key} role="listitem" className={`sa-daily-stat is-${key}`}>
                                        <strong>{value}</strong>
                                        <span>{label}</span>
                                    </div>
                                ))}
                            </div>
                            {!daily?.studentDay?.entries?.length && (
                                <p className="sa-muted">No class attendance recorded for this day yet.</p>
                            )}
                            {dailyRows.length > 0 && (
                                <ul className="sa-daily-list">
                                    {dailyRows.map((row) => (
                                        <li key={row.key}>
                                            <div>
                                                <strong>{row.name}</strong>
                                                <span>{row.time}</span>
                                            </div>
                                            {row.status ? (
                                                <StatusPill status={row.status} />
                                            ) : (
                                                <span className="sa-status is-scheduled">Scheduled</span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </aside>
            </div>
        </div>
    );
}
