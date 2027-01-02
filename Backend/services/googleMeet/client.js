/**
 * Google Meet REST client (Meet API v2).
 * Primary auth: admin Google organizer account.
 * Optional fallback: service account + domain-wide delegation.
 */
import { AsyncLocalStorage } from "async_hooks";
import { JWT } from "google-auth-library";
import axios from "axios";
import {
  findOrganizerConnection,
  getAccessTokenForUser,
  getConnectionForUser,
  getOrganizerAccessToken,
} from "../googleOAuth/connections.js";
import { isGoogleOAuthClientConfigured } from "../googleOAuth/client.js";
import { hasMeetDriveScopes } from "../googleOAuth/scopes.js";

const MEET_SCOPE = "https://www.googleapis.com/auth/meetings.space.created";
const MEET_READONLY_SCOPE = "https://www.googleapis.com/auth/meetings.space.readonly";
const DRIVE_MEET_READONLY = "https://www.googleapis.com/auth/drive.meet.readonly";
const BASE = "https://meet.googleapis.com/v2";

const meetAuthStore = new AsyncLocalStorage();

function normalizePrivateKey(key) {
  if (!key) return "";
  return String(key).replace(/\\n/g, "\n").trim();
}

export function runWithMeetUser(userId, fn) {
  return meetAuthStore.run({ userId: userId ? String(userId) : null }, fn);
}

export function getMeetAuthUserId() {
  return meetAuthStore.getStore()?.userId || null;
}

export function isGoogleMeetConfigured() {
  if (String(process.env.GOOGLE_MEET_ENABLED || "").toLowerCase() === "false") {
    return false;
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = normalizePrivateKey(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);
  const delegated = process.env.GOOGLE_MEET_DELEGATED_USER;
  return Boolean(email && key && delegated);
}

export async function isOrganizerMeetReady() {
  if (!isGoogleOAuthClientConfigured()) return false;
  const connection = await findOrganizerConnection();
  return (
    connection?.status === "connected" &&
    hasMeetDriveScopes(connection.scopes || [])
  );
}

export async function isTrainerMeetReady(userId) {
  if (!userId || !isGoogleOAuthClientConfigured()) return false;
  const connection = await getConnectionForUser(userId);
  return connection?.status === "connected" && Boolean(connection.googleEmail);
}

export async function isMeetApiAvailable() {
  if (await isOrganizerMeetReady()) return true;
  return isGoogleMeetConfigured();
}

async function getServiceAccountAccessToken() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);
  const subject = process.env.GOOGLE_MEET_DELEGATED_USER;

  const jwt = new JWT({
    email: clientEmail,
    key: privateKey,
    scopes: [MEET_SCOPE, MEET_READONLY_SCOPE, DRIVE_MEET_READONLY],
    subject,
  });

  const tokens = await jwt.authorize();
  if (!tokens?.access_token) {
    throw new Error("Google Meet: failed to obtain access token");
  }
  return tokens.access_token;
}

async function getAccessToken() {
  const userId = getMeetAuthUserId();
  if (userId) {
    const connection = await getConnectionForUser(userId);
    if (!connection || connection.status !== "connected") {
      const err = new Error("Google account is not connected");
      err.code = "GOOGLE_NOT_CONNECTED";
      throw err;
    }
    const token = await getAccessTokenForUser(userId);
    if (token) return token;
  }

  const organizerToken = await getOrganizerAccessToken();
  if (organizerToken) return organizerToken;

  if (isGoogleMeetConfigured()) {
    return getServiceAccountAccessToken();
  }

  const err = new Error("Connect the admin Google account first");
  err.code = "ORGANIZER_GOOGLE_NOT_CONNECTED";
  throw err;
}

async function meetRequest(method, path, { params, data } = {}) {
  const token = await getAccessToken();
  const url = path.startsWith("http") ? path : `${BASE}/${path.replace(/^\//, "")}`;

  try {
    const res = await axios({
      method,
      url,
      params,
      data,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });
    return res.data;
  } catch (error) {
    const status = error.response?.status;
    const body = error.response?.data;
    const message =
      body?.error?.message ||
      body?.message ||
      error.message ||
      "Google Meet API request failed";
    const err = new Error(message);
    err.code = error.code || "MEET_API_ERROR";
    err.status = status;
    err.details = body;
    throw err;
  }
}

