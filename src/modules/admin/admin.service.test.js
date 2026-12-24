import test from "node:test";
import assert from "node:assert/strict";
import { listAdminRegistrations } from "./admin.service.js";

test("admin registrations combine Supabase Auth accounts with application profiles", async () => {
  const authUsers = [
    {
      id: "google-user-id",
      email: "google@example.com",
      created_at: "2026-12-24T10:00:00.000Z",
      email_confirmed_at: "2026-12-24T10:01:00.000Z",
      app_metadata: { provider: "google", providers: ["google"] },
      user_metadata: { full_name: "Auth Name", college_name: "Auth College" }
    },
    {
      id: "github-user-id",
      email: "github@example.com",
      created_at: "2026-12-24T11:00:00.000Z",
      app_metadata: {},
      identities: [{ provider: "github" }],
      user_metadata: { name: "GitHub Name" }
    },
    {
      id: "email-user-id",
      email: "email@example.com",
      created_at: "2026-12-24T12:00:00.000Z",
      app_metadata: { provider: "email" },
      identities: [],
      user_metadata: {}
    }
  ];
  const profiles = [{
    id: 21,
    auth_id: "google-user-id",
    name: "Profile Name",
    mail: "google@example.com",
    college: "Profile College",
    participant_id: "PROFRES2K27-00021"
  }];
  const memberships = [{
    user_id: 21,
    event: "dd",
    participant_event_id: "DSDRES2K27-00003",
    registeredteams: { registration_id: "DSDRES2K27-00001" }
  }];
  const client = {
    auth: {
      admin: {
        listUsers: async () => ({ data: { users: authUsers }, error: null })
      }
    },
    from: (table) => {
      assert.ok(["users", "teammembers"].includes(table));
      return {
        select: () => ({
          order: () => ({
            range: async () => ({
              data: table === "users" ? profiles : memberships,
              error: null
            })
          })
        })
      };
    }
  };

  assert.deepEqual(await listAdminRegistrations(client), [
    {
      id: "google-user-id",
      email: "google@example.com",
      name: "Profile Name",
      college: "Profile College",
      participantId: "PROFRES2K27-00021",
      competitionIds: [{
        event: "dd",
        participantEventId: "DSDRES2K27-00003",
        teamRegistrationId: "DSDRES2K27-00001"
      }],
      provider: "Google",
      createdAt: "2026-12-24T10:00:00.000Z",
      emailConfirmedAt: "2026-12-24T10:01:00.000Z"
    },
    {
      id: "github-user-id",
      email: "github@example.com",
      name: "GitHub Name",
      college: "",
      participantId: "",
      competitionIds: [],
      provider: "GitHub",
      createdAt: "2026-12-24T11:00:00.000Z",
      emailConfirmedAt: null
    },
    {
      id: "email-user-id",
      email: "email@example.com",
      name: "",
      college: "",
      participantId: "",
      competitionIds: [],
      provider: "Email",
      createdAt: "2026-12-24T12:00:00.000Z",
      emailConfirmedAt: null
    }
  ]);
});

test("admin registrations fail explicitly when Supabase returns an invalid account page", async () => {
  const client = {
    auth: {
      admin: {
        listUsers: async () => ({ data: null, error: null })
      }
    }
  };

  await assert.rejects(
    listAdminRegistrations(client),
    /Supabase Auth returned an invalid account page/
  );
});
