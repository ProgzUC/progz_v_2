import Batch from "../../models/Batch.js";
import ClassSession from "../../models/ClassSession.js";
import {
  adminCanManageMeetSpace,
  configureAdminMeetSpace,
  createMeetSpace,
  getMeetSpace,
  isOrganizerMeetReady,
  parseMeetingCodeFromLink,
  runWithMeetUser,
} from "./client.js";
import { createSpaceEventSubscription } from "./events.js";
import {
  findOrganizerConnection,
  preferredOrganizerEmail,
} from "../googleOAuth/connections.js";
import { hasMeetDriveScopes } from "../googleOAuth/scopes.js";
import { syncBatchMeetCohosts } from "./cohost.js";

async function resolveExistingSpace(batch) {
  if (batch.meetSpaceName) return batch.meetSpaceName;
  const code = batch.meetingCode || parseMeetingCodeFromLink(batch.meetLink);
  if (!code) return null;
  if (!(await isOrganizerMeetReady())) return null;
  try {
    const organizer = await findOrganizerConnection();
    const space = await runWithMeetUser(organizer?.user, () => getMeetSpace(code));
    if (!space?.name) return null;
    batch.meetSpaceName = space.name;
    batch.meetingCode =
      space.meetingCode || space.meeting_code || batch.meetingCode || code;
    return space.name;
  } catch (error) {
    console.warn(
      "Could not resolve Meet space for existing link:",
      error.message || error
    );
    return null;
  }
}

async function organizerSkipReason() {
  const organizer = await findOrganizerConnection();
  if (!organizer) return "organizer_google_not_connected";
  if (!hasMeetDriveScopes(organizer.scopes || [])) {
    return "organizer_google_scopes_missing";
  }
  return "organizer_google_not_connected";
}

async function batchHasLiveSession(batchId) {
  if (!batchId) return false;
  const live = await ClassSession.findOne({
    batch: batchId,
    endTime: null,
  })
    .select("_id")
    .lean();
  return Boolean(live);
}

async function adminOwnsBatchMeet(batch) {
  const organizerEmail = preferredOrganizerEmail();
  const currentOrganizer = String(batch.meetOrganizerEmail || "")
    .trim()
    .toLowerCase();
  if (currentOrganizer && currentOrganizer !== organizerEmail) {
    return false;
  }

  const spaceName = await resolveExistingSpace(batch);
  if (!spaceName) return false;

  const organizer = await findOrganizerConnection();
  return runWithMeetUser(organizer?.user, () => adminCanManageMeetSpace(spaceName));
}

async function createAdminMeetOnBatch(batch) {
  const organizer = await findOrganizerConnection();
  const space = await runWithMeetUser(organizer.user, () =>
    createMeetSpace({
      displayName: batch.name ? `Progz — ${batch.name}` : "Progz class",
    })
  );
  if (!space?.meetingUri) {
    return { created: false, error: "create_space_returned_no_uri" };
  }

  batch.meetLink = space.meetingUri;
  batch.meetSpaceName = space.spaceName || null;
  batch.meetingCode = space.meetingCode || parseMeetingCodeFromLink(space.meetingUri);
  batch.meetOrganizerEmail = space.organizerEmail || organizer.googleEmail || null;
  batch.meetHostUser = organizer.user || null;
  batch.meetCohosts = [];

  const events = await createSpaceEventSubscription({
    meetSpaceName: batch.meetSpaceName,
    batchId: batch._id,
  });
  const cohosts = await syncBatchMeetCohosts(batch);
  return { created: true, events, cohosts };
}

async function finalizeAdminMeet(batch) {
  const organizer = await findOrganizerConnection();
  if (batch.meetSpaceName) {
    await runWithMeetUser(organizer?.user, () =>
      configureAdminMeetSpace(batch.meetSpaceName)
    );
  }
  const events = batch.meetSpaceName
    ? await createSpaceEventSubscription({
        meetSpaceName: batch.meetSpaceName,
        batchId: batch._id,
      })
    : null;
  const cohosts = batch.meetSpaceName ? await syncBatchMeetCohosts(batch) : null;
  return { events, cohosts };
}

/**
 * Create or repair the batch Meet with the admin organizer.
 * Unmanaged / trainer-owned links are replaced so co-host and recording can work.
 * A live class keeps its current link until the session ends.
 */
export async function ensureBatchMeetLink(batch) {
  if (!batch) return { created: false, skipped: "no_batch" };

  if (!(await isOrganizerMeetReady())) {
    const existing = String(batch.meetLink || "").trim();
    if (existing) {
      if (!batch.meetingCode) {
        batch.meetingCode = parseMeetingCodeFromLink(existing);
      }
      return { created: false, skipped: "already_has_link" };
    }
    return { created: false, skipped: await organizerSkipReason() };
  }

  const existing = String(batch.meetLink || "").trim();
  if (existing) {
    if (!batch.meetingCode) {
      batch.meetingCode = parseMeetingCodeFromLink(existing);
    }

    const owned = await adminOwnsBatchMeet(batch);
    if (owned) {
      const ready = await finalizeAdminMeet(batch);
      return { created: false, skipped: "already_has_link", ...ready };
    }

    if (await batchHasLiveSession(batch._id)) {
      return { created: false, skipped: "live_session_keeps_current_link" };
    }

    batch.meetLink = "";
    batch.meetSpaceName = null;
    batch.meetingCode = null;
    batch.meetOrganizerEmail = null;
    batch.meetHostUser = null;
    batch.meetCohosts = [];
  }

  try {
    return await createAdminMeetOnBatch(batch);
  } catch (error) {
    console.error("ensureBatchMeetLink failed:", error.message || error);
    return { created: false, error: error.message || "create_space_failed" };
  }
}

/** Create or repair Meet links for every batch using the admin organizer. */
export async function backfillMissingBatchMeetLinks() {
  if (!(await isOrganizerMeetReady())) return [];

  const batches = await Batch.find({});
  const results = [];
  for (const batch of batches) {
    const meet = await ensureBatchMeetLink(batch);
    if (meet.created || batch.isModified()) {
      await batch.save();
    }
    results.push({ batchId: String(batch._id), name: batch.name, ...meet });
  }
  return results;
}
