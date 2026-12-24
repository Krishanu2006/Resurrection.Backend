import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../../config/env.js";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  getAuthCookie,
  setAuthCookies
} from "./auth.cookies.js";

test("reads auth cookies without confusing similarly named cookies", () => {
  const req = {
    headers: {
      cookie: `other=value; ${ACCESS_TOKEN_COOKIE}=access-value; ${REFRESH_TOKEN_COOKIE}=refresh-value`
    }
  };

  assert.equal(getAuthCookie(req, ACCESS_TOKEN_COOKIE), "access-value");
  assert.equal(getAuthCookie(req, REFRESH_TOKEN_COOKIE), "refresh-value");
  assert.equal(getAuthCookie(req, "missing"), null);
});

test("sets shared production cookies with secure HttpOnly attributes", () => {
  const previousEnvironment = env.nodeEnv;
  const cookies = [];
  env.nodeEnv = "production";

  try {
    setAuthCookies({
      cookie: (name, value, options) => cookies.push({ name, value, options })
    }, {
      access_token: "access-value",
      refresh_token: "refresh-value",
      expires_in: 900
    });

    assert.deepEqual(cookies.map(({ name }) => name), [
      ACCESS_TOKEN_COOKIE,
      REFRESH_TOKEN_COOKIE
    ]);
    assert.ok(cookies.every(({ options }) =>
      options.domain === ".resurrection2k27.tech" &&
      options.httpOnly &&
      options.secure &&
      options.sameSite === "lax"
    ));
    assert.equal(cookies[0].options.maxAge, 900000);
  } finally {
    env.nodeEnv = previousEnvironment;
  }
});

test("clears both cookies with matching shared-domain attributes", () => {
  const previousEnvironment = env.nodeEnv;
  const cleared = [];
  env.nodeEnv = "production";

  try {
    clearAuthCookies({
      clearCookie: (name, options) => cleared.push({ name, options })
    });

    assert.deepEqual(cleared.map(({ name }) => name), [
      ACCESS_TOKEN_COOKIE,
      REFRESH_TOKEN_COOKIE
    ]);
    assert.ok(cleared.every(({ options }) =>
      options.domain === ".resurrection2k27.tech" &&
      options.path === "/" &&
      options.httpOnly &&
      options.secure
    ));
  } finally {
    env.nodeEnv = previousEnvironment;
  }
});
