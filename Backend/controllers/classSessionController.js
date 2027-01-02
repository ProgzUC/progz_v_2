import ClassSession from "../models/ClassSession.js";
import Batch from "../models/Batch.js";
import { canManageBatch, denyAccess } from "../utils/authorizationHelpers.js";
import { warnAtRiskStudents, notifyAdminClassDayEnded } from "../jobs/notificationJobs.js";
import { buildDailyReport } from "../services/dailyReportService.js";
import { getNextClassDate } from "../utils/getNextClassDate.js";
import {
  reconcileClassSession,
  meetSessionEnrichment,
  ensureBatchMeetLink,
  prepareTrainerCohostJoin,
  endActiveMeetConference,
  openMeetForJoinWithoutHost,
} from "../services/googleMeet/index.js";
import { isOrganizerMeetReady, runWithMeetUser } from "../services/googleMeet/client.js";
import { findOrganizerConnection } from "../services/googleOAuth/connections.js";

/** Minutes after session start before a join is marked Late */
const LATE_GRACE_MINUTES = 10;

async function populateSession(sessionId) {
    return ClassSession.findById(sessionId)
        .populate("batch", "name meetLink")
        .populate("trainer", "name email")
        .populate("attendance.student", "name email");
}

async function trainerCanControlSession(session, userId) {
    if (String(session?.trainer?._id || session?.trainer || "") === String(userId)) {
        return true;
    }
    const batchId = session?.batch?._id || session?.batch;
    const batch = await Batch.findById(batchId).select("trainers").lean();
    return (batch?.trainers || []).some(
        (entry) => String(entry.trainer?._id || entry.trainer || "") === String(userId)
    );
}

function computeJoinStatus(startTime, joinedAt) {
    const graceMs = LATE_GRACE_MINUTES * 60 * 1000;
    const diff = new Date(joinedAt) - new Date(startTime);
    return diff <= graceMs ? "Present" : "Late";
}

function buildRoster(batch) {
    return (batch.students || []).map((student) => ({
        student: student._id || student,
        status: "Absent",
        joinedAt: null,
        leftAt: null,
    }));
}

function requireMeetLink(batch) {
    return Boolean(batch?.meetLink && String(batch.meetLink).trim());
}

function isBatchClosedForClass(batch) {
    return ["completed", "cancelled", "on-hold"].includes(String(batch?.status || "").toLowerCase());
}

function istDayKey(value) {
    try {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(value instanceof Date ? value : new Date(value));
    } catch {
        return null;
    }
}

export async function ensureStudentOnOpenSession(batchId, studentId) {
    const session = await ClassSession.findOne({ batch: batchId, endTime: null });
    if (!session) return null;
    const already = (session.attendance || []).some(
        (entry) => String(entry.student) === String(studentId)
    );
    if (!already) {
        session.attendance.push({
            student: studentId,
            status: "Absent",
            joinedAt: null,
            leftAt: null,
        });
        await session.save();
    }
    return session;
}

function isJitsiMeetLink(link) {
    return /meet\.jit\.si/i.test(String(link || ""));
}

async function ensureMeetLinkOnBatch(batchId) {
    const batchDoc = await Batch.findById(batchId);
    if (!batchDoc) return { batch: null, meet: { skipped: "no_batch" } };
    const meet = await ensureBatchMeetLink(batchDoc);
    if (meet.created || batchDoc.isModified()) {
        await batchDoc.save();
    }
    return { batch: batchDoc, meet };
}

function assertGoogleMeetLink(batch, res, meetResult = null) {
    if (!requireMeetLink(batch)) {
        const skipped = meetResult?.skipped;
        const message =
            skipped === "organizer_google_not_connected"
                ? "Meet could not be created from the admin login. Ask admin to repair Meet access, then Start Class again."
                : skipped === "organizer_google_scopes_missing"
                  ? "Meet could not be created from the admin login. Ask admin to repair Meet access."
                  : meetResult?.error || "No Google Meet link configured for this batch";
        res.status(400).json({ message });
        return false;
    }
    if (isJitsiMeetLink(batch.meetLink)) {
        res.status(400).json({
            message:
                "This batch still has a Jitsi link. Update the batch meet link to a Google Meet URL (https://meet.google.com/...).",
        });
        return false;
    }
    return true;
}

