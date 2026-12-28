import { strict as assert } from "node:assert";
import { test } from "node:test";
import { removeSession } from "../src/session-list.ts";

test("deleting the last session creates and selects a fresh one", () => {
  const old = { id: "old", name: "Old", createdAt: 1 };
  const fresh = { id: "fresh", name: "Research 1", createdAt: 2 };
  assert.deepEqual(
    removeSession([old], "old", "old", () => fresh),
    {
      sessions: [fresh],
      activeSessionId: "fresh"
    }
  );
});

test("deleting an inactive session preserves the current selection", () => {
  const first = { id: "first", name: "First", createdAt: 1 };
  const second = { id: "second", name: "Second", createdAt: 2 };
  assert.deepEqual(
    removeSession([first, second], "second", "first", () => {
      throw new Error("should not create a session");
    }),
    { sessions: [second], activeSessionId: "second" }
  );
});
