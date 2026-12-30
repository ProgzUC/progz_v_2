import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";
import User from "../../models/User.js";
import { getGoogleDriveFileId, normalizeVideoUrlForStorage } from "../../utils/videoUrl.js";
import { googleApiRequest } from "../googleOAuth/http.js";
import {
  getAccessTokenForUser,
  getOrganizerAccessToken,
} from "../googleOAuth/connections.js";

function pickTopic(session) {
  if (session?.currentTopic?.topicTitle) return session.currentTopic;
  const covered = session?.topicsCovered || [];
  return covered.length ? covered[covered.length - 1] : null;
}

export async function shareDriveFileForStudents(fileId, batch, trainerUserId) {
  const accessToken =
    (await getOrganizerAccessToken()) ||
    (trainerUserId ? await getAccessTokenForUser(trainerUserId) : null);
  if (!accessToken || !fileId) return { shared: false, skipped: "no_token_or_file" };

  try {
    await googleApiRequest(
      accessToken,
      "POST",
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      {
        params: { supportsAllDrives: true, sendNotificationEmail: false },
        data: { type: "anyone", role: "reader", allowFileDiscovery: false },
      }
    );
    return { shared: true, mode: "anyone_with_link" };
  } catch (error) {
    console.warn("Drive anyone-with-link share failed:", error.message || error);
  }

  const studentIds = batch?.students || [];
  if (!studentIds.length) return { shared: false, skipped: "no_students" };

  const students = await User.find({ _id: { $in: studentIds } }).select("email").lean();
  let sharedCount = 0;
  for (const student of students) {
    const email = String(student.email || "").trim();
    if (!email) continue;
    try {
      await googleApiRequest(
        accessToken,
        "POST",
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
        {
          params: { supportsAllDrives: true, sendNotificationEmail: false },
          data: { type: "user", role: "reader", emailAddress: email },
        }
      );
      sharedCount += 1;
    } catch (error) {
      console.warn(`Drive share failed for ${email}:`, error.message || error);
    }
  }
  return { shared: sharedCount > 0, mode: "student_emails", sharedCount };
}

/**
 * Persist Meet recording onto the taught course topic so students can view it
 * through the existing course-section recording UI.
 */
export async function attachSessionRecordingToTopic(session) {
  if (!session?.meetRecordingUrl) {
    return { attached: false, skipped: "no_recording" };
  }

  const topic = pickTopic(session);
  if (
    !topic ||
    topic.moduleIndex == null ||
    topic.sectionIndex == null
  ) {
    return { attached: false, skipped: "no_topic" };
  }

  const batch = await Batch.findById(session.batch).select("course courses students").lean();
  if (!batch) return { attached: false, skipped: "batch_not_found" };

  const courseId = topic.courseId || batch.course;
  const course = await Course.findById(courseId);
  if (!course) return { attached: false, skipped: "course_not_found" };

  const moduleDoc = course.modules?.[topic.moduleIndex];
  const section = moduleDoc?.sections?.[topic.sectionIndex];
  if (!section) return { attached: false, skipped: "section_not_found" };

  const fileId =
    session.meetRecordingDriveFileId || getGoogleDriveFileId(session.meetRecordingUrl);
  if (fileId) {
    await shareDriveFileForStudents(fileId, batch, session.trainer);
  }

  const normalized = normalizeVideoUrlForStorage(session.meetRecordingUrl);
  if (!Array.isArray(section.videoReferences)) section.videoReferences = [];

  const already = section.videoReferences.some(
    (existing) => String(existing).trim() === normalized
  );
  if (!already) {
    section.videoReferences.push(normalized);
    await course.save();
  }

  session.meetRecordingAttachedAt = new Date();
  session.meetRecordingTopic = {
    courseId,
    moduleIndex: topic.moduleIndex,
    sectionIndex: topic.sectionIndex,
    topicTitle: topic.topicTitle || "",
  };

  return {
    attached: true,
    already,
    courseId,
    moduleIndex: topic.moduleIndex,
    sectionIndex: topic.sectionIndex,
    videoUrl: normalized,
  };
}