function normalizeCurrentTopic(raw) {
    if (!raw || typeof raw !== "object") return null;
    const moduleIndex = Number(raw.moduleIndex);
    const sectionIndex = Number(raw.sectionIndex);
    const topicTitle = String(raw.topicTitle || raw.title || "").trim();
    if (!Number.isFinite(moduleIndex) || !Number.isFinite(sectionIndex) || !topicTitle) {
        return null;
    }
    return {
        courseId: raw.courseId || null,
        courseName: String(raw.courseName || "").trim(),
        moduleIndex,
        sectionIndex,
        moduleTitle: String(raw.moduleTitle || "").trim(),
        topicTitle,
        selectedAt: new Date(),
    };
}

function topicKey(topic) {
    return `${topic?.courseId || ""}:${topic?.moduleIndex}:${topic?.sectionIndex}`;
}

function applyCurrentTopic(session, topicPayload) {
    const topic = normalizeCurrentTopic(topicPayload);
    if (!topic) return false;
    session.currentTopic = topic;
    if (!Array.isArray(session.topicsCovered)) session.topicsCovered = [];
    const key = topicKey(topic);
    const already = session.topicsCovered.some((t) => topicKey(t) === key);
    if (!already) {
        session.topicsCovered.push({
            courseId: topic.courseId,
            courseName: topic.courseName,
            moduleIndex: topic.moduleIndex,
            sectionIndex: topic.sectionIndex,
            moduleTitle: topic.moduleTitle,
            topicTitle: topic.topicTitle,
            startedAt: topic.selectedAt || new Date(),
        });
    }
    return true;
}

/**
 * @desc    Start a new class session
 * @route   POST /api/class-session/start
 * @access  Private (Trainer)
 */
export async function startClass(req, res) {
    try {
        const { batchId } = req.body;
        const trainerId = req.user.id;

        // Validate batch
        let batch = await Batch.findById(batchId).populate("students").lean();
        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        // Check if trainer is assigned to this batch
        const isTrainerAssigned = batch.trainers.some(
            (t) => String(t.trainer) === String(trainerId)
        );
        if (!isTrainerAssigned) {
            return res.status(403).json({ message: "You are not assigned to this batch" });
        }
        if (isBatchClosedForClass(batch)) {
            return res.status(400).json({ message: "This batch is not open for live class." });
        }

        const ensured = await ensureMeetLinkOnBatch(batchId);
        const meetResult = ensured.meet;
        batch = await Batch.findById(batchId).populate("students").lean();
        if (!assertGoogleMeetLink(batch, res, meetResult)) return;

        const trainerJoin = await prepareTrainerCohostJoin(batch, trainerId);
        if (!trainerJoin.ok) {
            return res.status(400).json({ message: trainerJoin.message });
        }

        // Check if there's already an active session (no endTime)
        const activeSession = await ClassSession.findOne({
            batch: batchId,
            endTime: null,
        });

        if (activeSession) {
            return res.status(400).json({
                message: "There is already an active class session for this batch",
                session: activeSession,
            });
        }

        const now = new Date();

        if (!assertGoogleMeetLink(batch, res, meetResult)) return;

        const session = await ClassSession.create({
            batch: batchId,
            trainer: trainerId,
            date: now,
            startTime: now,
            trainerJoinedAt: now,
            attendance: buildRoster(batch),
        });

        const populatedSession = await populateSession(session._id);
        const sessionDoc =
            typeof populatedSession?.toObject === "function"
                ? populatedSession.toObject()
                : populatedSession;
        res.status(201).json({
            ...sessionDoc,
            meetLink: trainerJoin.meetLink,
        });
    } catch (error) {
        console.error("Start class error:", error);
        res.status(500).json({ message: "Failed to start class session" });
    }
}

/**
 * @desc    Join class — records join time; trainer auto-starts session; student auto-marks attendance
 * @route   POST /api/class-session/join
 * @access  Private (Trainer / Student)
 */
