import { getGoogleDriveFileId, normalizeVideoUrlForStorage, toGoogleDrivePreviewUrl } from "./videoUrl.js";

const TZ = "Asia/Kolkata";

export function istDayKey(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatIstDayLabel(dayKey) {
  if (!dayKey) return "";
  const date = new Date(`${dayKey}T00:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return dayKey;
  return date.toLocaleDateString("en-IN", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function sessionDurationMinutes(session) {
  if (!session?.startTime || !session?.endTime) return null;
  const start = new Date(session.startTime).getTime();
  const end = new Date(session.endTime).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.max(1, Math.round((end - start) / 60000));
}

export function sessionTopics(session) {
  const topics = [];
  const seen = new Set();
  const push = (topic) => {
    const title = String(topic?.topicTitle || "").trim();
    if (!title || seen.has(title)) return;
    seen.add(title);
    topics.push({
      courseId: topic.courseId || null,
      courseName: topic.courseName || "",
      moduleIndex: topic.moduleIndex ?? null,
      sectionIndex: topic.sectionIndex ?? null,
      moduleTitle: topic.moduleTitle || "",
      topicTitle: title,
    });
  };
  (session?.topicsCovered || []).forEach(push);
  if (session?.currentTopic) push(session.currentTopic);
  if (session?.meetRecordingTopic?.topicTitle) {
    push({
      ...session.meetRecordingTopic,
      topicTitle: session.meetRecordingTopic.topicTitle,
    });
  }
  return topics;
}

export function recordingTopicCandidates(session) {
  const topics = [];
  const seen = new Set();
  const push = (topic) => {
    if (!topic) return;
    const title = String(topic.topicTitle || "").trim();
    const hasIndex = topic.moduleIndex != null && topic.sectionIndex != null;
    if (!title && !hasIndex) return;
    const key = `${topic.courseId || ""}|${topic.moduleIndex ?? ""}|${topic.sectionIndex ?? ""}|${title}`;
    if (seen.has(key)) return;
    seen.add(key);
    topics.push(topic);
  };

  push(session?.meetRecordingTopic);
  push(session?.currentTopic);
  [...(session?.topicsCovered || [])].reverse().forEach(push);
  return topics;
}

function videoIdentity(url) {
  return getGoogleDriveFileId(url) || String(url || "").trim();
}

function normalizeTopicTitle(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/^\d+(\.\d+)+\s*/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function uniqueVideos(list = []) {
  const seen = new Set();
  const videos = [];
  for (const item of list) {
    const url = typeof item === "string" ? item : item?.url || item?.previewUrl;
    const key = videoIdentity(url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    videos.push(url);
  }
  return videos;
}

function topicMatchesCourse(topic, courseId) {
  if (!topic?.courseId || !courseId) return true;
  return String(topic.courseId) === String(courseId);
}

function findTopicIndex(modules, topic, courseId) {
  if (!topic || !topicMatchesCourse(topic, courseId)) return null;
  const moduleIndex = Number(topic.moduleIndex);
  const sectionIndex = Number(topic.sectionIndex);
  if (
    Number.isInteger(moduleIndex) &&
    Number.isInteger(sectionIndex) &&
    modules[moduleIndex]?.sections?.[sectionIndex]
  ) {
    return { moduleIndex, sectionIndex };
  }

  const wanted = normalizeTopicTitle(topic.topicTitle);
  if (!wanted) return null;

  for (let mIdx = 0; mIdx < modules.length; mIdx += 1) {
    const sections = modules[mIdx].sections || [];
    for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
      const name = normalizeTopicTitle(sections[sIdx].sectionName || sections[sIdx].title);
      if (!name) continue;
      if (name === wanted || name.includes(wanted) || wanted.includes(name)) {
        return { moduleIndex: mIdx, sectionIndex: sIdx };
      }
    }
  }
  return null;
}

export function mergeRecordingsOntoCurriculum(modules = [], sessions = [], courseId) {
  const nextModules = modules.map((module) => ({
    ...module,
    videos: uniqueVideos(module.videos || module.videoReferences || []),
    videoReferences: uniqueVideos(module.videos || module.videoReferences || []),
    sections: (module.sections || []).map((section) => {
      const videos = uniqueVideos(section.videos || section.videoReferences || []);
      return {
        ...section,
        videos,
        videoReferences: videos,
      };
    }),
  }));

  const leftovers = [];

  for (const session of sessions) {
    const recording = recordingFromSession(session);
    if (!recording?.url) continue;

    const topics = recordingTopicCandidates(session);

    let placed = false;
    for (const topic of topics) {
      const match = findTopicIndex(nextModules, topic, courseId);
      if (!match) continue;
      const section = nextModules[match.moduleIndex].sections[match.sectionIndex];
      section.videos = uniqueVideos([...(section.videos || []), recording.url]);
      section.videoReferences = section.videos;
      placed = true;
      break;
    }

    if (!placed) leftovers.push(recording.url);
  }

  const topicUsedKeys = new Set(
    nextModules.flatMap((module) =>
      (module.sections || []).flatMap((section) =>
        (section.videos || []).map((url) => videoIdentity(url)).filter(Boolean)
      )
    )
  );

  const unmatchedRecordings = uniqueVideos([
    ...leftovers,
    ...nextModules.flatMap((module) => module.videos || module.videoReferences || []),
  ]).filter((url) => {
    const key = videoIdentity(url);
    return key && !topicUsedKeys.has(key);
  });

  for (const module of nextModules) {
    module.videos = [];
    module.videoReferences = [];
  }

  return { modules: nextModules, unmatchedRecordings };
}

export function recordingFromSession(session) {
  const fileId =
    session?.meetRecordingDriveFileId || getGoogleDriveFileId(session?.meetRecordingUrl);
  const rawUrl =
    session?.meetRecordingUrl ||
    (fileId ? `https://drive.google.com/file/d/${fileId}/view` : null);
  if (!rawUrl && !fileId) return null;

  const previewUrl =
    (fileId ? `https://drive.google.com/file/d/${fileId}/preview` : null) ||
    toGoogleDrivePreviewUrl(rawUrl) ||
    normalizeVideoUrlForStorage(rawUrl);

  const topics = sessionTopics(session);
  return {
    fileId: fileId || null,
    url: rawUrl,
    previewUrl,
    title: topics[0]?.topicTitle || "Class recording",
    state: session?.meetRecordingState || null,
  };
}

export function isMeaningfulSession(session) {
  if (recordingFromSession(session)) return true;
  if (sessionTopics(session).length) return true;
  const minutes = sessionDurationMinutes(session);
  return minutes != null && minutes >= 8;
}

function sessionScore(session) {
  const recording = recordingFromSession(session) ? 1000 : 0;
  const tagged = session?.meetRecordingTopic?.topicTitle || session?.currentTopic?.topicTitle ? 80 : 0;
  const topics = sessionTopics(session).length * 20;
  const minutes = sessionDurationMinutes(session) || 0;
  return recording + tagged + topics + minutes;
}

function mergeSessionTopics(target, source) {
  const merged = [...(target.topicsCovered || [])];
  const seen = new Set(
    merged.map((topic) => String(topic?.topicTitle || "").trim()).filter(Boolean)
  );
  for (const topic of source.topicsCovered || []) {
    const title = String(topic?.topicTitle || "").trim();
    if (!title || seen.has(title)) continue;
    seen.add(title);
    merged.push(topic);
  }
  target.topicsCovered = merged;
  if (!target.currentTopic?.topicTitle && source.currentTopic?.topicTitle) {
    target.currentTopic = source.currentTopic;
  }
  if (!target.meetRecordingTopic?.topicTitle && source.meetRecordingTopic?.topicTitle) {
    target.meetRecordingTopic = source.meetRecordingTopic;
  }
}

export function collapseClassSessions(sessions = [], batchNameById = new Map()) {
  const chosen = new Map();
  for (const session of sessions) {
    if (!isMeaningfulSession(session)) continue;
    const day = istDayKey(session.startTime || session.date);
    const recording = recordingFromSession(session);
    const batchName = batchNameById.get(String(session.batch?._id || session.batch)) || "";
    const key = recording?.fileId
      ? `rec|${recording.fileId}`
      : `${day}|${batchName}`;

    const current = chosen.get(key);
    if (!current) {
      chosen.set(key, { ...session, topicsCovered: [...(session.topicsCovered || [])] });
      continue;
    }
    const sessionDay = istDayKey(session.startTime || session.date);
    const currentDay = istDayKey(current.startTime || current.date);
    const sessionTime = new Date(session.startTime || session.date).getTime();
    const currentTime = new Date(current.startTime || current.date).getTime();
    const preferSession = recording?.fileId
      ? sessionDay > currentDay ||
        (sessionDay === currentDay && sessionScore(session) > sessionScore(current)) ||
        (sessionDay === currentDay &&
          sessionScore(session) === sessionScore(current) &&
          sessionTime > currentTime)
      : sessionScore(session) > sessionScore(current);
    if (preferSession) {
      const next = { ...session, topicsCovered: [...(session.topicsCovered || [])] };
      mergeSessionTopics(next, current);
      chosen.set(key, next);
    } else {
      mergeSessionTopics(current, session);
    }
  }
  const collapsed = [...chosen.values()];
  const recordingDayBatch = new Set(
    collapsed
      .filter((session) => recordingFromSession(session))
      .map((session) => {
        const day = istDayKey(session.startTime || session.date);
        const batchName = batchNameById.get(String(session.batch?._id || session.batch)) || "";
        return `${day}|${batchName}`;
      })
  );

  return collapsed
    .filter((session) => {
      if (recordingFromSession(session)) return true;
      const day = istDayKey(session.startTime || session.date);
      const batchName = batchNameById.get(String(session.batch?._id || session.batch)) || "";
      return !recordingDayBatch.has(`${day}|${batchName}`);
    })
    .sort((a, b) => new Date(b.startTime || b.date) - new Date(a.startTime || a.date));
}

export function groupSessionsByDay(sessions = [], batchNameById = new Map()) {
  const days = new Map();
  for (const session of sessions) {
    const day = istDayKey(session.startTime || session.date);
    if (!day) continue;
    if (!days.has(day)) {
      days.set(day, {
        date: day,
        label: formatIstDayLabel(day),
        sessions: [],
      });
    }
    const topics = sessionTopics(session);
    const recording = recordingFromSession(session);
    days.get(day).sessions.push({
      sessionId: session._id,
      batchId: session.batch?._id || session.batch || null,
      batchName: batchNameById.get(String(session.batch?._id || session.batch)) || session.batch?.name || "Batch",
      startTime: session.startTime || session.date,
      endTime: session.endTime || null,
      durationMinutes: sessionDurationMinutes(session),
      topics,
      topicTitle: topics[0]?.topicTitle || recording?.title || "Class session",
      recording,
    });
  }

  return [...days.values()]
    .map((day) => ({
      ...day,
      sessions: day.sessions.sort(
        (a, b) => new Date(b.startTime) - new Date(a.startTime)
      ),
      recordingCount: day.sessions.filter((item) => item.recording).length,
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
