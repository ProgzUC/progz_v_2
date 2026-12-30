import Batch from "../models/Batch.js";
import ClassSession from "../models/ClassSession.js";
import User from "../models/User.js";
import Course from "../models/Course.js";
import { getBatchCourseIds } from "./batchCourses.js";

export function batchHasCourse(batch, courseId) {
  if (!batch || !courseId) return false;
  return getBatchCourseIds(batch).includes(String(courseId));
}

function rosterDedupeKey(batch) {
  const name = String(batch?.name || "").trim().toLowerCase();
  const courses = getBatchCourseIds(batch).slice().sort().join(",");
  return `${name}::${courses}`;
}

/**
 * Collapse accidental same-name copies of a batch, keeping the copy with the
 * latest class session (then the most recently updated roster row).
 */
export async function dedupeBatchesPreferLatestSession(batches = []) {
  if (!Array.isArray(batches) || batches.length <= 1) return batches || [];

  const groups = new Map();
  for (const batch of batches) {
    const key = rosterDedupeKey(batch);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(batch);
  }

  const needsPick = [...groups.values()].some((group) => group.length > 1);
  if (!needsPick) return batches;

  const ids = batches.map((batch) => batch._id).filter(Boolean);
  const sessions = ids.length
    ? await ClassSession.find({ batch: { $in: ids } })
        .sort({ startTime: -1, date: -1 })
        .select("batch startTime date")
        .lean()
    : [];
  const latestByBatch = new Map();
  for (const session of sessions) {
    const key = String(session.batch);
    if (latestByBatch.has(key)) continue;
    const stamp = session.startTime || session.date || 0;
    latestByBatch.set(key, new Date(stamp).getTime() || 0);
  }

  const kept = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      kept.push(group[0]);
      continue;
    }
    group.sort((a, b) => {
      const aSession = latestByBatch.get(String(a._id)) || 0;
      const bSession = latestByBatch.get(String(b._id)) || 0;
      if (aSession !== bSession) return bSession - aSession;
      return laterDate(a.updatedAt || a.startDate, b.updatedAt || b.startDate);
    });
    kept.push(group[0]);
  }
  return kept;
}

export function pickBatchFromLatestMap(batches = [], latestSessionAtByBatch = new Map()) {
  if (!batches.length) return null;
  if (batches.length === 1) return batches[0];

  let best = null;
  let bestSession = -1;
  for (const batch of batches) {
    const stamp = latestSessionAtByBatch.get(String(batch._id));
    if (stamp == null) continue;
    if (stamp > bestSession) {
      bestSession = stamp;
      best = batch;
    }
  }
  if (best) return best;

  return [...batches].sort((a, b) => laterDate(a.updatedAt || a.startDate, b.updatedAt || b.startDate))[0];
}

export async function findRosterBatchesForStudent(studentId, select) {
  const query = Batch.find({ students: studentId }).sort({ updatedAt: -1, startDate: -1 });
  if (select) {
    query.select(`${select} name course courses updatedAt startDate`);
  }
  const batches = await query.lean();
  return dedupeBatchesPreferLatestSession(batches);
}

export function groupBatchesByCourse(batches = []) {
  const map = new Map();
  for (const batch of batches) {
    for (const courseId of getBatchCourseIds(batch)) {
      if (!courseId) continue;
      if (!map.has(courseId)) map.set(courseId, []);
      map.get(courseId).push(batch);
    }
  }
  return map;
}

function laterDate(left, right) {
  const a = left ? new Date(left).getTime() : 0;
  const b = right ? new Date(right).getTime() : 0;
  return b - a;
}

export async function pickBatchWithLatestSession(batches = []) {
  if (!batches.length) return null;
  if (batches.length === 1) return batches[0];

  const sessions = await ClassSession.find({
    batch: { $in: batches.map((batch) => batch._id) },
  })
    .sort({ startTime: -1, date: -1 })
    .select("batch startTime date")
    .lean();

  const latestSessionAtByBatch = new Map();
  for (const session of sessions) {
    const key = String(session.batch);
    if (latestSessionAtByBatch.has(key)) continue;
    const stamp = session.startTime || session.date || 0;
    latestSessionAtByBatch.set(key, new Date(stamp).getTime() || 0);
  }

  return pickBatchFromLatestMap(batches, latestSessionAtByBatch);
}

export async function findStudentBatchesForCourse(studentId, courseId) {
  const batches = await findRosterBatchesForStudent(studentId);
  return batches.filter((batch) => batchHasCourse(batch, courseId));
}

export async function findStudentBatchForCourse(studentId, courseId) {
  const matches = await findStudentBatchesForCourse(studentId, courseId);
  return pickBatchWithLatestSession(matches);
}

/**
 * Keep User.enrolledCourses aligned with live batch rosters.
 * Stale enrollments that point at deleted batches hide courses from My Courses.
 */
export async function syncStudentRosterEnrollments(studentId) {
  const [user, allBatches] = await Promise.all([
    User.findById(studentId),
    Batch.find({ students: studentId }).select("_id name course courses students updatedAt startDate").lean(),
  ]);
  if (!user) return { updated: false };

  const batches = await dedupeBatchesPreferLatestSession(allBatches);
  const liveBatchIds = new Set(allBatches.map((batch) => String(batch._id)));
  const enrollmentBatchIds = [
    ...new Set(
      (user.enrolledCourses || [])
        .map((entry) => String(entry.batch || ""))
        .filter(Boolean)
    ),
  ];
  const existingBatches = enrollmentBatchIds.length
    ? await Batch.find({ _id: { $in: enrollmentBatchIds } }).select("_id students course courses").lean()
    : [];
  const existingById = new Map(existingBatches.map((batch) => [String(batch._id), batch]));

  let changed = false;
  user.enrolledCourses = (user.enrolledCourses || []).filter((entry) => {
    const batchId = String(entry.batch || "");
    if (!batchId) return true;
    if (liveBatchIds.has(batchId)) return true;
    const batch = existingById.get(batchId);
    if (batch && (batch.students || []).some((id) => String(id) === String(studentId))) {
      return true;
    }
    changed = true;
    return false;
  });

  for (const batch of batches) {
    for (const courseId of getBatchCourseIds(batch)) {
      const existing = (user.enrolledCourses || []).find(
        (entry) => String(entry.course) === String(courseId)
      );
      if (!existing) {
        user.enrolledCourses.push({
          course: courseId,
          batch: batch._id,
          enrolledAt: new Date(),
        });
        changed = true;
        continue;
      }

      const currentBatchId = String(existing.batch || "");
      const currentIsLive = liveBatchIds.has(currentBatchId);
      if (!currentIsLive) {
        existing.batch = batch._id;
        changed = true;
      }
    }
  }

  if (changed) await user.save();

  for (const batch of batches) {
    for (const courseId of getBatchCourseIds(batch)) {
      await Course.updateOne(
        { _id: courseId, "enrolledStudents.student": { $ne: user._id } },
        {
          $push: {
            enrolledStudents: {
              student: user._id,
              enrolledDate: new Date(),
              batchId: batch._id,
            },
          },
        }
      );
    }
  }

  return { updated: changed };
}
