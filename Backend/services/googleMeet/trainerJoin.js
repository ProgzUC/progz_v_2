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

  if (batch?.meetSpaceName && (await isOrganizerMeetReady())) {
    const organizer = await findOrganizerConnection();
    try {
      await runWithMeetUser(organizer?.user, () =>
        openMeetForJoinWithoutHost(batch.meetSpaceName)
      );
    } catch (error) {
      console.warn("Could not prepare admin Meet for co-host:", error.message || error);
    }
    const liveBatch = await Batch.findById(batch._id);
    if (liveBatch) await syncBatchMeetCohosts(liveBatch);
  }

  return {
    ok: true,
    googleEmail: loginEmail,
    meetLink: withMeetAuthUser(batch.meetLink, loginEmail),
  };
}
