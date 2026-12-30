import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import axios from "axios";
import { scopesForRole } from "./scopes.js";

export function isGoogleOAuthClientConfigured() {
  return Boolean(
    String(process.env.GOOGLE_CLIENT_ID || "").trim() &&
      String(process.env.GOOGLE_CLIENT_SECRET || "").trim()
  );
}

export function getGoogleOAuthRedirectUri() {
  return (
    String(process.env.GOOGLE_OAUTH_REDIRECT_URI || "").trim() ||
    String(process.env.FRONTEND_URL || "http://localhost:5173").trim()
  );
}

export function createOAuthClient() {
  if (!isGoogleOAuthClientConfigured()) {
    const err = new Error("Google OAuth client is not configured");
    err.code = "GOOGLE_OAUTH_NOT_CONFIGURED";
    throw err;
  }
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    getGoogleOAuthRedirectUri()
  );
}

export function signOAuthState({ userId, role, returnTo }) {
  return jwt.sign(
    {
      uid: String(userId),
      role: String(role || ""),
      returnTo: String(returnTo || ""),
      nonce: Date.now().toString(36),
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
}

export function verifyOAuthState(state) {
  return jwt.verify(String(state || ""), process.env.JWT_SECRET);
}

export function buildGoogleAuthUrl({ userId, role, returnTo }) {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: scopesForRole(role),
    state: signOAuthState({ userId, role, returnTo }),
  });
}

export async function exchangeCodeForTokens(code) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(String(code));
  return tokens;
}

export async function fetchGoogleUserInfo(accessToken) {
  const res = await axios.get("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 15000,
  });
  return res.data || {};
}

export async function refreshAccessToken(refreshToken) {
  const client = createOAuthClient();
  client.setCredentials({ refresh_token: refreshToken });
  const tokenResponse = await client.getAccessToken();
  const accessToken = tokenResponse?.token;
  if (!accessToken) {
    throw new Error("Failed to refresh Google access token");
  }
  const expiry = client.credentials?.expiry_date
    ? new Date(client.credentials.expiry_date)
    : new Date(Date.now() + 50 * 60 * 1000);
  return { accessToken, expiry };
}
