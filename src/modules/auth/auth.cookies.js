import { env } from "../../config/env.js";

export const ACCESS_TOKEN_COOKIE = "resurrection_access_token";
export const REFRESH_TOKEN_COOKIE = "resurrection_refresh_token";

const cookieOptions = () => ({
  domain: env.nodeEnv === "production" ? ".resurrection2k27.tech" : undefined,
  httpOnly: true,
  secure: env.nodeEnv === "production",
  // App hosts are HTTPS subdomains of the same site, so Lax cookies remain
  // available to credentialed requests while staying protected from cross-site use.
  sameSite: "lax",
  path: "/"
});

export const getAuthCookie = (req, name) => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const prefix = `${name}=`;
  const cookie = cookieHeader.split(";").map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : null;
};

export const setAuthCookies = (res, session) => {
  const accessTokenMaxAge = Math.max(1, Number(session.expires_in) || 3600) * 1000;
  const options = cookieOptions();

  res.cookie(ACCESS_TOKEN_COOKIE, session.access_token, {
    ...options,
    maxAge: accessTokenMaxAge
  });
  res.cookie(REFRESH_TOKEN_COOKIE, session.refresh_token, {
    ...options,
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
};

export const clearAuthCookies = (res) => {
  const options = cookieOptions();
  res.clearCookie(ACCESS_TOKEN_COOKIE, options);
  res.clearCookie(REFRESH_TOKEN_COOKIE, options);
};