export async function joinClass(req, res) {
    try {
        const { batchId, currentTopic } = req.body;
        const userId = req.user.id;
        const role = req.user.role;

        if (!batchId) {
            return res.status(400).json({ message: "batchId is required" });
        }

        let batch = await Batch.findById(batchId).populate("students").lean();
        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        if (role === "trainer") {
            const isTrainerAssigned = batch.trainers.some(
                (t) => String(t.trainer) === String(userId)
            );
            if (!isTrainerAssigned) {
                return res.status(403).json({ message: "You are not assigned to this batch" });
            }
        }
        if (isBatchClosedForClass(batch)) {
            return res.status(400).json({ message: "This batch is not open for live class." });
        }

        if (role === "student") {
            const isEnrolled = batch.students.some(
                (s) => String(s._id) === String(userId)
            );
            if (!isEnrolled) {
                return res.status(403).json({ message: "You are not enrolled in this batch" });
            }
        }

        let meetResult = null;
        if (role === "trainer") {
            const ensured = await ensureMeetLinkOnBatch(batchId);
            meetResult = ensured.meet;
            batch = await Batch.findById(batchId).populate("students").lean();
        }
        if (!assertGoogleMeetLink(batch, res, meetResult)) return;

        let trainerJoin = null;
        if (role === "trainer") {
            trainerJoin = await prepareTrainerCohostJoin(batch, userId);
            if (!trainerJoin.ok) {
                return res.status(400).json({ message: trainerJoin.message });
            }
        }

        const now = new Date();

        // ── Trainer join: start session if needed, record trainerJoinedAt ──
        if (role === "trainer") {
            let session = await ClassSession.findOne({ batch: batchId, endTime: null });
            const topic = normalizeCurrentTopic(currentTopic);
            let created = false;

            if (!session) {
                if (!topic) {
                    return res.status(400).json({
                        message: "Select a topic before starting class",
                    });
                }
                session = await ClassSession.create({
                    batch: batchId,
                    trainer: userId,
                    date: now,
                    startTime: now,
                    trainerJoinedAt: now,
                    attendance: buildRoster(batch),
                    topicsCovered: [],
                });
                applyCurrentTopic(session, topic);
                await session.save();
                created = true;
            } else {
                let dirty = false;
                if (!session.trainerJoinedAt) {
                    session.trainerJoinedAt = now;
                    dirty = true;
                }
                if (topic) {
                    applyCurrentTopic(session, topic);
                    dirty = true;
                }
                if (dirty) await session.save();
            }

            const populated = await populateSession(session._id);
            return res.json({
                meetLink: trainerJoin.meetLink,
                role: "trainer",
                joinedAt: populated.trainerJoinedAt,
                session: populated,
                created,
            });
        }

        // ── Student join: require active session; mark Present/Late (JWT identity) ──
        if (role === "student") {
            const session = await ClassSession.findOne({ batch: batchId, endTime: null });
            if (!session || !session.trainerJoinedAt) {
                const lastEnded = await ClassSession.findOne({
                    batch: batchId,
                    endTime: { $ne: null },
                })
                    .sort({ endTime: -1 })
                    .select("endTime")
                    .lean();
                const endedToday =
                    lastEnded?.endTime &&
                    istDayKey(lastEnded.endTime) === istDayKey(new Date());
                return res.status(400).json({
                    message: endedToday
                        ? "This class has ended."
                        : "Class has not started yet. Please wait for the trainer to start the class.",
                    ended: Boolean(endedToday),
                });
            }

            const liveSession = await ensureStudentOnOpenSession(batchId, userId);
            const entry = liveSession?.attendance.find(
                (e) => String(e.student) === String(userId)
            );
            if (!entry) {
                return res.status(404).json({ message: "You are not in this class session roster" });
            }

            // First join only — no duplicate Present/Late flips
            if (!entry.joinedAt) {
                entry.joinedAt = now;
                entry.status = computeJoinStatus(liveSession.startTime, now);
                await liveSession.save();
            }

            if (batch.meetSpaceName && (await isOrganizerMeetReady())) {
                const organizer = await findOrganizerConnection();
                try {
                    await runWithMeetUser(organizer?.user, () =>
                        openMeetForJoinWithoutHost(batch.meetSpaceName)
                    );
                } catch (error) {
                    console.warn(
                        "Could not prepare class Meet for student audio:",
                        error.message || error
                    );
                }
            }

            const populated = await populateSession(liveSession._id);
            return res.json({
                meetLink: batch.meetLink,
                role: "student",
                joinedAt: entry.joinedAt,
                status: entry.status,
                session: populated,
            });
        }

        return res.status(403).json({ message: "Only trainers and students can join class" });
    } catch (error) {
        console.error("Join class error:", error);
        res.status(500).json({ message: "Failed to join class" });
    }
}

