import React, { useState } from "react";
import RecordingPlayer from "../../../components/common/RecordingPlayer/RecordingPlayer";

const TZ = "Asia/Kolkata";

function formatTime(value) {
    if (!value) return "";
    return new Date(value).toLocaleTimeString("en-IN", {
        timeZone: TZ,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

function todayKey() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function yesterdayKey() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date(Date.now() - 24 * 60 * 60 * 1000));
}

export default function ClassDays({ days = [], canDownload = false, isLoading = false }) {
    const yesterday = yesterdayKey();
    const preferredDays = [
        ...days.filter((day) => day.date === yesterday),
        ...days.filter((day) => day.date !== yesterday),
    ];
    let firstRecording = null;
    for (const day of preferredDays) {
        const session = (day.sessions || []).find((item) => item.recording);
        if (session) {
            firstRecording = { day, session };
            break;
        }
    }

    const [activeSessionId, setActiveSessionId] = useState(null);
    let selected = firstRecording;
    if (activeSessionId) {
        for (const day of days) {
            const session = (day.sessions || []).find(
                (item) => String(item.sessionId) === String(activeSessionId)
            );
            if (session) {
                selected = { day, session };
                break;
            }
        }
    }

    if (isLoading) {
        return (
            <div className="mc-days-panel">
                <p className="mc-days-empty">Loading class days and recordings...</p>
            </div>
        );
    }

    if (!days.length) {
        return (
            <div className="mc-days-panel">
                <p className="mc-days-empty">
                    Class days will appear here after your batch sessions are held.
                </p>
            </div>
        );
    }

    const today = todayKey();

    return (
        <div className="mc-days-layout">
            <div className="mc-days-list">
                {days.map((day) => (
                    <section key={day.date} className="mc-day-card">
                        <header className="mc-day-head">
                            <div>
                                <h3>{day.label}</h3>
                                <p>
                                    {(day.sessions || []).length}{" "}
                                    {(day.sessions || []).length === 1 ? "class" : "classes"}
                                    {day.recordingCount
                                        ? ` · ${day.recordingCount} recording${day.recordingCount === 1 ? "" : "s"}`
                                        : ""}
                                </p>
                            </div>
                            {day.date === today ? (
                                <span className="mc-day-chip">Today</span>
                            ) : day.date === yesterday ? (
                                <span className="mc-day-chip mc-day-chip--soft">Yesterday</span>
                            ) : null}
                        </header>

                        <div className="mc-day-sessions">
                            {(day.sessions || []).map((session) => {
                                const isActive =
                                    String(selected?.session?.sessionId) === String(session.sessionId);
                                return (
                                    <button
                                        type="button"
                                        key={session.sessionId}
                                        className={`mc-session-row ${isActive ? "is-active" : ""}`}
                                        onClick={() => setActiveSessionId(session.sessionId)}
                                    >
                                        <span className="mc-session-icon" aria-hidden="true">
                                            <i className={`bi ${session.recording ? "bi-play-circle-fill" : "bi-camera-video"}`}></i>
                                        </span>
                                        <span className="mc-session-copy">
                                            <strong>{session.topicTitle || "Class session"}</strong>
                                            <span>
                                                {session.batchName}
                                                {session.startTime ? ` · ${formatTime(session.startTime)}` : ""}
                                                {session.durationMinutes
                                                    ? ` · ${session.durationMinutes} min`
                                                    : ""}
                                            </span>
                                        </span>
                                        <span className={`mc-session-status ${session.recording ? "has-rec" : ""}`}>
                                            {session.recording ? "Watch" : "No recording"}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                ))}
            </div>

            <aside className="mc-days-player">
                {selected?.session?.recording ? (
                    <>
                        <p className="mc-player-kicker">{selected.day.label}</p>
                        <h3>{selected.session.topicTitle || "Class recording"}</h3>
                        <p className="mc-player-sub">
                            {selected.session.batchName}
                            {selected.session.startTime ? ` · ${formatTime(selected.session.startTime)} IST` : ""}
                        </p>
                        <RecordingPlayer
                            video={selected.session.recording.previewUrl || selected.session.recording.url}
                            title={selected.session.recording.title || selected.session.topicTitle}
                            canDownload={canDownload}
                        />
                    </>
                ) : selected?.session ? (
                    <div className="mc-player-empty">
                        <i className="bi bi-camera-video" aria-hidden="true"></i>
                        <h3>{selected.session.topicTitle || "Class session"}</h3>
                        <p>No recording was saved for this class yet.</p>
                    </div>
                ) : (
                    <div className="mc-player-empty">
                        <i className="bi bi-collection-play" aria-hidden="true"></i>
                        <h3>Select a class recording</h3>
                        <p>Open a day on the left to watch the Drive recording inside Progz.</p>
                    </div>
                )}
            </aside>
        </div>
    );
}
