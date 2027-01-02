/**
 * Shared batch form helpers for create/edit modals.
 */

export const getBatchCourseIds = (batch) => {
  if (!batch) return [];
  if (Array.isArray(batch.courses) && batch.courses.length) {
    return batch.courses.map((c) => String(c?._id || c)).filter(Boolean);
  }
  const single = batch.course?._id || batch.course;
  return single ? [String(single)] : [];
};

export const getBatchCourseNames = (batch) => {
  if (!batch) return [];
  if (Array.isArray(batch.courses) && batch.courses.length) {
    const names = batch.courses
      .map((c) => (typeof c === "object" ? c.courseName : null))
      .filter(Boolean);
    if (names.length) return names;
  }
  if (batch.course?.courseName) return [batch.course.courseName];
  return [];
};

export const formatBatchCourseNames = (batch) => {
  const names = getBatchCourseNames(batch);
  return names.length ? names.join(", ") : "—";
};

export const batchHasCourse = (batch, courseId) => {
  if (!courseId) return true;
  return getBatchCourseIds(batch).includes(String(courseId));
};

export const emptyBatchForm = () => ({
  name: "",
  courseIds: [],
  daysOfWeek: [],
  classTiming: { startTime: "", endTime: "", timezone: "Asia/Kolkata" },
  meetLink: "",
  startDate: "",
  endDate: "",
  status: "active",
  trainers: [],
  students: [],
});

export const hydrateBatchForm = (batch) => ({
  name: batch?.name || "",
  courseIds: getBatchCourseIds(batch),
  daysOfWeek: batch?.daysOfWeek || [],
  classTiming: {
    startTime: batch?.classTiming?.startTime || "",
    endTime: batch?.classTiming?.endTime || "",
    timezone: batch?.classTiming?.timezone || "Asia/Kolkata",
  },
  meetLink: batch?.meetLink || "",
  startDate: batch?.startDate ? String(batch.startDate).split("T")[0] : "",
  endDate: batch?.endDate ? String(batch.endDate).split("T")[0] : "",
  status: batch?.status || "active",
  trainers:
    batch?.trainers?.map((t) => ({
      trainer: String(t.trainer?._id || t.trainer || ""),
      assignedModules: t.assignedModules || [],
      fromDate: t.fromDate ? String(t.fromDate).split("T")[0] : "",
      toDate: t.toDate ? String(t.toDate).split("T")[0] : "",
      isCurrent: t.isCurrent !== undefined ? t.isCurrent : true,
    })) || [],
  students: (batch?.students || [])
    .map((s) => String(s?._id || s))
    .filter(Boolean),
});

export const emptyTrainerRow = () => ({
  trainer: "",
  assignedModules: [],
  fromDate: "",
  toDate: "",
  isCurrent: true,
});

const cleanOptionalDate = (value) => {
  if (value == null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

export const toBatchApiPayload = (
  batchData,
  { includeStatus = true, includeStudents = false } = {}
) => {
  const courseIds = (batchData.courseIds || []).map(String).filter(Boolean);
  const payload = {
    name: batchData.name,
    course: courseIds[0],
    courses: courseIds,
    daysOfWeek: batchData.daysOfWeek,
    classTiming: {
      startTime: batchData.classTiming?.startTime || "",
      endTime: batchData.classTiming?.endTime || "",
      timezone: "Asia/Kolkata",
    },
    meetLink: batchData.meetLink,
    startDate: cleanOptionalDate(batchData.startDate),
    endDate: cleanOptionalDate(batchData.endDate),
    trainers: (batchData.trainers || [])
      .filter((t) => t?.trainer)
      .map((t) => {
        const row = {
          trainer: String(t.trainer),
          assignedModules: Array.isArray(t.assignedModules)
            ? t.assignedModules.map(Number).filter((n) => Number.isInteger(n) && n >= 0)
            : [],
          isCurrent: t.isCurrent !== undefined ? !!t.isCurrent : true,
        };
        // Trainer assignment uses the batch schedule once; extra trainer dates are not collected.
        const fromDate = cleanOptionalDate(batchData.startDate) || cleanOptionalDate(t.fromDate);
        const toDate = cleanOptionalDate(batchData.endDate) || cleanOptionalDate(t.toDate);
        if (fromDate) row.fromDate = fromDate;
        if (toDate) row.toDate = toDate;
        return row;
      }),
  };

  // Create + Edit both send the roster when includeStudents is true.
  if (includeStudents) {
    payload.students = [
      ...new Set((batchData.students || []).map((s) => String(s?._id || s)).filter(Boolean)),
    ];
  }

  // Create previously omitted status → schema defaulted to "upcoming", so trainer
  // Active Batches (active-only) never showed newly created batches.
  if (includeStatus) {
    payload.status = batchData.status || "active";
  }

  return payload;
};

export const isTrainerRole = (user) => {
  const role = (user?.role || "").toLowerCase();
  return role === "trainer" || role === "instructor";
};

export const isStudentRole = (user) =>
  String(user?.role || "").toLowerCase() === "student";
