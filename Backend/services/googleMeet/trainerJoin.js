import Batch from "../../models/Batch.js";
import User from "../../models/User.js";
import { isOrganizerMeetReady, openMeetForJoinWithoutHost, runWithMeetUser } from "./client.js";
import { findOrganizerConnection } from "../googleOAuth/connections.js";
import { syncBatchMeetCohosts } from "./cohost.js";

export function withMeetAuthUser(meetLink, email) {
  const raw = String(meetLink || "").trim();
  const account = String(email || "").trim();
  if (!raw || !account) return raw;
  try {
    const url = new URL(raw);
    url.searchParams.set("authuser", account);
    return url.toString();
  } catch {
    return raw;
  }
}

/**
 * Admin host never joins. Assign the trainer as co-host from their Progz
 * login email, open the Meet so class can start without the host, and
 * return a trainer-account join URL. Extra Google Connect is not required.
 */
export async function prepareTrainerCohostJoin(batch, trainerUserId) {
  const trainer = await User.findById(trainerUserId).select("email").lean();
  const loginEmail = String(trainer?.email || "").trim().toLowerCase();
  if (!loginEmail) {
    return {
      ok: false,
      code: "trainer_login_email_missing",
      message: "Trainer login email is missing. Start Class again after login.",
    };
  }

  const liveBatch = batch?._id ? await Batch.findById(batch._id) : null;
  const meetLink = liveBatch?.meetLink || batch?.meetLink;
  const spaceName = liveBatch?.meetSpaceName || batch?.meetSpaceName;

  if (spaceName && (await isOrganizerMeetReady())) {
    const organizer = await findOrganizerConnection();
    try {
      await runWithMeetUser(organizer?.user, () =>
        openMeetForJoinWithoutHost(spaceName)
      );
    } catch (error) {
      console.warn("Could not prepare admin Meet for co-host:", error.message || error);
    }
    const sync = liveBatch ? await syncBatchMeetCohosts(liveBatch) : { results: [] };
    const mine = (sync.results || []).find(
      (row) => String(row.trainerId) === String(trainerUserId)
    );
    const assigned = ["assigned", "already_assigned"].includes(mine?.status);
    if (!assigned) {
      return {
        ok: false,
        code: "trainer_cohost_failed",
        message:
          mine?.error ||
          "Could not make you a Meet co-host with your login email. Ask admin to repair Google Meet access, then Start Class again.",
      };
    }
  }

  return {
    ok: true,
    googleEmail: loginEmail,
    meetLink: withMeetAuthUser(meetLink, loginEmail),
  };
}
