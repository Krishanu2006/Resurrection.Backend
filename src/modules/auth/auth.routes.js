
import { Router } from "express";
import {
  register,
  login,
  getCurrentUser,
  refreshSession,
  logout,
  forgotPassword,
  resetPassword,
  resendVerification,
  oauthSession
} from "./auth.controller.js";

import { authenticateUser } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshSession);
router.post("/forgot-password", forgotPassword);
router.post("/oauth/session", oauthSession);

// Protected routes
router.get("/me", authenticateUser, getCurrentUser);
router.post("/logout", authenticateUser, logout);
router.post("/reset-password", resetPassword);
router.post("/resend-verification", resendVerification);

export default router;
