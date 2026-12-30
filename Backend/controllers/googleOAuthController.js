import User from "../models/User.js";
import {
  buildGoogleAuthUrl,
  exchangeCodeForTokens,
  isGoogleOAuthClientConfigured,
  verifyOAuthState,
} from "../services/googleOAuth/client.js";
import {
  disconnectGoogleAccount,
  getConnectionForUser,
  publicConnection,
  saveGoogleConnection,
} from "../services/googleOAuth/connections.js";
import {
  backfillExistingMeetCohosts,
  backfillMissingBatchMeetLinks,
  ensureBatchMeetLink,
  syncBatchMeetCohosts,
  syncCohostsForTrainer,
} from "../services/googleMeet/index.js";
import Batch from "../models/Batch.js";
import { canManageBatch, denyAccess } from "../utils/authorizationHelpers.js";

function frontendBase() {
  return String(process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
}

function safeReturnPath(role, requested) {
  const fallback =
    role === "admin" ? "/admin/settings?section=google" : "/trainer-dashboard/profile";
  const raw = String(requested || "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (role === "admin" && raw.startsWith("/admin")) return raw;
  if (role === "trainer" && raw.startsWith("/trainer-dashboard")) return raw;
  return fallback;
}

function normalizeStaffRole(role) {
  const value = String(role || "").toLowerCase();
  if (value === "instructor") return "trainer";
  return value;
}

export async function getGoogleOAuthStatus(req, res) {
  try {
    const connection = await getConnectionForUser(req.user.id);
    res.json({
      configured: isGoogleOAuthClientConfigured(),
      ...publicConnection(connection),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to load Google connection" });
  }
}

export async function startGoogleOAuth(req, res) {
  try {
    if (!isGoogleOAuthClientConfigured()) {
      return res.status(503).json({ message: "Google OAuth is not configured on the server" });
    }
    const role = normalizeStaffRole(req.user.role);
    if (!["admin", "trainer"].includes(role)) {
      return res.status(403).json({ message: "Only admin and trainer can connect Google" });
    }
    const returnTo = safeReturnPath(role, req.query.returnTo || req.body?.returnTo);
    const url = buildGoogleAuthUrl({
      userId: req.user.id,
      role,
      returnTo,
    });
    res.json({ url });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to start Google OAuth" });
  }
}

async function completeOAuth({ code, state }) {
  const decoded = verifyOAuthState(state);
  const user = await User.findById(decoded.uid).select("_id role");
  if (!user) {
    const err = new Error("User not found for Google OAuth state");
    err.status = 401;
    throw err;
  }
  const role = normalizeStaffRole(user.role);
  if (!["admin", "trainer"].includes(role)) {
    const err = new Error("Only admin and trainer can connect Google");
    err.status = 403;
    throw err;
  }

  const tokens = await exchangeCodeForTokens(code);
  const connection = await saveGoogleConnection({
    userId: user._id,
    role,
    tokens,
  });

  if (role === "admin") {
    await backfillMissingBatchMeetLinks();
    await backfillExistingMeetCohosts();
  }
  if (role === "trainer") {
    await syncCohostsForTrainer(user._id);
  }

  return {
    connection: publicConnection(connection),
    returnTo: safeReturnPath(role, decoded.returnTo),
  };
}

export async function exchangeGoogleOAuthCode(req, res) {
  try {
    const code = req.body?.code || req.query?.code;
    const state = req.body?.state || req.query?.state;
    if (!code || !state) {
      return res.status(400).json({ message: "code and state are required" });
    }
    const result = await completeOAuth({ code, state });
    res.json({ ok: true, ...result });
  } catch (error) {
    const status = error.status || 400;
    res.status(status).json({ message: error.message || "Google OAuth exchange failed" });
  }
}

export async function googleOAuthCallback(req, res) {
  const frontend = frontendBase();
  try {
    const { code, state, error } = req.query || {};
    if (error) {
      return res.redirect(`${frontend}/login?google=error`);
    }
    const result = await completeOAuth({ code, state });
    const join = result.returnTo.includes("?") ? "&" : "?";
    return res.redirect(`${frontend}${result.returnTo}${join}google=connected`);
  } catch (err) {
    console.error("Google OAuth callback failed:", err.message || err);
    return res.redirect(`${frontend}/login?google=error`);
  }
}

export async function disconnectGoogleOAuth(req, res) {
  try {
    await disconnectGoogleAccount(req.user.id);
    res.json({ ok: true, connected: false });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to disconnect Google" });
  }
}

export async function createBatchMeet(req, res) {
  try {
    const batch = await Batch.findById(req.params.batchId);
    if (!batch) return res.status(404).json({ message: "Batch not found" });
    if (!canManageBatch(req, batch)) {
      return denyAccess(res, "You do not have permission to create a meeting for this batch");
    }

    const result = await ensureBatchMeetLink(batch);
    await batch.save();
    if (batch.meetSpaceName) {
      await syncBatchMeetCohosts(batch);
    }

    const fresh = await Batch.findById(batch._id).lean();
    if (!fresh?.meetLink) {
      return res.status(400).json({
        message:
          result.skipped === "organizer_google_scopes_missing"
            ? "Reconnect the admin Google account and allow Meet + Drive access."
            : result.error ||
              "Could not create Google Meet. Connect the admin Google account first.",
        meet: result,
      });
    }

    res.json({
      msg: result.created ? "Google Meet created" : "Google Meet already exists",
      meetLink: fresh.meetLink,
      meetSpaceName: fresh.meetSpaceName,
      meetingCode: fresh.meetingCode,
      meetOrganizerEmail: fresh.meetOrganizerEmail,
      meetCohosts: fresh.meetCohosts || [],
      meet: result,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to create Google Meet" });
  }
}
