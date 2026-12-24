import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../../config/env.js";
import {
  createTeamRegistrationEmail,
  sendTeamRegistrationEmails
} from "./team-registration.email.js";

test("registration welcome email includes the team ID and event", () => {
  const email = createTeamRegistrationEmail(
    { id: 42, name: "Cosmic Crew", event: "hk" },
    { name: "Ari" }
  );

  assert.match(email.subject, /Cosmic Crew/);
  assert.match(email.text, /Team ID: 42/);
  assert.match(email.text, /Event: HackBox/);
  assert.match(email.html, /Welcome aboard, Ari!/);
});

test("registration welcome email escapes user-provided HTML", () => {
  const email = createTeamRegistrationEmail(
    { id: 42, name: "<script>alert(1)</script>", event: "dd" },
    { name: "Ari & Sam" }
  );

  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /&lt;script&gt;/);
  assert.match(email.html, /Ari &amp; Sam/);
  assert.match(email.text, /Event: Deep Space Debug/);
});

test("Mayday Protocol registration email confirms an individual entry", () => {
  const email = createTeamRegistrationEmail(
    { id: 84, name: "Mayday Protocol - 17", event: "mp" },
    { name: "Ari" }
  );

  assert.match(email.subject, /Mayday Protocol registration/);
  assert.match(email.text, /individual Mayday Protocol entry/);
  assert.match(email.text, /Registration ID: 84/);
  assert.doesNotMatch(email.text, /Team:/);
  assert.match(email.html, /Mayday Protocol/);
});

test("sends a personalized batch email to every team member", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = env.resendApiKey;
  const originalFromEmail = env.resendFromEmail;
  let request;
  env.resendApiKey = "test-key";
  env.resendFromEmail = "Resurrection <hello@example.test>";
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      status: 200,
      json: async () => ({ data: [{ id: "email-1" }, { id: "email-2" }] })
    };
  };

  try {
    const result = await sendTeamRegistrationEmails(
      { id: 21, name: "Star Team", event: "hk" },
      [
        { name: "Alex", email: "alex@example.test" },
        { name: "Rin", email: "rin@example.test" }
      ]
    );
    const body = JSON.parse(request.options.body);

    assert.deepEqual(result, { total: 2, sent: 2, failed: 0 });
    assert.equal(request.url, "https://api.resend.com/emails/batch");
    assert.deepEqual(body.map((email) => email.to), [
      ["alex@example.test"],
      ["rin@example.test"]
    ]);
    assert.ok(body.every((email) => email.text.includes("Team ID: 21")));
  } finally {
    globalThis.fetch = originalFetch;
    env.resendApiKey = originalApiKey;
    env.resendFromEmail = originalFromEmail;
  }
});
