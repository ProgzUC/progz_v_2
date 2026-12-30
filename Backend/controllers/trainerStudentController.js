import crypto from "crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import PendingUser from "../models/PendingUser.js";
import Batch from "../models/Batch.js";
import { sendError } from "../utils/apiError.js";
import { isBatchTrainer } from "../utils/authorizationHelpers.js";
import { notifyRegistrationPending } from "../services/notificationService.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OPEN_STATUSES = ["rejected", "cancelled", "approved"];

const tempPassword = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(10);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
};

const requestView = (doc) => ({
  id: doc._id,
  name: doc.name || "",
  email: doc.email,
  phone: doc.phone || "",
  batchId: doc.requestedBatch || null,
  batchName: doc.requestedBatchName || "",
  status: doc.status === "pending" || !doc.status ? "pending" : doc.status,
  requestedAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const listTrainerStudentRequests = async (req, res) => {
  try {
    const requests = await PendingUser.find({ requestedBy: req.user.id })
      .sort({ createdAt: -1 })
      .select("-password")
      .lean();
    res.json({ requests: requests.map(requestView) });
  } catch (error) {
    res.status(500).json({ msg: error.message });
  }
};

export const createTrainerStudentRequest = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const phone = String(req.body?.phone || "").trim();
    const batchId = String(req.body?.batchId || "").trim();

    if (name.length < 2) return sendError(res, 400, "Student name is required");
    if (!EMAIL_RE.test(email)) return sendError(res, 400, "Enter a valid email address");
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) {
      return sendError(res, 400, "Enter a valid phone number");
    }

    const trainer = await User.findById(req.user.id).select("name").lean();
    if (!trainer) return sendError(res, 401, "Trainer not found");

    let batch = null;
    if (batchId) {
      batch = await Batch.findById(batchId).select("name trainers").lean();
      if (!batch || !isBatchTrainer(batch, String(req.user.id))) {
        return sendError(res, 403, "You can only request a batch you teach");
      }
    }

    const existingUser = await User.findOne({ email }).select("_id role").lean();
    if (existingUser) {
      return sendError(
        res,
        400,
        existingUser.role === "student"
          ? "This student already has an account. Ask the admin to add them to your batch."
          : "This email already belongs to an account"
      );
    }

    const existingPending = await PendingUser.findOne({ email });
    if (existingPending && !OPEN_STATUSES.includes(existingPending.status)) {
      return sendError(res, 400, "A registration for this email is already waiting for admin approval");
    }
    if (existingPending) await PendingUser.findByIdAndDelete(existingPending._id);

    const password = tempPassword();
    const pending = await PendingUser.create({
      name,
      email,
      phone: phone || undefined,
      password: await bcrypt.hash(password, 10),
      role: "student",
      source: "trainer",
      status: "pending",
      enrolledCourses: [],
      requestedBy: req.user.id,
      requestedByName: trainer.name || "Trainer",
      requestedBatch: batch?._id || null,
      requestedBatchName: batch?.name || "",
    });

    notifyRegistrationPending(pending);

    res.status(201).json({
      msg: "Student request sent. The student can sign in after the admin approves.",
      request: requestView(pending),
      temporaryPassword: password,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return sendError(res, 400, "A registration for this email is already waiting for admin approval");
    }
    res.status(500).json({ msg: error.message });
  }
};

export const cancelTrainerStudentRequest = async (req, res) => {
  try {
    const pending = await PendingUser.findOne({
      _id: req.params.id,
      requestedBy: req.user.id,
    });
    if (!pending) return sendError(res, 404, "Student request not found");
    if (pending.status && pending.status !== "pending") {
      return sendError(res, 400, "Only a request that is still waiting can be cancelled");
    }

    pending.status = "cancelled";
    await pending.save();
    res.json({ msg: "Student request cancelled", request: requestView(pending) });
  } catch (error) {
    res.status(500).json({ msg: error.message });
  }
};
