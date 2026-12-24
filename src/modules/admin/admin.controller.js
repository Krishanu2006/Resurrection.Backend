import { env } from "../../config/env.js";
import { handleDbError } from "../../utils/http.js";
import { createAdminToken, isAdminAuthConfigured, matchesAdminCredentials } from "./admin.auth.js";
import { listAdminRegistrations, listAdminTeams } from "./admin.service.js";
import { adminLoginSchema, adminTeamsQuerySchema } from "./admin.validation.js";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 10;
let loginWindowStartedAt = Date.now();
let failedLogins = 0;

export const adminLogin = (req, res) => {
  if (Date.now() - loginWindowStartedAt >= LOGIN_WINDOW_MS) {
    loginWindowStartedAt = Date.now();
    failedLogins = 0;
  }
  if (failedLogins >= MAX_FAILED_LOGINS) {
    return res.status(429).json({ success: false, message: "Too many failed admin sign-in attempts. Try again in 15 minutes." });
  }
  const result = adminLoginSchema.safeParse(req.body);
  if (!result.success) {
    failedLogins += 1;
    return res.status(400).json({ success: false, message: "Enter a valid email and password." });
  }
  if (!isAdminAuthConfigured()) return res.status(503).json({ success: false, message: "Admin sign-in is not configured on the server." });
  if (!matchesAdminCredentials(result.data.email, result.data.password)) {
    failedLogins += 1;
    return res.status(401).json({ success: false, message: "The admin email or password is incorrect." });
  }
  failedLogins = 0;
  return res.status(200).json({
    success: true,
    data: {
      token: createAdminToken(env.adminEmail.toLowerCase()),
      expiresIn: 60 * 60 * 8,
      admin: { email: env.adminEmail }
    }
  });
};

export const getAdminTeams = async (req, res) => {
  const result = adminTeamsQuerySchema.safeParse(req.query);
  if (!result.success) return res.status(400).json({ success: false, message: "Invalid team directory filters." });
  try {
    const data = await listAdminTeams(result.data);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return handleDbError(error, res, "Unable to load the admin team directory.");
  }
};

export const getAdminRegistrations = async (_req, res) => {
  try {
    const registrations = await listAdminRegistrations();
    return res.status(200).json({ success: true, data: { registrations } });
  } catch (error) {
    return handleDbError(error, res, "Unable to load admin account registrations.");
  }
};
