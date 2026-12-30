import Batch from "../models/Batch.js";
import PendingUser from "../models/PendingUser.js";
import { enrollStudentIntoCourses } from "./batchEnrollment.js";
import { getBatchCourseIds } from "./batchCourses.js";
import { isBatchTrainer } from "./authorizationHelpers.js";
import { notifyQuiet, NOTIFICATION_TYPES } from "../services/notificationService.js";

const TRAINER_ONLY_FIELDS = ["requestedBy", "requestedByName", "requestedBatch", "requestedBatchName"];

/** Pending-user fields that belong to the trainer request, not to the approved account. */
export const stripTrainerRequestFields = (userData) => {
  for (const field of TRAINER_ONLY_FIELDS) delete userData[field];
  return userData;
};

/**
 * After an admin approves a trainer's student request: tell the trainer and,
 * when the trainer still teaches the requested batch, enroll the student there.
 */
export async function settleTrainerStudentRequest(pendingUser, student) {
  if (!pendingUser?.requestedBy || !student?._id) return;

  let enrolledBatchName = "";
  if (pendingUser.requestedBatch) {
    try {
      const batch = await Batch.findById(pendingUser.requestedBatch);
      if (batch && isBatchTrainer(batch, String(pendingUser.requestedBy))) {
        const already = (batch.students || []).some((id) => String(id) === String(student._id));
        if (!already) {
          batch.students.push(student._id);
          await batch.save();
        }
        await enrollStudentIntoCourses(student, batch._id, getBatchCourseIds(batch));
        enrolledBatchName = batch.name;
      }
    } catch (err) {
      console.error("Trainer student request enrollment failed", err);
    }
  }

  notifyQuiet({
    userIds: [pendingUser.requestedBy],
    type: NOTIFICATION_TYPES.APPROVAL,
    title: "Student request approved",
    body: `${student.name || student.email} was approved by the admin${
      enrolledBatchName ? ` and added to ${enrolledBatchName}` : ""
    }.`,
    link: "/trainer-dashboard/students",
    metadata: { studentId: String(student._id), email: student.email },
  });
}

/** Close a pending record after some other admin path has activated the account. */
export async function closeTrainerStudentRequest(pendingUser, student) {
  if (!pendingUser) return;
  if (pendingUser.requestedBy) {
    if (pendingUser.status === "pending" || !pendingUser.status) {
      pendingUser.status = "approved";
      await pendingUser.save();
      await settleTrainerStudentRequest(pendingUser, student);
    }
    return;
  }
  await PendingUser.findByIdAndDelete(pendingUser._id);
}

export function notifyTrainerStudentRejected(pendingUser) {
  if (!pendingUser?.requestedBy) return;
  notifyQuiet({
    userIds: [pendingUser.requestedBy],
    type: NOTIFICATION_TYPES.REJECTION,
    title: "Student request rejected",
    body: `${pendingUser.name || pendingUser.email} was not approved by the admin.`,
    link: "/trainer-dashboard/students",
    metadata: { email: pendingUser.email },
  });
}