const ARTIFACT_CONFIG = {
  recordingConfig: {
    autoRecordingGeneration: "ON",
  },
  transcriptionConfig: {
    autoTranscriptionGeneration: "ON",
  },
};

/**
 * Class Meet must stay moderated so the trainer can be co-host, but every
 * participant has to join as a contributor. View-only / moderated-contributor
 * join blocks microphone and camera, so student and trainer cannot hear each other.
 */
const CLASS_MODERATION_RESTRICTIONS = {
  chatRestriction: "NO_RESTRICTION",
  reactionRestriction: "NO_RESTRICTION",
  presentRestriction: "NO_RESTRICTION",
  defaultJoinAsViewerType: "OFF",
};

const CLASS_ACCESS_CONFIG = {
  accessType: "OPEN",
  entryPointAccess: "ALL",
  moderation: "ON",
  moderationRestrictions: CLASS_MODERATION_RESTRICTIONS,
};

const CLASS_ACCESS_MASK =
  "config.accessType,config.entryPointAccess,config.moderation,config.moderationRestrictions.chatRestriction,config.moderationRestrictions.reactionRestriction,config.moderationRestrictions.presentRestriction,config.moderationRestrictions.defaultJoinAsViewerType";

function formatMeetSpace(space, connection, userId) {
  return {
    meetingUri: space.meetingUri || space.meeting_uri,
    meetingCode: space.meetingCode || space.meeting_code,
    spaceName: space.name,
    organizerEmail:
      connection?.googleEmail || process.env.GOOGLE_MEET_DELEGATED_USER || null,
    hostUserId: userId,
  };
}

/**
 * Create a Meet space owned by the admin organizer account.
 * Auto-record is attempted first; if the Workspace account cannot set artifacts,
 * class start still proceeds and the host/co-host can record manually.
 */
export async function createMeetSpace({ displayName } = {}) {
  void displayName;
  // OPEN so trainer co-host and students can join even when admin host never enters.
  const configs = [
    {
      ...CLASS_ACCESS_CONFIG,
      artifactConfig: ARTIFACT_CONFIG,
    },
    {
      accessType: "OPEN",
      entryPointAccess: "ALL",
      moderation: "ON",
      artifactConfig: ARTIFACT_CONFIG,
    },
    {
      accessType: "OPEN",
      entryPointAccess: "ALL",
      artifactConfig: ARTIFACT_CONFIG,
    },
    {
      ...CLASS_ACCESS_CONFIG,
    },
    {
      accessType: "OPEN",
      entryPointAccess: "ALL",
      moderation: "ON",
    },
    {
      accessType: "OPEN",
      entryPointAccess: "ALL",
    },
    {
      accessType: "TRUSTED",
      entryPointAccess: "ALL",
      moderation: "ON",
      moderationRestrictions: CLASS_MODERATION_RESTRICTIONS,
    },
  ];

  let lastError = null;
  let space = null;
  for (const config of configs) {
    try {
      space = await meetRequest("POST", "spaces", { data: { config } });
      break;
    } catch (error) {
      lastError = error;
      if (error.status && error.status !== 400 && error.status !== 403) {
        throw error;
      }
    }
  }
  if (!space) throw lastError || new Error("Google Meet space create failed");

  const configured = await configureAdminMeetSpace(space.name);
  const organizer = await findOrganizerConnection();
  return formatMeetSpace(configured || space, organizer, organizer?.user || getMeetAuthUserId());
}

function spaceId(spaceName) {
  const raw = String(spaceName || "").trim();
  if (!raw) return "";
  return raw.startsWith("spaces/") ? raw.slice("spaces/".length) : raw;
}

async function patchMeetAccess(id, { updateMask, config }) {
  return meetRequest("PATCH", `spaces/${id}`, {
    params: { updateMask },
    data: { config },
  });
}

