import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { meet } from "@googleworkspace/meet-addons/meet.addons";
import {
  fetchMeetAddonContext,
  fetchBatchDetails,
  updateTopicProgress,
} from "../api/trainerApi";
import { fetchTrainerBatches } from "../api/batchApi";
import { getClassSessions } from "../api/classSessionApi";
import { login as loginApi } from "../api/authApi";
import { getAuthData } from "../utils/authStorage";
import { showError, showSuccess } from "../utils/toast";
import { formatTopicLabel } from "../utils/curriculumLabel";
import "./MeetAddon.css";

function normalizeRole(role) {
  const value = String(role || "").trim().toLowerCase();
  return value === "instructor" ? "trainer" : value;
}

// Must match GCP project number or Meet stays on "Loading…" forever
const CLOUD_PROJECT_NUMBER = String(
  import.meta.env.VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER || "4751568202"
).trim();

function topicStatusOf(progress) {
  if (!progress) return "pending";
  if (progress.topicStatus === "completed" || progress.topicStatus === "incomplete") {
    return progress.topicStatus;
  }
  return "pending";
}

function attendanceStudentName(row) {
  const student = row?.student;
  if (student && typeof student === "object") {
    return student.name || student.email || "Student";
  }
  return "Student";
}

function extractMeetingCodeFromSdk(info) {
  if (!info || typeof info !== "object") return "";
  if (info.meetingCode) return String(info.meetingCode).trim().toLowerCase();
  const uri = info.meetingUri || info.meetingId || "";
  const raw = typeof uri === "string" ? uri : String(uri || "");
  const m = raw.match(/meet\.google\.com\/([a-z0-9-]+)/i);
  if (m) return m[1].toLowerCase();
  if (/^[a-z0-9-]+$/i.test(raw.trim())) return raw.trim().toLowerCase();
  return "";
}

/**
 * Google Meet side-panel add-on: Topics + Attendance inside Meet.
 * Install via Google Cloud Meet HTTP deployment (see meet-addon/SETUP.md).
 */
