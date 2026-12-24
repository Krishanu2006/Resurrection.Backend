import assert from "node:assert/strict";
import test from "node:test";
import { env, setWorkerEnvironment } from "./env.js";

test("reads Cloudflare bindings and normalizes the Supabase URL", () => {
  setWorkerEnvironment({
    SUPABASE_URL: "https://project.supabase.co/rest/v1/",
    SUPABASE_PUBLISHABLE_KEY: "publishable-test-key",
    SUPABASE_SECRET_KEY: "secret-test-key",
    FRONTEND_URL: "https://resurrection2k27.tech",
    NODE_ENV: "production"
  });

  try {
    assert.equal(env.supabaseUrl, "https://project.supabase.co");
    assert.equal(env.supabasePublishableKey, "publishable-test-key");
    assert.equal(env.supabaseSecretKey, "secret-test-key");
    assert.equal(env.frontendUrl, "https://resurrection2k27.tech");
    assert.equal(env.nodeEnv, "production");
  } finally {
    setWorkerEnvironment({});
  }
});

test("keeps local defaults when optional bindings are absent", () => {
  setWorkerEnvironment({});
  assert.equal(env.frontendUrl, "http://localhost:3000");
  assert.equal(env.resendApiKey, "");
  assert.equal(env.port, 5000);
});
