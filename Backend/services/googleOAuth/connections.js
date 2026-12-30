import GoogleAccountConnection from "../../models/GoogleAccountConnection.js";
import { decryptSecret, encryptSecret } from "../../utils/googleTokenCrypto.js";
import {
  fetchGoogleUserInfo,
  refreshAccessToken,
} from "./client.js";
import { hasMeetDriveScopes } from "./scopes.js";

export function publicConnection(doc) {
  if (!doc) {
    return {
      connected: false,
      googleEmail: null,
      role: null,
      connectedAt: null,
      status: "disconnected",
    };
  }
  return {
    connected: doc.status === "connected",
    googleEmail: doc.googleEmail || null,
    role: doc.role || null,
    connectedAt: doc.connectedAt || doc.createdAt || null,
    status: doc.status || "connected",
    lastError: doc.lastError || null,
    needsReconnect:
      doc.role === "admin" &&
      doc.status === "connected" &&
      (!hasMeetDriveScopes(doc.scopes || []) ||
        String(doc.googleEmail || "").toLowerCase() !== preferredOrganizerEmail()),
    expectedOrganizerEmail:
      doc.role === "admin" ? preferredOrganizerEmail() : null,
  };
}

export async function getConnectionForUser(userId) {
  return GoogleAccountConnection.findOne({ user: userId });
}

export function preferredOrganizerEmail() {
  return String(
    process.env.GOOGLE_MEET_ORGANIZER_EMAIL ||
      process.env.ADMIN_EMAIL ||
      "admin@urbancode.in"
  )
    .trim()
    .toLowerCase();
}

export async function findOrganizerConnection() {
  const preferred = preferredOrganizerEmail();
  return GoogleAccountConnection.findOne({
    role: "admin",
    status: "connected",
    googleEmail: preferred,
  });
}

export async function saveGoogleConnection({
  userId,
  role,
  tokens,
}) {
  if (!tokens?.refresh_token && !tokens?.access_token) {
    throw new Error("Google did not return tokens");
  }

  const existing = await GoogleAccountConnection.findOne({ user: userId });
  const refreshToken = tokens.refresh_token
    ? tokens.refresh_token
    : existing
      ? decryptSecret(existing.refreshTokenEnc)
      : null;

  if (!refreshToken) {
    throw new Error("Google did not return a refresh token. Reconnect and grant consent.");
  }

  const profile = await fetchGoogleUserInfo(tokens.access_token);
  const googleEmail = String(profile.email || "").trim().toLowerCase();
  if (!googleEmail) {
    throw new Error("Google account email was not returned");
  }

  const incomingScopes = String(tokens.scope || "")
    .split(" ")
    .map((s) => s.trim())
    .filter(Boolean);
  const payload = {
    user: userId,
    role,
    googleEmail,
    googleUserId: profile.id || null,
    refreshTokenEnc: encryptSecret(refreshToken),
    accessTokenEnc: tokens.access_token ? encryptSecret(tokens.access_token) : null,
    accessTokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    scopes: incomingScopes.length ? incomingScopes : existing?.scopes || [],
    status: "connected",
    lastError: null,
    connectedAt: new Date(),
  };

  return GoogleAccountConnection.findOneAndUpdate(
    { user: userId },
    { $set: payload },
    { upsert: true, new: true }
  );
}

export async function disconnectGoogleAccount(userId) {
  await GoogleAccountConnection.deleteOne({ user: userId });
}

export async function getValidAccessToken(connection) {
  if (!connection || connection.status !== "connected") {
    throw new Error("Google account is not connected");
  }

  const expiresAt = connection.accessTokenExpiresAt
    ? new Date(connection.accessTokenExpiresAt).getTime()
    : 0;
  if (connection.accessTokenEnc && expiresAt - Date.now() > 60 * 1000) {
    return decryptSecret(connection.accessTokenEnc);
  }

  const refreshToken = decryptSecret(connection.refreshTokenEnc);
  try {
    const { accessToken, expiry } = await refreshAccessToken(refreshToken);
    connection.accessTokenEnc = encryptSecret(accessToken);
    connection.accessTokenExpiresAt = expiry;
    connection.lastError = null;
    connection.status = "connected";
    await connection.save();
    return accessToken;
  } catch (error) {
    connection.status = "error";
    connection.lastError = error.message || "token_refresh_failed";
    await connection.save();
    throw error;
  }
}

export async function getOrganizerAccessToken() {
  const organizer = await findOrganizerConnection();
  if (!organizer || !hasMeetDriveScopes(organizer.scopes || [])) return null;
  return getValidAccessToken(organizer);
}

export async function getAccessTokenForUser(userId) {
  const connection = await getConnectionForUser(userId);
  if (!connection) return null;
  return getValidAccessToken(connection);
}