/**
 * @desc    Update the topic being taught in a live session (no new Meet)
 * @route   PATCH /api/class-session/:id/topic
 * @access  Private (Trainer)
 */
export async function updateSessionTopic(req, res) {
    try {
        const { id } = req.params;
        const topic = normalizeCurrentTopic(req.body?.currentTopic || req.body);

        if (!topic) {
            return res.status(400).json({
                message: "currentTopic with moduleIndex, sectionIndex, and topicTitle is required",
            });
        }

        const session = await ClassSession.findById(id);
        if (!session) {
            return res.status(404).json({ message: "Class session not found" });
        }
        if (!(await trainerCanControlSession(session, req.user.id))) {
            return res.status(403).json({ message: "Not authorized to modify this session" });
        }
        if (session.endTime) {
            return res.status(400).json({ message: "Class session already ended" });
        }

        applyCurrentTopic(session, topic);
        await session.save();

        const populated = await populateSession(session._id);
        return res.json({ session: populated, currentTopic: populated.currentTopic });
    } catch (error) {
        console.error("Update session topic error:", error);
        res.status(500).json({ message: "Failed to update session topic" });
    }
}

/**
 * @desc    Mark attendance for students
 * @route   PATCH /api/class-session/:id/attendance
 * @access  Private (Trainer)
 */
export async function markAttendance(req, res) {
    try {
        const { id } = req.params;
        const { attendance } = req.body; // [{ studentId, status }]

        if (!Array.isArray(attendance)) {
            return res.status(400).json({ message: "Attendance must be an array" });
        }

        // Find session
        const session = await ClassSession.findById(id);
        if (!session) {
            return res.status(404).json({ message: "Class session not found" });
        }

        // Any trainer assigned to the batch can mark attendance
        if (!(await trainerCanControlSession(session, req.user.id))) {
            return res.status(403).json({ message: "Not authorized to modify this session" });
        }

        // Update attendance
        attendance.forEach((attendanceUpdate) => {
            const entry = session.attendance.find(
                (e) => String(e.student) === String(attendanceUpdate.studentId)
            );
            if (entry) {
                // Validate status
                if (["Present", "Absent", "Late"].includes(attendanceUpdate.status)) {
                    entry.status = attendanceUpdate.status;
                }
            }
        });

        await session.save();

        // Return populated session
        const populatedSession = await ClassSession.findById(session._id)
            .populate("batch", "name")
            .populate("trainer", "name email")
            .populate("attendance.student", "name email");

        res.json(populatedSession);
    } catch (error) {
        console.error("Mark attendance error:", error);
        res.status(500).json({ message: "Failed to mark attendance" });
    }
}

/**
 * @desc    End a class session
 * @route   PATCH /api/class-session/:id/end
 * @access  Private (Trainer)
 */
