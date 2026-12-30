import { batchHasCourse } from "./studentRoster.js";

function sameId(left, right) {
    return String(left?._id || left || "") === String(right?._id || right || "");
}

/** Student is on the batch roster and the batch still includes this course. */
export function isProperlyEnrolled(studentId, courseId, batch) {
    if (!studentId || !courseId || !batch) return false;
    const onRoster = (batch.students || []).some((student) => sameId(student, studentId));
    if (!onRoster) return false;

    return batchHasCourse(batch, courseId);
}

export function isOnBatchRoster(studentId, batch) {
    if (!studentId || !batch) return false;
    return (batch.students || []).some((student) => sameId(student, studentId));
}
