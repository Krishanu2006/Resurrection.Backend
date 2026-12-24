import assert from "node:assert/strict";
import test from "node:test";
import { createHealthService } from "./health.service.js";

test("Supabase health probe reads at most one user id", async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push(["from", table]);
      return {
        select(columns) {
          calls.push(["select", columns]);
          return {
            async limit(count) {
              calls.push(["limit", count]);
              return { data: [], error: null };
            }
          };
        }
      };
    }
  };

  await createHealthService(client).checkSupabase();

  assert.deepEqual(calls, [
    ["from", "users"],
    ["select", "id"],
    ["limit", 1]
  ]);
});

test("Supabase health probe surfaces database errors", async () => {
  const databaseError = Object.assign(new Error("Database unavailable"), { code: "DB_DOWN" });
  const client = {
    from() {
      return {
        select() {
          return {
            async limit() {
              return { data: null, error: databaseError };
            }
          };
        }
      };
    }
  };

  await assert.rejects(
    createHealthService(client).checkSupabase(),
    (error) => error === databaseError
  );
});
