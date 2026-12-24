import test from "node:test";
import assert from "node:assert/strict";
import { adminTeamsQuerySchema } from "../admin/admin.validation.js";
import {
  createTeamSchema,
  joinTeamByCodeSchema,
  listOpenTeamsQuerySchema,
  searchTeamsQuerySchema
} from "./teams.validation.js";
import { minimumMembersForEvent } from "./teams.service.js";

test("join team invite code accepts a trimmed 32-character hexadecimal code", () => {
  const inviteCode = "A1B2C3D4E5F60718293A4B5C6D7E8F90";
  assert.deepEqual(
    joinTeamByCodeSchema.parse({ inviteCode: ` ${inviteCode.toLowerCase()} ` }),
    { inviteCode: inviteCode.toLowerCase() },
  );
});

test("join team invite code rejects invalid length and characters", () => {
  assert.equal(joinTeamByCodeSchema.safeParse({ inviteCode: "ABC123" }).success, false);
  assert.equal(
    joinTeamByCodeSchema.safeParse({ inviteCode: "G".repeat(32) }).success,
    false,
  );
});

test("team discovery accepts Mayday registration records as an event filter", () => {
  assert.equal(listOpenTeamsQuerySchema.parse({ event: "mp" }).event, "mp");
  assert.equal(searchTeamsQuerySchema.parse({ event: "mp" }).event, "mp");
  assert.equal(adminTeamsQuerySchema.parse({ event: "mp" }).event, "mp");
});

test("Mayday individual registration uses its dedicated endpoint, not team creation", () => {
  assert.equal(
    createTeamSchema.safeParse({ name: "Ari", event: "mp" }).success,
    false
  );
});

test("Deep Space Debug team registration allows two members", () => {
  assert.equal(minimumMembersForEvent("dd"), 2);
});

test("Hack Box can register solo and Mayday remains individual", () => {
  assert.equal(minimumMembersForEvent("hk"), 1);
  assert.equal(minimumMembersForEvent("mp"), 1);
  assert.equal(minimumMembersForEvent("unknown"), 3);
});
