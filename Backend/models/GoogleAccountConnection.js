import mongoose from "mongoose";

/**
 * Per-user Google OAuth connection.
 * Refresh tokens are stored encrypted; never return them to the client.
 */
const googleAccountConnectionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["admin", "trainer"],
      required: true,
      index: true,
    },
    googleEmail: { type: String, required: true, lowercase: true, trim: true },
    googleUserId: { type: String, default: null },
    refreshTokenEnc: { type: String, required: true },
    accessTokenEnc: { type: String, default: null },
    accessTokenExpiresAt: { type: Date, default: null },
    scopes: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["connected", "error", "revoked"],
      default: "connected",
      index: true,
    },
    lastError: { type: String, default: null },
    connectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("GoogleAccountConnection", googleAccountConnectionSchema);
