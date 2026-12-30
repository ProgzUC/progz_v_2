import express from "express";
import { protect, authorizeRoles } from "../middlewares/authMiddleware.js";
import {
  createBatchMeet,
  disconnectGoogleOAuth,
  exchangeGoogleOAuthCode,
  getGoogleOAuthStatus,
  googleOAuthCallback,
  startGoogleOAuth,
} from "../controllers/googleOAuthController.js";

const router = express.Router();
const staff = authorizeRoles("admin", "trainer");

router.get("/oauth/status", protect, staff, getGoogleOAuthStatus);
router.get("/oauth/start", protect, staff, startGoogleOAuth);
router.post("/oauth/exchange", exchangeGoogleOAuthCode);
router.get("/oauth/callback", googleOAuthCallback);
router.post("/oauth/disconnect", protect, staff, disconnectGoogleOAuth);
router.post(
  "/meet/batches/:batchId",
  protect,
  authorizeRoles("admin"),
  createBatchMeet
);

export default router;