export async function endClass(req, res) {
    try {
        const { id } = req.params;
        const { notes } = req.body;

        // Find session
        const session = await ClassSession.findById(id);
        if (!session) {
            return res.status(404).json({ message: "Class session not found" });
        }

        // Any trainer assigned to the batch can end the class and save the topic recording
        if (!(await trainerCanControlSession(session, req.user.id))) {
            return res.status(403).json({ message: "Not authorized to modify this session" });
        }

        // Check if already ended
        if (session.endTime) {
            return res.status(400).json({ message: "Class session already ended" });
        }

        // Update session
        session.endTime = new Date();
        session.durationMinutes = Math.max(
            1,
            Math.round((session.endTime - session.startTime) / 1000 / 60)
        );
        if (notes) {
            session.notes = notes;
        }
        await session.save();

        try {
            const batch = await Batch.findById(session.batch).select("meetSpaceName").lean();
            if (batch?.meetSpaceName && (await isOrganizerMeetReady())) {
                const organizer = await findOrganizerConnection();
                await runWithMeetUser(organizer?.user, () =>
                    endActiveMeetConference(batch.meetSpaceName)
                );
            }
        } catch (err) {
            console.error("Meet conference end after class end failed:", err);
        }

        // Best-effort Meet participant reconcile (no UI; fills meet* fields)
        try {
            await reconcileClassSession(session._id);
        } catch (err) {
            console.error("Meet reconcile after class end failed:", err);
        }

        const studentIds = (session.attendance || []).map((entry) => entry.student);
        warnAtRiskStudents(studentIds).catch((err) => {
            console.error("Attendance warning after class end failed:", err);
        });

        // Today's class done → next class time for students; admin gets a notice
        Batch.findById(session.batch)
            .select("name classTiming daysOfWeek")
            .lean()
            .then((batch) => {
                if (batch) notifyAdminClassDayEnded(batch, { reason: "ended" });
            })
            .catch((err) => {
                console.error("Admin class-ended notify failed:", err);
            });

        // Calculate duration
        const duration =
            session.durationMinutes ||
            Math.max(1, Math.round((session.endTime - session.startTime) / 1000 / 60));

        // Return populated session with duration
        const populatedSession = await ClassSession.findById(session._id)
            .populate("batch", "name classTiming daysOfWeek")
            .populate("trainer", "name email")
            .populate("attendance.student", "name email")
            .lean();

        let nextClassAt = null;
        try {
            const batchDoc = populatedSession?.batch;
            const next = batchDoc
                ? getNextClassDate(batchDoc.daysOfWeek, batchDoc.classTiming, {
                    skipToday: true,
                  })
                : null;
            nextClassAt = next ? next.toISOString() : null;
        } catch {
            nextClassAt = null;
        }

        const attendanceRows = populatedSession?.attendance || [];
        const presentCount = attendanceRows.filter((a) => a.status === "Present").length;
        const lateCount = attendanceRows.filter((a) => a.status === "Late").length;
        const absentCount = attendanceRows.filter((a) => a.status === "Absent").length;
        const joinedCount = presentCount + lateCount;
        const totalStudents = attendanceRows.length;
        const hours = Math.floor(duration / 60);
        const mins = duration % 60;
        const durationLabel =
            hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

        res.json({
            ...populatedSession,
            duration: `${duration} minutes`,
            durationMinutes: duration,
            durationLabel,
            nextClassAt,
            summary: {
                attendance: {
                    present: presentCount,
                    late: lateCount,
                    absent: absentCount,
                    joined: joinedCount,
                    total: totalStudents,
                    percent:
                        totalStudents > 0
                            ? Math.round((joinedCount / totalStudents) * 100)
                            : 0,
                },
                topicsCovered: populatedSession?.topicsCovered || [],
                startTime: populatedSession?.startTime,
                endTime: populatedSession?.endTime,
            },
            ...meetSessionEnrichment(populatedSession),
        });
    } catch (error) {
        console.error("End class error:", error);
        res.status(500).json({ message: "Failed to end class session" });
    }
}

/**
 * @desc    Get class sessions for a batch
 * @route   GET /api/class-session/batch/:batchId
 * @access  Private (Trainer/Admin)
 */
export async function getClassSessions(req, res) {
    try {
        const { batchId } = req.params;
        const { startDate, endDate } = req.query;

        const batch = await Batch.findById(batchId).select("trainers").lean();
        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        if (!canManageBatch(req, batch)) {
            return denyAccess(res, "You do not have access to this batch");
        }

        // Build query
        const query = { batch: batchId };

        // Add date filters if provided
        if (startDate || endDate) {
            query.date = {};
            if (startDate) query.date.$gte = new Date(startDate);
            if (endDate) query.date.$lte = new Date(endDate);
        }

        const sessions = await ClassSession.find(query)
            .populate("batch", "name classTiming")
            .populate("trainer", "name email")
            .populate("attendance.student", "name email")
            .sort({ date: -1 })
            .lean();

        // Add duration to each session
        const sessionsWithDuration = sessions.map((session) => {
            let duration = null;
            if (session.endTime) {
                const durationMinutes =
                    session.durationMinutes ||
                    session.meetDurationMinutes ||
                    Math.max(
                        1,
                        Math.round(
                            (new Date(session.endTime) - new Date(session.startTime)) / 1000 / 60
                        )
                    );
                duration = `${durationMinutes} minutes`;
            }

            const presentCount = session.attendance.filter((a) => a.status === "Present").length;
            const absentCount = session.attendance.filter((a) => a.status === "Absent").length;
            const lateCount = session.attendance.filter((a) => a.status === "Late").length;

            return {
                ...session,
                duration,
                attendanceSummary: {
                    present: presentCount,
                    absent: absentCount,
                    late: lateCount,
                    total: session.attendance.length,
                },
                ...meetSessionEnrichment(session),
            };
        });

        res.json({ sessions: sessionsWithDuration });
    } catch (error) {
        console.error("Get class sessions error:", error);
        res.status(500).json({ message: "Failed to fetch class sessions" });
    }
}

