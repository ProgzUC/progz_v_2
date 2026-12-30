export const MEET_DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/meetings.space.created",
  "https://www.googleapis.com/auth/meetings.space.settings",
  "https://www.googleapis.com/auth/meetings.space.readonly",
  "https://www.googleapis.com/auth/drive.meet.readonly",
  "https://www.googleapis.com/auth/drive",
];

export const ADMIN_GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  ...MEET_DRIVE_SCOPES,
];

/** Trainer Google Connect is unused. Co-host uses the Progz login email. */
export const TRAINER_GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
];

export function scopesForRole(role) {
  const normalized = String(role || "").toLowerCase();
  if (normalized === "admin") return ADMIN_GOOGLE_SCOPES;
  return TRAINER_GOOGLE_SCOPES;
}

export function hasMeetDriveScopes(scopes = []) {
  const set = new Set((scopes || []).map((s) => String(s)));
  return MEET_DRIVE_SCOPES.every((scope) => set.has(scope));
}

export function trainerHasMeetScopes(scopes = []) {
  return hasMeetDriveScopes(scopes);
}
