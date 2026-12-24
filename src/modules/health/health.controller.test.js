import assert from "node:assert/strict";
import test from "node:test";
import { createHealthController } from "./health.controller.js";

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test("health report includes current Supabase status and an honest inactivity assessment", async () => {
  const controller = createHealthController({
    checkSupabase: async () => {},
    now: () => new Date("2026-12-24T12:00:00.000Z"),
    logger: { error() {} }
  });
  const response = createResponse();

  await controller({}, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.api.status, "healthy");
  assert.equal(response.body.supabase.status, "healthy");
  assert.equal(response.body.checkedAt, "2026-12-24T12:00:00.000Z");
  assert.equal(response.body.inactivityReport.status, "not-observable");
  assert.equal(response.body.inactivityReport.freePlanPauseWindowDays, 7);
  assert.equal(response.body.inactivityReport.lastUserDatabaseActivityAt, null);
});

test("health report returns 503 and logs safely when Supabase is unavailable", async () => {
  const errors = [];
  const controller = createHealthController({
    checkSupabase: async () => {
      throw Object.assign(new Error("Do not expose database details"), { code: "DB_DOWN" });
    },
    now: () => new Date("2026-12-24T12:00:00.000Z"),
    logger: { error: (...args) => errors.push(args) }
  });
  const response = createResponse();

  await controller({}, response);

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.success, false);
  assert.equal(response.body.api.status, "healthy");
  assert.equal(response.body.supabase.status, "unavailable");
  assert.equal(response.body.checkedAt, "2026-12-24T12:00:00.000Z");
  assert.equal(JSON.stringify(response.body).includes("Do not expose"), false);
  assert.deepEqual(errors, [["Supabase health probe failed.", { code: "DB_DOWN" }]]);
});