/**
 * @desc    Live class status for the logged-in student
 * @route   GET /api/class-session/student/live/:batchId
 * @access  Private (Student)
 */
export async function getStudentLiveClass(req, res) {
    try {
        const studentId = req.user.id;
        const { batchId } = req.params;
        const batch = await Batch.findById(batchId).select("students").lean();
        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }
        const enrolled = (batch.students || []).some((id) => String(id) === String(studentId));
        if (!enrolled) {
            return res.status(403).json({ message: "You are not enrolled in this batch" });
        }

        const session = await ClassSession.findOne({ batch: batchId, endTime: null })
            .select("_id startTime trainerJoinedAt currentTopic")
            .lean();
        if (session?.trainerJoinedAt) {
            return res.json({
                live: true,
                ended: false,
                sessionId: session._id,
                startedAt: session.trainerJoinedAt || session.startTime,
            });
        }

        const lastEnded = await ClassSession.findOne({
            batch: batchId,
            endTime: { $ne: null },
        })
            .sort({ endTime: -1 })
            .select("endTime durationMinutes meetDurationMinutes")
            .lean();

        return res.json({
            live: false,
            ended: Boolean(lastEnded?.endTime),
            endedAt: lastEnded?.endTime || null,
            durationMinutes: lastEnded?.durationMinutes || lastEnded?.meetDurationMinutes || null,
        });
    } catch (error) {
        console.error("Student live class status error:", error);
        res.status(500).json({ message: "Failed to fetch live class status" });
    }
}

/**
 * @desc    Get attendance history for logged-in student
 * @route   GET /api/class-session/student/me
 * @access  Private (Student)
 */
export async function getStudentAttendance(req, res) {
    try {
        const studentId = req.user.id;

        // Find all batches the student is enrolled in
        const batches = await Batch.find({ students: studentId }).select("_id name").lean();
        const batchIds = batches.map((b) => b._id);

        // Find all sessions for these batches
        const sessions = await ClassSession.find({ batch: { $in: batchIds } })
            .populate("batch", "name")
            .populate("trainer", "name")
            .sort({ date: -1 })
            .lean();

        // Filter and format sessions for this student
        const attendanceHistory = [];
        let totalPresent = 0;
        let totalLate = 0;
        let totalAbsent = 0;

        sessions.forEach((session) => {
            const studentAttendance = session.attendance.find(
                (a) => String(a.student) === String(studentId)
            );

            if (studentAttendance) {
                let duration = null;
                let durationMinutes = null;
                if (session.endTime) {
                    durationMinutes =
                        session.durationMinutes ||
                        session.meetDurationMinutes ||
                        Math.max(
                            1,
                            Math.round(
                                (new Date(session.endTime) - new Date(session.startTime)) / 1000 / 60
                            )
                        );
                    duration = `${durationMinutes} minutes`;
                }

                attendanceHistory.push({
                    sessionId: session._id,
                    date: session.date,
                    batchId: session.batch?._id || null,
                    batchName: session.batch?.name || "Batch",
                    trainerName: session.trainer?.name || "Trainer",
                    status: studentAttendance.status,
                    joinedAt: studentAttendance.joinedAt || null,
                    meetJoinedAt: studentAttendance.meetJoinedAt || null,
                    meetLeftAt: studentAttendance.meetLeftAt || null,
                    meetAttendedMinutes: studentAttendance.meetAttendedMinutes ?? null,
                    meetDurationMinutes: session.meetDurationMinutes ?? null,
                    durationMinutes,
                    duration,
                    notes: session.notes,
                });

                // Count statuses
                if (studentAttendance.status === "Present") totalPresent++;
                else if (studentAttendance.status === "Late") totalLate++;
                else totalAbsent++;
            }
        });

        const totalSessions = attendanceHistory.length;
        const attendancePercentage =
            totalSessions > 0 ? Math.round(((totalPresent + totalLate) / totalSessions) * 100) : 0;

        res.json({
            attendanceHistory,
            summary: {
                totalSessions,
                present: totalPresent,
                late: totalLate,
                absent: totalAbsent,
                attendancePercentage,
            },
        });
    } catch (error) {
        console.error("Get student attendance error:", error);
        res.status(500).json({ message: "Failed to fetch attendance" });
    }
}