export default function MeetAddonSidePanel() {
  const [searchParams] = useSearchParams();
  const batchIdParam = searchParams.get("batchId") || "";
  const meetingCodeParam = searchParams.get("meetingCode") || "";

  const initialAuth = getAuthData();
  const [user, setUser] = useState(initialAuth.user);
  const isAuthenticated = Boolean(user);
  const [tab, setTab] = useState("topics");
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState("");
  const [meetingCode, setMeetingCode] = useState(meetingCodeParam);
  const [context, setContext] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [commentDraft, setCommentDraft] = useState({});
  const [savingTopic, setSavingTopic] = useState(null);
  // undefined = not initialized yet; null = user collapsed all modules
  const [openModule, setOpenModule] = useState(undefined);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!CLOUD_PROJECT_NUMBER) {
        setSdkError("Set VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER to enable Meet SDK.");
        return;
      }
      try {
        const sessionClient = await meet.addon.createAddonSession({
          cloudProjectNumber: CLOUD_PROJECT_NUMBER,
        });
        const sidePanel = await sessionClient.createSidePanelClient();
        let code = meetingCodeParam;
        try {
          const info = await sidePanel.getMeetingInfo();
          code = extractMeetingCodeFromSdk(info) || code;
        } catch {
          /* outside Meet or SDK version without meeting info */
        }
        if (!cancelled) {
          if (code) setMeetingCode(code);
          setSdkReady(true);
        }
        void sidePanel;
      } catch (err) {
        if (!cancelled) {
          // Expected outside Meet (local preview) — still allow ?batchId=
          setSdkError(err?.message || "Meet SDK not available (open from Meet Activities).");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meetingCodeParam]);

  const loadContextViaExistingApis = useCallback(
    async (code, batchHint) => {
      let batchId = batchHint || "";
      if (!batchId && code) {
        const summary = await fetchTrainerBatches();
        const pools = [
          ...(summary.activeBatches || []),
          ...(summary.upcomingClasses || []),
        ];
        const hit = pools.find((b) => {
          const link = String(b.meetLink || "").toLowerCase();
          const id = String(b.batchId || b._id || "");
          return link.includes(code) || id === batchHint;
        });
        batchId = String(hit?.batchId || hit?._id || "");
      }
      if (!batchId && !code) {
        const summary = await fetchTrainerBatches();
        const live =
          (summary.upcomingClasses || []).find((c) => c.isLiveSession) ||
          (summary.activeBatches || []).find((b) => b.isLiveSession) ||
          (summary.activeBatches || [])[0];
        batchId = String(live?.batchId || live?._id || "");
      }
      if (!batchId) {
        throw new Error(
          "No batch found for this Meet. Open class from Progz classroom first, or check Meet link on the batch."
        );
      }

      const details = await fetchBatchDetails(batchId);
      let liveSession = null;
      try {
        const sessionsPayload = await getClassSessions(batchId, {});
        const rows = sessionsPayload?.sessions || [];
        liveSession = rows.find((s) => !s.endTime) || null;
      } catch {
        /* optional */
      }
      return { ...details, batchId: details.batchId || batchId, session: liveSession };
    },
    []
  );

  const loadContext = useCallback(async () => {
    if (!isAuthenticated) {
      setError("Sign in to Progz as a trainer in this panel first.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      let data = null;
      try {
        if (batchIdParam || meetingCode) {
          data = await fetchMeetAddonContext({
            ...(batchIdParam ? { batchId: batchIdParam } : {}),
            ...(meetingCode ? { meetingCode } : {}),
          });
        }
      } catch (err) {
        // Live API may not have /meet-addon/context yet — fall back below
        if (err.response?.status !== 404) throw err;
      }

      if (!data) {
        data = await loadContextViaExistingApis(meetingCode, batchIdParam);
      }

      setContext(data);
      setSession(data.session || null);
      setTab("topics");

      if (data.batchId) {
        try {
          const sessionsPayload = await getClassSessions(data.batchId, {});
          const rows = sessionsPayload?.sessions || [];
          const live = rows.find((s) => !s.endTime) || data.session || null;
          if (live) setSession(live);
        } catch {
          /* optional refresh */
        }
      }
    } catch (err) {
      const apiMsg = err.response?.data?.message || err.response?.data?.msg;
      setError(apiMsg || err.message || "Could not load class data");
      setContext(null);
    } finally {
      setLoading(false);
    }
  }, [batchIdParam, meetingCode, isAuthenticated, loadContextViaExistingApis]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const assignedModules = context?.trainerAssignment?.assignedModules || [];
  const primaryCourseId = context?.primaryCourseId;

  const topics = useMemo(() => {
    const curricula = context?.curricula || [];
    const items = [];
    curricula.forEach((course) => {
      const isPrimary = String(course.courseId) === String(primaryCourseId);
      (course.modules || []).forEach((mod, modIdx) => {
        if (isPrimary && assignedModules.length > 0 && !assignedModules.includes(modIdx)) {
          return;
        }
        (mod.sections || []).forEach((section, sectionIdx) => {
          const progress = (context.sectionProgress || []).find((p) => {
            const sameCourse =
              !p.courseId || String(p.courseId) === String(course.courseId);
            return (
              sameCourse &&
              Number(p.moduleIndex) === modIdx &&
              Number(p.sectionIndex) === sectionIdx
            );
          });
          items.push({
            uniqueId: `${course.courseId}-${modIdx}-${sectionIdx}`,
            courseId: course.courseId,
            moduleIndex: modIdx,
            sectionIndex: sectionIdx,
            moduleTitle: mod.moduleTitle || mod.title || `Module ${modIdx + 1}`,
            title: formatTopicLabel(
              section.sectionName || section.sectionTitle || section.title || `Topic ${sectionIdx + 1}`,
              modIdx,
              sectionIdx
            ),
            status: topicStatusOf(progress),
            comment: progress?.topicComment || "",
          });
        });
      });
    });
    return items;
  }, [context, assignedModules, primaryCourseId]);

  const topicsByModule = useMemo(() => {
    const groups = [];
    const indexByModule = new Map();
    topics.forEach((item) => {
      const key = `${item.courseId}:${item.moduleIndex}`;
      if (!indexByModule.has(key)) {
        indexByModule.set(key, groups.length);
        groups.push({ key, moduleTitle: item.moduleTitle, topics: [] });
      }
      groups[indexByModule.get(key)].topics.push(item);
    });
    return groups;
  }, [topics]);

  useEffect(() => {
    // Only auto-open first module once — do not reopen after user minimizes
    if (openModule !== undefined || !topicsByModule.length) return;
    setOpenModule(topicsByModule[0].key);
  }, [topicsByModule, openModule]);

  const counts = useMemo(() => {
    const completed = topics.filter((t) => t.status === "completed").length;
    const incomplete = topics.filter((t) => t.status === "incomplete").length;
    return {
      completed,
      incomplete,
      pending: topics.length - completed - incomplete,
      total: topics.length,
    };
  }, [topics]);

  const attendanceRows = useMemo(() => {
    const rows = Array.isArray(session?.attendance) ? session.attendance.slice() : [];
    return rows.map((row) => ({
      id: row.student?._id || row.student || Math.random(),
      name: attendanceStudentName(row),
      status: row.status || "Absent",
      joinedAt: row.joinedAt || null,
    }));
  }, [session]);

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let late = 0;
    attendanceRows.forEach((r) => {
      if (r.status === "Present") present += 1;
      else if (r.status === "Late") late += 1;
    });
    return { present, late, total: attendanceRows.length };
  }, [attendanceRows]);

  const handleInlineLogin = async (e) => {
    e.preventDefault();
    if (loginBusy) return;
    setLoginBusy(true);
    setLoginError("");
    try {
      const result = await loginApi(
        { email: loginEmail, password: loginPassword },
        true
      );
      const nextUser = result?.user || null;
      const role = normalizeRole(nextUser?.role);
      if (role !== "trainer") {
        setLoginError("Trainer account only for Topics in Meet.");
        return;
      }
      setUser(nextUser);
      setTab("topics");
      showSuccess("Signed in — loading topics");
    } catch (err) {
      setLoginError(err.response?.data?.message || err.message || "Login failed");
    } finally {
      setLoginBusy(false);
    }
  };

  const markTopic = async (topic, status) => {
    if (!context?.batchId || savingTopic) return;
    let topicComment = "";
    if (status === "incomplete") {
      topicComment = (commentDraft[topic.uniqueId] || topic.comment || "").trim();
      if (!topicComment) {
        showError("Add a comment before marking incomplete");
        return;
      }
    }
    setSavingTopic(topic.uniqueId);
    try {
      await updateTopicProgress({
        batchId: context.batchId,
        courseId: topic.courseId,
        moduleIndex: topic.moduleIndex,
        sectionIndex: topic.sectionIndex,
        topicStatus: status,
        topicComment,
      });
      showSuccess(status === "completed" ? "Topic completed" : "Saved as incomplete");
      await loadContext();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Could not update topic");
    } finally {
      setSavingTopic(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="ma-root">
        <header className="ma-head">
          <strong>Progz</strong>
          <span>Sign in to open Topics</span>
        </header>
        <p className="ma-msg">
          Login here inside Meet — Topics and Attendance open in this panel.
        </p>
        <form className="ma-login" onSubmit={handleInlineLogin}>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
            />
          </label>
          {loginError ? <p className="ma-login-error">{loginError}</p> : null}
          <button type="submit" className="ma-btn" disabled={loginBusy}>
            {loginBusy ? "Signing in…" : "Sign in & open Topics"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="ma-root">
      <header className="ma-head">
        <div>
          <strong>Progz</strong>
          <span>{context?.batchName || "Classroom tools"}</span>
        </div>
        <em>{user?.name || "Trainer"}</em>
      </header>

      {session?.currentTopic?.topicTitle ? (
        <p className="ma-banner ma-banner--topic">
          Teaching now:{" "}
          <strong>
            {formatTopicLabel(
              session.currentTopic.topicTitle,
              session.currentTopic.moduleIndex ?? 0,
              session.currentTopic.sectionIndex ?? 0
            )}
          </strong>
          {session.currentTopic.moduleTitle
            ? ` · ${session.currentTopic.moduleTitle}`
            : ""}
        </p>
      ) : null}

      {sdkError && !/meet_sdk/i.test(sdkError) ? (
        <p className="ma-banner">{sdkError}</p>
      ) : null}
      {!sdkReady && !sdkError && CLOUD_PROJECT_NUMBER ? (
        <p className="ma-banner">Connecting to Meet…</p>
      ) : null}
      {!CLOUD_PROJECT_NUMBER ? (
        <p className="ma-banner">
          Add VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER, deploy HTTPS, then register Meet add-on in GCP.
        </p>
      ) : null}

      <nav className="ma-tabs" aria-label="Meet add-on tabs">
        <button
          type="button"
          className={tab === "topics" ? "is-active" : ""}
          onClick={() => setTab("topics")}
        >
          Topics {counts.total ? `(${counts.completed}/${counts.total})` : ""}
        </button>
        <button
          type="button"
          className={tab === "attendance" ? "is-active" : ""}
          onClick={() => setTab("attendance")}
        >
          Attend{" "}
          {attendanceSummary.total
            ? `(${attendanceSummary.present + attendanceSummary.late}/${attendanceSummary.total})`
            : ""}
        </button>
      </nav>

      {loading ? <p className="ma-msg">Loading…</p> : null}
      {error && !loading ? (
        <div className="ma-msg">
          <p>{error}</p>
          <button type="button" className="ma-btn" onClick={loadContext}>
            Retry
          </button>
        </div>
      ) : null}

      {!loading && !error && tab === "topics" ? (
        <div className="ma-body">
          <p className="ma-meta">
            {counts.completed} done · {counts.incomplete} continue · {counts.pending} pending
          </p>
          {topicsByModule.map((group) => {
            const open = openModule === group.key;
            return (
              <section key={group.key} className="ma-module">
                <button
                  type="button"
                  className="ma-module-toggle"
                  onClick={() => setOpenModule(open ? null : group.key)}
                >
                  {group.moduleTitle}
                  <span>{open ? "−" : "+"}</span>
                </button>
                {open ? (
                  <ul className="ma-topic-list">
                    {group.topics.map((topic) => (
                      <li key={topic.uniqueId} className={`ma-topic status-${topic.status}`}>
                        <div className="ma-topic-title">{topic.title}</div>
                        <div className="ma-topic-status">{topic.status}</div>
                        <textarea
                          className="ma-comment"
                          placeholder="What is left for next class?"
                          value={commentDraft[topic.uniqueId] ?? topic.comment ?? ""}
                          onChange={(e) =>
                            setCommentDraft((prev) => ({
                              ...prev,
                              [topic.uniqueId]: e.target.value,
                            }))
                          }
                          rows={2}
                        />
                        <div className="ma-topic-actions">
                          <button
                            type="button"
                            className="ma-btn ma-btn-ok"
                            disabled={savingTopic === topic.uniqueId}
                            onClick={() => markTopic(topic, "completed")}
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            className="ma-btn ma-btn-warn"
                            disabled={savingTopic === topic.uniqueId}
                            onClick={() => markTopic(topic, "incomplete")}
                          >
                            Incomplete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
          {!topics.length ? <p className="ma-msg">No topics assigned for this batch.</p> : null}
        </div>
      ) : null}

      {!loading && !error && tab === "attendance" ? (
        <div className="ma-body">
          <p className="ma-meta">
            {session && !session.endTime ? "Live session" : "No live session yet"} ·{" "}
            {attendanceSummary.present + attendanceSummary.late}/{attendanceSummary.total || 0}{" "}
            joined
          </p>
          {!attendanceRows.length ? (
            <p className="ma-msg">Attendance appears after class session starts in Progz.</p>
          ) : (
            <ul className="ma-attend-list">
              {attendanceRows.map((row) => (
                <li key={String(row.id)} className={`status-${String(row.status).toLowerCase()}`}>
                  <span>{row.name}</span>
                  <em>{row.status}</em>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="ma-btn" onClick={loadContext}>
            Refresh
          </button>
        </div>
      ) : null}
    </div>
  );
}
