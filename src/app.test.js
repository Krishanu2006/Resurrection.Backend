import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "./app.js";

let server;
let baseUrl;
const app = createApp({
  healthCheck: (_req, res) => res.status(200).json({ success: true })
});

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("allows credentialed CORS from the dashboard subdomain", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://dashboard.resurrection2k27.tech" }
  });

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("access-control-allow-origin"),
    "https://dashboard.resurrection2k27.tech"
  );
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
});

test("rejects state-changing requests from unrelated browser origins", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: {
      Origin: "https://untrusted.example",
      "Content-Type": "application/json"
    },
    body: "{}"
  });

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Requests from this origin are not allowed."
  });
});

test("mounts an inactivity report health endpoint", async () => {
  const response = await fetch(`${baseUrl}/api/health/inactivity`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
});