/**
 * @desc    Get attendance report for a batch
 * @route   GET /api/class-session/batch/:batchId/report
 * @access  Private (Admin/Trainer)
 */
export async function getBatchAttendanceReport(req, res) {
    try {
        const { batchId } = req.params;

        // Get batch with students
        const batch = await Batch.findById(batchId).populate("students", "name email").lean();
        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        if (!canManageBatch(req, batch)) {
            return denyAccess(res, "You do not have access to this batch report");
        }

        // Get all sessions for this batch
        const sessions = await ClassSession.find({ batch: batchId }).lean();

        // Build report per student
        const studentReports = batch.students.map((student) => {
            let present = 0;
            let absent = 0;
            let late = 0;

            sessions.forEach((session) => {
                const attendance = session.attendance.find(
                    (a) => String(a.student) === String(student._id)
                );
                if (attendance) {
                    if (attendance.status === "Present") present++;
                    else if (attendance.status === "Late") late++;
                    else absent++;
                }
            });

            const totalSessions = sessions.length;
            const percentage =
                totalSessions > 0 ? Math.round(((present + late) / totalSessions) * 100) : 0;

            const meetMinutes = sessions.reduce((sum, session) => {
                const attendance = session.attendance.find(
                    (a) => String(a.student) === String(student._id)
                );
                return sum + (attendance?.meetAttendedMinutes || 0);
            }, 0);
            const sessionsWithMeet = sessions.filter((s) => s.meetReconcileStatus === "synced").length;

            return {
                studentId: student._id,
                studentName: student.name,
                studentEmail: student.email,
                present,
                late,
                absent,
                totalSessions,
                attendancePercentage: percentage,
                meetAttendedMinutesTotal: meetMinutes,
                meetSyncedSessions: sessionsWithMeet,
            };
        });

        const meetSyncedCount = sessions.filter((s) => s.meetReconcileStatus === "synced").length;
        const avgMeetDuration =
            meetSyncedCount > 0
                ? Math.round(
                      sessions
                          .filter((s) => s.meetReconcileStatus === "synced")
                          .reduce((sum, s) => sum + (s.meetDurationMinutes || 0), 0) / meetSyncedCount
                  )
                : null;

        res.json({
            batchName: batch.name,
            totalSessions: sessions.length,
            studentReports,
            meet: {
                syncedSessions: meetSyncedCount,
                averageMeetDurationMinutes: avgMeetDuration,
            },
        });
    } catch (error) {
        console.error("Get batch attendance report error:", error);
        res.status(500).json({ message: "Failed to generate attendance report" });
    }
}

/**
 * @desc    Trainer daily report for own batches
 * @route   GET /api/class-session/daily-report
 * @access  Private (Trainer)
 */
export async function getTrainerDailyReport(req, res) {
    try {
        const report = await buildDailyReport({
            date: req.query.date,
            trainerId: req.user.id,
        });
        res.json(report);
    } catch (error) {
        console.error("Trainer daily report error:", error);
        res.status(500).json({ message: "Failed to fetch daily report" });
    }
}

/**
 * @desc    Student daily attendance report
 * @route   GET /api/class-session/student/me/daily
 * @access  Private (Student)
 */
export async function getStudentDailyReport(req, res) {
    try {
        const report = await buildDailyReport({
            date: req.query.date,
            studentId: req.user.id,
        });
        res.json(report);
    } catch (error) {
        console.error("Student daily report error:", error);
        res.status(500).json({ message: "Failed to fetch daily report" });
    }
}
