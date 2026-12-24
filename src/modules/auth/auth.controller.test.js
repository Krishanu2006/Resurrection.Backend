import assert from "node:assert/strict";
import test from "node:test";
import { supabase } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "./auth.cookies.js";
import { register } from "./auth.controller.js";

const requestBody = {
  fullName: "QA Participant",
  email: "qa-participant@example.invalid",
  password: "NotARealPassword-20261224!",
  collegeName: "QA Institution"
};

const runRegisterWithSignupResult = async (signupResponse) => {
  const previousUrl = env.supabaseUrl;
  const previousKey = env.supabasePublishableKey;
  env.supabaseUrl = "http://127.0.0.1:54321";
  env.supabasePublishableKey = "test-publishable-key";
  const auth = supabase.auth;
  const originalSignUp = auth.signUp;
  auth.signUp = async () => signupResponse;
  const cookies = [];
  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      cookies.push({ name, value, options });
    }
  };

  try {
    await register({ body: requestBody }, response);
    return { response, cookies };
  } finally {
    auth.signUp = originalSignUp;
    env.supabaseUrl = previousUrl;
    env.supabasePublishableKey = previousKey;
  }
};

test("registration stores a returned Supabase session in auth cookies", async () => {
  const { response, cookies } = await runRegisterWithSignupResult({
    data: {
      user: { id: "user-1", email: requestBody.email },
      session: {
        access_token: "access-token",
        refresh_token: "refresh-token",
        expires_in: 3600
      }
    },
    error: null
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.message, "Account created and signed in.");
  assert.deepEqual(response.body.data.user, {
    id: "user-1",
    email: requestBody.email
  });
  assert.deepEqual(cookies.map(({ name }) => name), [
    ACCESS_TOKEN_COOKIE,
    REFRESH_TOKEN_COOKIE
  ]);
});

test("registration without a session gives neutral account guidance without setting cookies", async () => {
  const { response, cookies } = await runRegisterWithSignupResult({
    data: {
      user: { id: "user-2", email: requestBody.email },
      session: null
    },
    error: null
  });

  assert.equal(response.statusCode, 201);
  assert.match(response.body.message, /If you already have an account/);
  assert.equal(response.body.data.user, null);
  assert.deepEqual(cookies, []);
});

test("duplicate registration gives password recovery guidance without revealing account details", async () => {
  const duplicateError = new Error("User already registered");
  duplicateError.code = "user_already_exists";
  duplicateError.status = 422;
  const { response, cookies } = await runRegisterWithSignupResult({
    data: { user: null, session: null },
    error: duplicateError
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
  assert.match(response.body.message, /If you already have an account/);
  assert.doesNotMatch(response.body.message, /already registered/i);
  assert.deepEqual(cookies, []);
});