/** Admin-owned class Meet: anyone with link can join as a speaker, co-host can manage, auto-record ON. */
export async function configureAdminMeetSpace(spaceName) {
  const id = spaceId(spaceName);
  if (!id) return null;

  let space = null;
  try {
    space = await patchMeetAccess(id, {
      updateMask: CLASS_ACCESS_MASK,
      config: CLASS_ACCESS_CONFIG,
    });
  } catch (error) {
    console.warn("Could not open Meet contributor access:", error.message || error);
    try {
      space = await patchMeetAccess(id, {
        updateMask:
          "config.accessType,config.entryPointAccess,config.moderation,config.moderationRestrictions.defaultJoinAsViewerType",
        config: {
          accessType: "OPEN",
          entryPointAccess: "ALL",
          moderation: "ON",
          moderationRestrictions: { defaultJoinAsViewerType: "OFF" },
        },
      });
    } catch (fallbackError) {
      console.warn("Could not turn off Meet view-only join:", fallbackError.message || fallbackError);
      try {
        space = await patchMeetAccess(id, {
          updateMask: "config.accessType,config.entryPointAccess,config.moderation",
          config: {
            accessType: "OPEN",
            entryPointAccess: "ALL",
            moderation: "ON",
          },
        });
      } catch (legacyError) {
        console.warn("Could not open Meet access:", legacyError.message || legacyError);
      }
    }
  }

  try {
    space = await meetRequest("PATCH", `spaces/${id}`, {
      params: {
        updateMask:
          "config.artifactConfig.recordingConfig.autoRecordingGeneration,config.artifactConfig.transcriptionConfig.autoTranscriptionGeneration",
      },
      data: {
        config: {
          artifactConfig: {
            recordingConfig: { autoRecordingGeneration: "ON" },
            transcriptionConfig: { autoTranscriptionGeneration: "ON" },
          },
        },
      },
    });
  } catch (error) {
    console.warn("Could not enable Meet auto-recording:", error.message || error);
    if (error.status === 403) throw error;
  }

  return space;
}

export async function adminCanManageMeetSpace(spaceName) {
  const id = spaceId(spaceName);
  if (!id) return false;
  try {
    await meetRequest("PATCH", `spaces/${id}`, {
      params: {
        updateMask: "config.artifactConfig.recordingConfig.autoRecordingGeneration",
      },
      data: {
        config: {
          artifactConfig: {
            recordingConfig: { autoRecordingGeneration: "ON" },
          },
        },
      },
    });
    return true;
  } catch (error) {
    if (error.status === 403 || error.status === 404) return false;
    console.warn("Meet manage check failed:", error.message || error);
    return false;
  }
}

/** Let co-host and students join without waiting for the admin host. */
export async function openMeetForJoinWithoutHost(spaceName) {
  return configureAdminMeetSpace(spaceName);
}

/** GET spaces/{space} or spaces/{meetingCode} */
export async function getMeetSpace(spaceNameOrCode) {
  const raw = String(spaceNameOrCode || "").trim();
  if (!raw) return null;
  const id = raw.startsWith("spaces/") ? raw.slice("spaces/".length) : raw;
  return meetRequest("GET", `spaces/${id}`);
}

/** Kick everyone out of the current Meet conference when the trainer ends class. */
export async function endActiveMeetConference(spaceName) {
  const id = spaceId(spaceName);
  if (!id) return { ended: false, skipped: "no_space" };
  try {
    await meetRequest("POST", `spaces/${id}:endActiveConference`, { data: {} });
    return { ended: true };
  } catch (error) {
    const message = String(error.message || "");
    if (
      error.status === 400 ||
      error.status === 404 ||
      /no active conference|FAILED_PRECONDITION|not found/i.test(message)
    ) {
      return { ended: false, skipped: message || "no_active_conference" };
    }
    throw error;
  }
}

export async function listConferenceRecords({ spaceName, pageSize = 20 } = {}) {
  const params = { pageSize };
  if (spaceName) {
    params.filter = `space.name="${spaceName}"`;
  }
  const data = await meetRequest("GET", "conferenceRecords", { params });
  return data.conferenceRecords || data.conference_records || [];
}

export async function listParticipants(conferenceRecordName) {
  const data = await meetRequest("GET", `${conferenceRecordName}/participants`, {
    params: { pageSize: 100 },
  });
  return data.participants || [];
}

export async function listParticipantSessions(participantName) {
  const data = await meetRequest("GET", `${participantName}/participantSessions`, {
    params: { pageSize: 100 },
  });
  return data.participantSessions || data.participant_sessions || [];
}

export async function listConferenceRecordings(conferenceRecordName) {
  const data = await meetRequest("GET", `${conferenceRecordName}/recordings`, {
    params: { pageSize: 20 },
  });
  return data.recordings || [];
}

export function parseMeetingCodeFromLink(link) {
  const raw = String(link || "").trim();
  if (!raw) return null;
  const m = raw.match(/meet\.google\.com\/([a-z0-9-]+)/i);
  return m?.[1] || null;
}

export { meetRequest };
