import Batch from "../../models/Batch.js";
import User from "../../models/User.js";
import { googleApiRequest } from "../googleOAuth/http.js";
import { getOrganizerAccessToken } from "../googleOAuth/connections.js";

const MEET_BASE = "https://meet.googleapis.com/v2";

function trainerIdOf(entry) {
  return String(entry?.trainer?._id || entry?.trainer || "");
}

async function listSpaceMembers(accessToken, spaceName) {
  const data = await googleApiRequest(
    accessToken,
    "GET",
    `${MEET_BASE}/${spaceName}/members`,
    { params: { pageSize: 100 } }
  );
  return data.members || [];
}

async function createCohost(accessToken, spaceName, email) {
  return googleApiRequest(accessToken, "POST", `${MEET_BASE}/${spaceName}/members`, {
    data: { email, role: "COHOST" },
  });
}

/**
 * Assign batch trainers as Meet co-hosts using their Progz login email.
 * Extra Google Connect is not required.
 */
export async function syncBatchMeetCohosts(batchDoc) {
  const batch = batchDoc?._id
    ? batchDoc
    : await Batch.findById(batchDoc);
  if (!batch?.meetSpaceName) {
    return { assigned: 0, skipped: "no_space" };
  }

  const accessToken = await getOrganizerAccessToken();
  if (!accessToken) {
    return { assigned: 0, skipped: "organizer_not_connected" };
  }

  const trainerIds = (batch.trainers || []).map(trainerIdOf).filter(Boolean);
  if (!trainerIds.length) {
    return { assigned: 0, skipped: "no_trainers" };
  }

  const trainers = await User.find({ _id: { $in: trainerIds } })
    .select("_id email")
    .lean();
  const emailByTrainer = new Map(
    trainers.map((trainer) => [
      String(trainer._id),
      String(trainer.email || "").trim().toLowerCase(),
    ])
  );

  let existingMembers = [];
  try {
    existingMembers = await listSpaceMembers(accessToken, batch.meetSpaceName);
  } catch (error) {
    console.warn("Meet co-host list failed:", error.message || error);
  }
  const existingEmails = new Set(
    existingMembers.map((m) => String(m.email || "").toLowerCase()).filter(Boolean)
  );

  const results = [];
  for (const trainerId of trainerIds) {
    const email = emailByTrainer.get(trainerId);
    if (!email) {
      results.push({ trainerId, status: "missing_login_email" });
      continue;
    }
    if (existingEmails.has(email)) {
      results.push({ trainerId, email, status: "already_assigned" });
      continue;
    }

    try {
      const member = await createCohost(accessToken, batch.meetSpaceName, email);
      existingEmails.add(email);
      results.push({
        trainerId,
        email,
        status: "assigned",
        memberName: member?.name || null,
      });
    } catch (error) {
      const already =
        error.status === 409 ||
        /already exists|ALREADY_EXISTS/i.test(error.message || "");
      results.push({
        trainerId,
        email,
        status: already ? "already_assigned" : "error",
        error: already ? null : error.message,
      });
      if (!already) {
        console.warn(`Meet co-host assign failed for ${email}:`, error.message || error);
      }
    }
  }

  batch.meetCohosts = results
    .filter((row) => row.email)
    .map((row) => ({
      trainer: row.trainerId,
      googleEmail: row.email,
      memberName: row.memberName || null,
      status: row.status,
      assignedAt: new Date(),
    }));
  if (typeof batch.save === "function") {
    await batch.save();
  }

  return {
    assigned: results.filter((r) => r.status === "assigned" || r.status === "already_assigned").length,
    results,
  };
}

export async function backfillExistingMeetCohosts() {
  const batches = await Batch.find({
    meetSpaceName: { $nin: [null, ""] },
  });
  let assigned = 0;
  for (const batch of batches) {
    const result = await syncBatchMeetCohosts(batch);
    assigned += result.assigned || 0;
  }
  return { batches: batches.length, assigned };
}

export async function syncCohostsForTrainer(trainerUserId) {
  const trainer = await User.findById(trainerUserId).select("_id role").lean();
  if (!trainer) return { batches: 0 };

  const batches = await Batch.find({
    "trainers.trainer": trainerUserId,
    meetSpaceName: { $nin: [null, ""] },
  });

  let assigned = 0;
  for (const batch of batches) {
    const result = await syncBatchMeetCohosts(batch);
    assigned += result.assigned || 0;
  }
  return { batches: batches.length, assigned };
}
