
import { Router } from "express";
import {
  register,
  login,
  getCurrentUser,
  saveProfile,
  refreshSession,
  logout,
  forgotPassword,
  resetPassword,
  resendVerification,
  oauthUrl,
  oauthSession
} from "./auth.controller.js";

import { authenticateUser } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshSession);
router.post("/forgot-password", forgotPassword);
router.post("/resend-verification", resendVerification);
router.post("/oauth/url", oauthUrl);
router.post("/oauth/session", oauthSession);

// Protected routes
router.get("/me", authenticateUser, getCurrentUser);
router.put("/profile", authenticateUser, saveProfile);
router.post("/logout", authenticateUser, logout);
router.post("/reset-password", resetPassword);

export default router;
