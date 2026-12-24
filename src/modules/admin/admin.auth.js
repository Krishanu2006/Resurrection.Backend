import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 8;

const safeEqual = (left, right) => {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
};

const sign = (payload) => createHmac("sha256", env.adminTokenSecret).update(payload).digest("base64url");

export const createAdminToken = (email) => {
  const payload = Buffer.from(JSON.stringify({ email, exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
};

export const verifyAdminToken = (token) => {
  if (!env.adminTokenSecret || typeof token !== "string") return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  if (!safeEqual(signature, sign(payload))) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (session.email !== env.adminEmail.toLowerCase() || !Number.isInteger(session.exp) || session.exp <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
};

export const matchesAdminCredentials = (email, password) => {
  if (!env.adminEmail || !env.adminPassword || !env.adminTokenSecret) return false;
  return safeEqual(String(email).trim().toLowerCase(), env.adminEmail.toLowerCase()) && safeEqual(String(password), env.adminPassword);
};

export const isAdminAuthConfigured = () => Boolean(env.adminEmail && env.adminPassword && env.adminTokenSecret);

export const requireAdminSession = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const session = verifyAdminToken(token);
  if (!session) return res.status(401).json({ success: false, message: "Admin session is missing or expired. Sign in again." });
  req.admin = session;
  return next();
};
